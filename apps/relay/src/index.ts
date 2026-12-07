/**
 * EnvoyMesh Standalone Relay Server
 *
 * A minimal P2P circuit relay server with optional rendezvous capability registry.
 * Handles relay traffic routing between peers and optionally registers peer capabilities.
 *
 * DESIGN PRINCIPLES FOR LONG-RUNNING RELAY:
 * - Never crash: all async operations wrapped in try-catch
 * - Never run out of memory: bounded data structures with eviction
 * - Never block the event loop: async operations, bounded concurrency
 * - Graceful degradation: reject abuse, log issues, continue serving
 */

import { createServer, type IncomingMessage, type ServerResponse } from "http";
import { mkdirSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
import { byteStream } from "@libp2p/utils";
import {
  CapabilityRegistry,
  CLIENT_PROXY_PROTOCOL,
  EnvoyMesh,
  ENVOYMESH_KAD_DHT_PROTOCOL,
  buildEnvoyUserAgent,
  summarizePeerKinds,
} from "@envoymesh/network";
import { DEFAULT_ENVOY_COMMUNITY_RELAY_PEER_IDS } from "@envoymesh/api/core";
import { parseRelayArgs, PUBLIC_RELAY_V2_DEFAULTS } from "./args.js";
import type { CircuitRelayServerConfig } from "@envoymesh/network";
import { ENVOYMESH_VERSION } from "@envoymesh/protocol";
import { loadOrCreateLibp2pPrivateKey } from "./libp2p-key-loader.js";
import { createHomeTunnelProxy } from "./home-tunnel-proxy.js";
import {
  PROXY_HANDSHAKE_TIMEOUT_MS,
  readProxyResponse,
  writeProxyConnect,
} from "./client-proxy-handshake.js";
import { armProxySlotRelease, ProxyConnectionSlots } from "./proxy-connection-slots.js";
import {
  evaluateWsProductGate,
  resolveWsProductPolicyFromEnv,
} from "./ws-product-policy.js";
import {
  createInitialStandaloneRelayHealthState,
  evaluateStandaloneRelayHealth,
  type StandaloneRelayHealthSnapshot,
  type StandaloneRelayHealthState,
} from "./relay-health.js";
import { startRelayHttpLivenessWatchdog } from "./http-liveness-watchdog.js";
import {
  applyRelayAutoCapacity,
  formatRelayCapacityStartupLog,
  formatRelayCapacityIgnoredOverridesLog,
  type RelayCapacityPublicSnapshot,
} from "./relay-capacity-profile.js";
import {
  createInitialRelayCapacityRuntimeState,
  relayCapacityPruneTargetPeers,
  relayCapacityPruneTriggerPeers,
  tickRelayCapacityController,
  type RelayCapacityRuntimeState,
} from "./relay-capacity-controller.js";
import {
  parseRendezvousRegisterPayload,
  parseRendezvousQueryPayload,
  createRendezvousResponsePayload,
  parseBroadcastRequestPayload,
  parseBroadcastCancelPayload,
  createBroadcastCancelPayload,
  parseTaskCancelPayload,
  parseRelayCheckinPayload,
  parseRelayLookupPayload,
  parseRelayLookupResponsePayload,
  createRelayLookupPayload,
  createRelayLookupResponsePayload,
  createRelayHintsResponsePayload,
  parseRelayHintsRequestPayload,
  parseRelayHintsResponsePayload,
  createRelayHintsRequestPayload,
  RENDEZVOUS_RESPONSE_PLACEHOLDER_PUBLIC_KEY,
  RENDEZVOUS_RESPONSE_PLACEHOLDER_SIGNATURE,
  type EnvoyEnvelope,
  type RelayHint,
  type RelayLookupPayload,
  type RelayLookupResponsePayload,
} from "@envoymesh/protocol";
import { createRelayRoster } from "./relay-roster.js";
import { createRelayLookupRouter } from "./relay-lookup-router.js";
import { mergeRelayLookupResponses } from "./relay-lookup-response-merge.js";
import { loadOrCreateRelayControlIdentity } from "./relay-control-identity.js";
import { createRelayMetrics } from "./relay-metrics.js";
import { handleA2AJsonRpcProxy, parseA2ABearerTokensEnv, type A2ABearerTokenEntry } from "./a2a-jsonrpc-proxy.js";
import { handleA2ARelayAgentCardRequest } from "@envoymesh/api";
import {
  buildRelayVersionReport,
  buildRelayProtocolReport,
  setActiveCircuitRelayServerConfig,
} from "./relay-version.js";
import {
  adminCredentialsConfigured,
  checkBasicAuth,
  isSensitiveRelayHttpPath,
  requiresAdminAuth,
  sendUnauthorized,
} from "./admin-auth.js";
import { createRelayLogBuffer } from "./relay-log-buffer.js";
import { handleAdminRequest, type AdminHttpDeps } from "./admin-http.js";
import { buildRelayAdminFleetSnapshot } from "./relay-admin-fleet.js";
import { attachStandaloneRelayControl, ingestSiblingHints } from "./standalone-relay-control.js";
import { startCommunityRelayJoinRetry } from "./community-relay-join.js";
import {
  handleRelayRosterHttpRequest,
  resolveRelayRosterFilePath,
  ensureRelayRosterSeeded,
  loadRelayRosterDocument,
} from "./relay-roster-http.js";
import {
  buildSelfRosterEntry,
  fanoutRelayRoster,
  publishSelfOntoFleetRoster,
  selfRosterHttpUrlsFromAddrs,
  startRelayRosterPullSync,
} from "./relay-roster-sync.js";

// ============================================================================
// CONSTANTS & CONFIGURATION
// ============================================================================

const args = parseRelayArgs(process.argv.slice(2));
const relayCapacitySetup = applyRelayAutoCapacity({ args, env: process.env });
const relayCapacityMaxRssMb = relayCapacitySetup.maxRssMb;
let relayCapacitySnapshot: RelayCapacityPublicSnapshot = {
  ...relayCapacitySetup.snapshot,
  effectiveMaxPeers: relayCapacitySetup.profile.initialEffectiveMaxPeers,
};
let relayCapacityRuntimeState: RelayCapacityRuntimeState =
  createInitialRelayCapacityRuntimeState({
    initialEffectiveMaxPeers: relayCapacitySetup.profile.initialEffectiveMaxPeers,
    initialAdaptiveConnectionBudget: relayCapacitySetup.profile.initialAdaptiveConnectionBudget,
    initialAdaptiveReservationBudget: relayCapacitySetup.profile.initialAdaptiveReservationBudget,
  });
const capacityStartupLog = formatRelayCapacityStartupLog(relayCapacitySnapshot);
const capacityIgnoredLog = formatRelayCapacityIgnoredOverridesLog(
  relayCapacitySetup.ignoredManualOverrides,
);
const startedAtMs = Date.now();
const adminCreds = adminCredentialsConfigured(args);

// Phase 48D — A2A Task Bridge. Bearer tokens are operator-managed via
// ENVOYMESH_A2A_BEARER_TOKENS. Tokens minted by the home node are also
// synced through the home tunnel handshake — this env var covers the
// no-home-tunnel case so a standalone relay can still authenticate
// inbound A2A requests.
const a2aBearerTokens: A2ABearerTokenEntry[] = parseA2ABearerTokensEnv(
  process.env.ENVOYMESH_A2A_BEARER_TOKENS,
);
if (a2aBearerTokens.length > 0) {
  console.log(`[relay] A2A bridge: loaded ${a2aBearerTokens.length} bearer token(s) from env`);
}

// Ensure profile directory exists
mkdirSync(args.profileDir, { recursive: true });

const logBuffer = createRelayLogBuffer({
  maxLines: args.logMaxLines,
  maxBytes: args.logMaxBytes,
  retainDays: args.logRetainDays,
  logDir: join(args.profileDir, "logs"),
});

const adminUiRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "admin-ui");

const libp2pPrivateKey = await loadOrCreateLibp2pPrivateKey(
  join(args.profileDir, "libp2p-private.key"),
);

// Maximum payload size to prevent memory exhaustion (1MB)
const MAX_ENVELOPE_BYTES = 1 * 1024 * 1024;

// Maximum fan-out targets to prevent resource exhaustion
const MAX_FANOUT_TARGETS = 500;

// Maximum forward targets for task.cancel
const MAX_FORWARD_TARGETS = 100;

// Maximum concurrent client-proxy connections (mobile → relay → home node)
const MAX_PROXY_CONNECTIONS = 50;
const MAX_PROXY_CONNS_PER_TARGET = 10;

// Maximum bytes of a single `data` payload inside a home-tunnel frame.
// The home now chunks PTY output into ~64KB pieces; base64 inflates
// by ~33% so a 128KB cap gives ample headroom while still bounding
// memory + WebSocket text-frame size on the relay hop.
// Profile thumbnails may be up to 512 KiB raw (~683 KiB base64). Keep headroom
// for JSON-RPC wrapping so a single thumb RPC can traverse the home tunnel.
// Larger gallery / vault files must still be fetched in chunks (≤40 KiB body).
const MAX_HOME_TUNNEL_DATA_BYTES = 768 * 1024;

// Maximum concurrent deliveries per fan-out batch
const CONCURRENCY_LIMIT = 50;

const RELAY_HEALTH_INTERVAL_MS = 15_000;
const EVENT_LOOP_LAG_SAMPLE_MS = 1_000;
const MAX_RECORDED_FATAL_ERRORS = 20;

// ============================================================================
// CRASH PREVENTION: Global error handlers
// ============================================================================

const recentFatalErrors: Array<{ at: number; message: string }> = [];

function recordFatalError(label: string, reason: unknown): void {
  const message = reason instanceof Error ? reason.message : String(reason);
  recentFatalErrors.push({ at: Date.now(), message: `${label}: ${message}` });
  if (recentFatalErrors.length > MAX_RECORDED_FATAL_ERRORS) {
    recentFatalErrors.splice(0, recentFatalErrors.length - MAX_RECORDED_FATAL_ERRORS);
  }
}

// Record uncaught synchronous exceptions and let the watchdog decide when a clean restart is safer.
process.on("uncaughtException", (error: Error) => {
  recordFatalError("uncaughtException", error);
  console.error("[relay] UNCAUGHT EXCEPTION — recorded for health watchdog:", error.message, error.stack);
});

// Record unhandled promise rejections and let the watchdog decide when to exit for the supervisor.
process.on("unhandledRejection", (reason: unknown) => {
  const msg = reason instanceof Error ? reason.message : String(reason);
  recordFatalError("unhandledRejection", reason);
  console.error("[relay] UNHANDLED REJECTION — recorded for health watchdog:", msg);
});

// ============================================================================
// MESH & STATE
// ============================================================================

console.log(`[relay] Starting EnvoyMesh Relay Server`);
if (capacityStartupLog) {
  console.log(capacityStartupLog);
}
if (capacityIgnoredLog) {
  console.warn(capacityIgnoredLog);
}
console.log(`[relay] Profile: ${args.profileDir}`);
console.log(`[relay] Listen: ${args.listen.join(", ")}`);
console.log(`[relay] DHT: ${args.enableDht ? (args.dhtClientMode ? "client mode" : "server mode") : "disabled"}`);
console.log(`[relay] Rendezvous: ${args.enableRendezvous ? "enabled" : "disabled (empty ACKs only)"}`);
if (args.advertiseAddrs.length > 0) {
  console.log(`[relay] Advertise (append to libp2p announce): ${args.advertiseAddrs.join(", ")}`);
}
if (args.httpPort) {
  console.log(`[relay] HTTP info endpoint: enabled (port ${args.httpPort})`);
    console.log(`[relay] WebSocket endpoints: /ws (mobile client-proxy), /ws/home (home node tunnel), /ws/client (direct client)`);
    if (adminCreds) {
      const usingDefaults =
        adminCreds.user === "admin" && adminCreds.password === "envoymesh123456";
      console.log(
        `[relay] Admin UI: http://0.0.0.0:${args.httpPort}/admin/ (Basic Auth required — put TLS in front for remote access)`,
      );
      if (usingDefaults) {
        console.warn(
          "[relay] WARNING: Using default admin credentials (admin / envoymesh123456). Set ENVOYMESH_RELAY_ADMIN_USER and ENVOYMESH_RELAY_ADMIN_PASSWORD (or --admin-user / --admin-password) before exposing this relay publicly.",
        );
      }
    } else {
      console.warn(
        "[relay] WARNING: Admin credentials unset — /admin is disabled; /info, /version, /protocols, /reservations remain open without auth.",
      );
    }
    // Surface the resolved libp2p versions + node version at startup so
    // operators can verify a redeploy actually picked up the new code
    // without needing to curl /version. The two should always agree;
    // divergence usually means the deployment ran a stale binary.
    const version = buildRelayVersionReport(new Date(startedAtMs).toISOString());
    console.log(`[relay] libp2p stack: circuit-relay-v2=${version.circuitRelayV2 ?? "?"} identify=${version.identify ?? "?"} kad-dht=${version.kadDht ?? "?"} libp2p=${version.libp2p ?? "?"}`);
    console.log(`[relay] @envoymesh stack: network=${version.network ?? "?"} protocol=${version.protocol ?? "?"} identity=${version.identity ?? "?"}`);
    console.log(`[relay] runtime: node=${version.node} platform=${version.platform}`);
} else {
  console.log(`[relay] HTTP info endpoint: disabled`);
}

// Resolve the circuit-relay-v2 server config: public-mode preset fills in
// production values, then any individual override (CLI / env var) wins.
// The resolved object is what gets passed to `EnvoyMesh` and surfaced on
// `/version` — keep it pure (no side effects) so the log line + the
// /version payload can never disagree.
function resolveCircuitRelayServerConfig(): CircuitRelayServerConfig {
  if (!args.relayPublicMode
    && args.relayMaxReservations === null
    && args.relayReservationTtlMs === null
    && args.relayDefaultDataLimitBytes === null
    && args.relayDefaultDurationLimitMs === null
    && args.relayHopTimeoutMs === null
    && args.relayMaxOutboundStopStreams === null) {
    return {};
  }
  const config: CircuitRelayServerConfig = {};
  const maxReservations = args.relayMaxReservations
    ?? (args.relayPublicMode ? PUBLIC_RELAY_V2_DEFAULTS.maxReservations : undefined);
  if (maxReservations !== undefined) config.maxReservations = maxReservations;
  const reservationTtl = args.relayReservationTtlMs
    ?? (args.relayPublicMode ? PUBLIC_RELAY_V2_DEFAULTS.reservationTtlMs : undefined);
  if (reservationTtl !== undefined) config.reservationTtl = reservationTtl;
  const defaultDataLimit = args.relayDefaultDataLimitBytes
    ?? (args.relayPublicMode ? PUBLIC_RELAY_V2_DEFAULTS.defaultDataLimitBytes : undefined);
  if (defaultDataLimit !== undefined) config.defaultDataLimit = defaultDataLimit;
  const defaultDurationLimit = args.relayDefaultDurationLimitMs
    ?? (args.relayPublicMode ? PUBLIC_RELAY_V2_DEFAULTS.defaultDurationLimitMs : undefined);
  if (defaultDurationLimit !== undefined) config.defaultDurationLimit = defaultDurationLimit;
  const hopTimeout = args.relayHopTimeoutMs
    ?? (args.relayPublicMode ? PUBLIC_RELAY_V2_DEFAULTS.hopTimeoutMs : undefined);
  if (hopTimeout !== undefined) config.hopTimeout = hopTimeout;
  const maxOutboundStopStreams = args.relayMaxOutboundStopStreams
    ?? (args.relayPublicMode ? PUBLIC_RELAY_V2_DEFAULTS.maxOutboundStopStreams : undefined);
  if (maxOutboundStopStreams !== undefined) config.maxOutboundStopStreams = maxOutboundStopStreams;
  return config;
}

const circuitRelayServerConfig = resolveCircuitRelayServerConfig();

// Surface the resolved v2 server config on /version. We have to do this
// before any /version call — `buildRelayVersionReport()` reads from a
// module-level slot populated by this setter.
setActiveCircuitRelayServerConfig(
  Object.keys(circuitRelayServerConfig).length > 0 ? circuitRelayServerConfig : null,
);

// Create minimal EnvoyMesh for relay-only operation
const resolvedMaxConnections =
  args.maxConnections ??
  Math.min(
    8192,
    Math.max(
      512,
      ((circuitRelayServerConfig.maxReservations ??
        (args.relayPublicMode ? PUBLIC_RELAY_V2_DEFAULTS.maxReservations : 15)) *
        2) +
        256,
    ),
  );

const mesh = new EnvoyMesh({
  listen: args.listen,
  advertiseAddrs: args.advertiseAddrs,
  enableRelayServer: true,
  enableRelay: true,
  enableAutoNat: true,
  enableDcutr: true,
  enableDht: args.enableDht,
  dhtClientMode: args.dhtClientMode,
  // Private EnvoyMesh DHT — do not join the public IPFS/kubo swarm.
  // Override with ENVOYMESH_DHT_PROTOCOL if an operator needs the public kad.
  dhtProtocol: process.env.ENVOYMESH_DHT_PROTOCOL?.trim() || ENVOYMESH_KAD_DHT_PROTOCOL,
  bootstrapPeers: args.bootstrapPeers,
  libp2pPrivateKey,
  circuitRelayServer: circuitRelayServerConfig,
  maxConnections: resolvedMaxConnections,
  // So peer tables on sibling relays (and Identify consumers) can tell this
  // process apart from anonymous swarm fill.
  userAgent: buildEnvoyUserAgent("relay", ENVOYMESH_VERSION),
});

// Log the active v2 server config so operators can verify the redeploy
// picked up the right values without needing to curl /version. The same
// object is also surfaced on /version, so the log line and the endpoint
// payload are guaranteed to agree (they're built from the same source).
console.log(`[relay] libp2p maxConnections=${resolvedMaxConnections}`);
if (args.enableDht) {
  const dhtProto =
    process.env.ENVOYMESH_DHT_PROTOCOL?.trim() || ENVOYMESH_KAD_DHT_PROTOCOL;
  console.log(
    `[relay] DHT protocol=${dhtProto}` +
      (dhtProto === ENVOYMESH_KAD_DHT_PROTOCOL
        ? " (private — not public IPFS/kubo swarm)"
        : ""),
  );
}

/** Staged family gate for thin-client `?product=` (see ws-product-policy.ts). */
const wsProductPolicy = resolveWsProductPolicyFromEnv();
console.log(
  `[relay] WS product policy=${wsProductPolicy}` +
    (wsProductPolicy === "require"
      ? " (REQUIRE_FAMILY_PRODUCT on — thin clients must send product=)"
      : wsProductPolicy === "allowlist"
        ? " (default until apps ship; set ENVOYMESH_RELAY_REQUIRE_FAMILY_PRODUCT=1 later)"
        : " (no product gate)"),
);

if (Object.keys(circuitRelayServerConfig).length > 0) {
  const parts: string[] = [];
  if (circuitRelayServerConfig.maxReservations !== undefined) {
    parts.push(`maxReservations=${circuitRelayServerConfig.maxReservations}`);
  }
  if (circuitRelayServerConfig.reservationTtl !== undefined) {
    parts.push(`reservationTtl=${circuitRelayServerConfig.reservationTtl}ms`);
  }
  if (circuitRelayServerConfig.defaultDataLimit !== undefined) {
    parts.push(`defaultDataLimit=${circuitRelayServerConfig.defaultDataLimit}B`);
  }
  if (circuitRelayServerConfig.defaultDurationLimit !== undefined) {
    parts.push(`defaultDurationLimit=${circuitRelayServerConfig.defaultDurationLimit}ms`);
  }
  if (circuitRelayServerConfig.hopTimeout !== undefined) {
    parts.push(`hopTimeout=${circuitRelayServerConfig.hopTimeout}ms`);
  }
  if (circuitRelayServerConfig.maxOutboundStopStreams !== undefined) {
    parts.push(`maxOutboundStopStreams=${circuitRelayServerConfig.maxOutboundStopStreams}`);
  }
  console.log(`[relay] circuit-relay-v2 server config: ${parts.join(" ")}${args.relayPublicMode ? " (public mode)" : ""}`);
} else {
  console.log(`[relay] circuit-relay-v2 server config: libp2p defaults (15 reservations, 2 min TTL, 128 KiB data) — pass --relay-public-mode or --advertise-addr for community-relay tuning`);
}

let started = false;
let httpServer: ReturnType<typeof createServer> | null = null;
let capabilityRegistry: CapabilityRegistry | undefined;
// Throttle O(n) expiry sweeps to once per 5s on hot paths (checkin/lookup);
// capacity caps stay unconditional. Visibility is unaffected — lookups
// filter expired entries inline. See roster/router pruneIntervalMs.
const relayRoster = createRelayRoster({ pruneIntervalMs: 5_000 });
const relayLookupRouter = createRelayLookupRouter({ pruneIntervalMs: 5_000 });
const relayControlIdentity = await loadOrCreateRelayControlIdentity(args.profileDir);
const relayMetrics = createRelayMetrics();
const RELAY_FORWARD_LOOKUP_REPLY_MS = 12_000;
const RELAY_BOOK_TTL_MS = 35 * 60_000;
const RELAY_HINTS_INTERVAL_MS = 90_000;
let hintsGossipTimer: ReturnType<typeof setInterval> | undefined;
let rendezvousSweeper: ReturnType<typeof setInterval> | undefined;
let statsInterval: ReturnType<typeof setInterval> | undefined;
let rateLimitCleanupInterval: ReturnType<typeof setInterval> | undefined;
let relayHealthTimer: ReturnType<typeof setInterval> | undefined;
let eventLoopLagTimer: ReturnType<typeof setInterval> | undefined;
// Hoisted to module scope so shutdown() can clear them (C4/M1 stability fixes).
let provideInterval: ReturnType<typeof setInterval> | undefined;
let detachRelayControl: (() => void) | undefined;
let detachCommunityJoinRetry: (() => void) | undefined;
let detachRosterPullSync: (() => void) | undefined;
let directWss: WebSocketServer | undefined;
let wss: WebSocketServer | undefined;
let homeTunnelProxy: ReturnType<typeof createHomeTunnelProxy> | undefined;
let relayHealthState: StandaloneRelayHealthState = createInitialStandaloneRelayHealthState();
let relayHealthSnapshot: StandaloneRelayHealthSnapshot | undefined;
let lastEventLoopLagMs = 0;
/** Consecutive hints-gossip ticks where every probe failed (control-plane progress signal). */
let consecutiveGossipFailures = 0;
/** Gossip-stall libp2p restarts since the last successful gossip tick. Survives
 *  restarts so a permanently stalled relay escalates to supervisor exit. */
let gossipStallRestartCount = 0;
let relayRepairInProgress = false;
let stopRelayLivenessWatchdog: (() => void) | undefined;

function currentRelayHealthSnapshot(): StandaloneRelayHealthSnapshot {
  return (
    relayHealthSnapshot ?? {
      // Typed status has no "starting" — use unhealthy until mesh.start() finishes
      // so /readyz returns 503 while /health stays 200 (liveness).
      status: started ? "healthy" : "unhealthy",
      checkedAt: new Date().toISOString(),
      uptimeMs: Date.now() - startedAtMs,
      reasons: started ? [] : ["relay is starting"],
      actions: ["none"],
      listenAddrCount: started ? mesh.multiaddrs.length : 0,
      connectedRelayPeerCount: 0,
      eventLoopLagMs: lastEventLoopLagMs,
      consecutiveGossipFailures,
      gossipStallRestartCount,
      recentFatalErrorCount: 0,
      recoveryCounters: createInitialStandaloneRelayHealthState().counters,
    }
  );
}

/**
 * /health = process liveness (always 200 if the event loop answered).
 * /readyz = mesh readiness (503 while starting / unhealthy / critical).
 * Mixing readiness into /health made wedge watchdogs kill soft libp2p repairs.
 */
function writeRelayProbeResponse(res: ServerResponse, kind: "health" | "readyz"): void {
  const snapshot = currentRelayHealthSnapshot();
  if (kind === "health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        ok: true,
        ...snapshot,
        relayCapacity: relayCapacitySnapshot.autoCapacityEnabled
          ? {
              capacityScore: relayCapacitySnapshot.capacityScore,
              tier: relayCapacitySnapshot.tier,
              reservationsBottleneck: relayCapacitySnapshot.breakdown.reservationsBottleneck,
              connectionsBottleneck: relayCapacitySnapshot.breakdown.connectionsBottleneck,
              hardwareConnectionFloor: relayCapacitySnapshot.hardwareConnectionFloor,
              hardwareConnectionCeiling: relayCapacitySnapshot.hardwareConnectionCeiling,
              hardwareReservationFloor: relayCapacitySnapshot.hardwareReservationFloor,
              hardwareReservationCeiling: relayCapacitySnapshot.hardwareReservationCeiling,
              maxConnections: relayCapacitySnapshot.maxConnections,
              maxReservations: relayCapacitySnapshot.maxReservations,
              effectiveMaxPeers: relayCapacitySnapshot.effectiveMaxPeers,
              adaptiveConnectionBudget: relayCapacitySnapshot.adaptiveConnectionBudget,
              adaptiveReservationBudget: relayCapacitySnapshot.adaptiveReservationBudget,
              autoCapacity: true,
            }
          : undefined,
      }),
    );
    return;
  }
  const ready =
    snapshot.status === "healthy" || snapshot.status === "degraded";
  res.writeHead(ready ? 200 : 503, { "Content-Type": "application/json" });
  res.end(
    JSON.stringify({
      ok: ready,
      ready,
      reason: ready ? undefined : snapshot.reasons.join(";") || snapshot.status,
      ...snapshot,
    }),
  );
}

// ============================================================================
// RATE LIMITING: Track registrations per peer to prevent abuse
// ============================================================================
const peerRegistrationCount = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_WINDOW_MS = 60_000; // 1 minute window
const RATE_LIMIT_MAX_REGISTRATIONS = 10; // max registrations per peer per window
const MAX_RATE_LIMIT_ENTRIES = 10_000; // Prevent memory exhaustion

function checkRegistrationRateLimit(peerId: string): boolean {
  // Guard against invalid input
  if (!peerId || typeof peerId !== "string") {
    return false;
  }

  // Prevent memory exhaustion - evict oldest entry if at capacity.
  // Unconditional LRU: evicts the single oldest entry by resetAt regardless
  // of whether it's expired. Without unconditional eviction, a map full of
  // valid entries (the attack scenario) would never shrink (review finding M4).
  if (peerRegistrationCount.size >= MAX_RATE_LIMIT_ENTRIES) {
    let oldest: string | null = null;
    let oldestExpiry = Infinity;
    for (const [id, entry] of peerRegistrationCount) {
      if (entry.resetAt < oldestExpiry) {
        oldest = id;
        oldestExpiry = entry.resetAt;
      }
    }
    if (oldest) {
      peerRegistrationCount.delete(oldest);
    }
  }

  const now = Date.now();
  const entry = peerRegistrationCount.get(peerId);

  if (!entry || entry.resetAt < now) {
    peerRegistrationCount.set(peerId, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }

  if (entry.count >= RATE_LIMIT_MAX_REGISTRATIONS) {
    return false;
  }

  entry.count++;
  return true;
}

// ============================================================================
// MESSAGE DEDUPLICATION: Prevent processing the same message ID twice
// ============================================================================
const seenMessageIds = new Map<string, number>(); // messageId → timestamp
const MAX_SEEN_MESSAGE_IDS = 100_000;
const SEEN_MESSAGE_ID_TTL_MS = 5 * 60 * 1000; // 5 minutes

function isMessageSeen(messageId: string): boolean {
  // Guard against invalid input
  if (!messageId || typeof messageId !== "string") {
    return true; // Treat invalid IDs as "seen" to reject them
  }
  const ts = seenMessageIds.get(messageId);
  if (!ts) return false;
  if (Date.now() - ts > SEEN_MESSAGE_ID_TTL_MS) {
    seenMessageIds.delete(messageId);
    return false;
  }
  return true;
}

function markMessageSeen(messageId: string): void {
  // Guard against invalid input
  if (!messageId || typeof messageId !== "string") {
    return;
  }

  // Evict oldest entries if we're at capacity. Uses a simple sweep of
  // expired entries first, then unconditional eviction of the oldest
  // by timestamp. Avoids the O(n log n) sort-per-insert that was a
  // CPU DoS vector under flood (review finding M4).
  if (seenMessageIds.size >= MAX_SEEN_MESSAGE_IDS) {
    const now = Date.now();
    // Phase 1: delete all expired entries (cheap pass, usually frees enough).
    let anyExpired = false;
    for (const [id, ts] of seenMessageIds) {
      if (now - ts > SEEN_MESSAGE_ID_TTL_MS) {
      seenMessageIds.delete(id);
        anyExpired = true;
      }
    }
    // Phase 2: if still at capacity (all entries valid), evict the
    // single oldest entry (unconditional LRU, one pass — O(n) not O(n log n)).
    if (!anyExpired && seenMessageIds.size >= MAX_SEEN_MESSAGE_IDS) {
      let oldest: string | null = null;
      let oldestTs = Infinity;
      for (const [id, ts] of seenMessageIds) {
        if (ts < oldestTs) {
          oldest = id;
          oldestTs = ts;
        }
      }
      if (oldest) seenMessageIds.delete(oldest);
    }
  }
  seenMessageIds.set(messageId, Date.now());
}

// ============================================================================
// PERIODIC CLEANUP: Rate limit map and seen message IDs
// ============================================================================
rateLimitCleanupInterval = setInterval(() => {
  try {
    const now = Date.now();
    let cleaned = 0;
    for (const [peerId, entry] of peerRegistrationCount.entries()) {
      if (entry.resetAt < now) {
        peerRegistrationCount.delete(peerId);
        cleaned++;
      }
    }
    if (cleaned > 0) {
      console.log(`[relay] Rate limit cleanup: removed ${cleaned} expired entries`);
    }
  } catch (err) {
    console.error("[relay] Rate limit cleanup error:", err);
  }

  // Clean up expired seenMessageIds entries (TTL-based)
  try {
    const cutoff = Date.now() - SEEN_MESSAGE_ID_TTL_MS;
    let cleaned = 0;
    for (const [id, ts] of seenMessageIds) {
      if (ts < cutoff) {
        seenMessageIds.delete(id);
        cleaned++;
      }
    }
    if (cleaned > 0) {
      console.log(`[relay] Seen message IDs cleanup: removed ${cleaned} expired entries`);
    }
  } catch (err) {
    console.error("[relay] Seen message IDs cleanup error:", err);
  }
}, 60_000);

async function shutdown(): Promise<void> {
  console.log("[relay] Shutting down...");
  if (rateLimitCleanupInterval) {
    clearInterval(rateLimitCleanupInterval);
    rateLimitCleanupInterval = undefined;
  }
  if (rendezvousSweeper) {
    clearInterval(rendezvousSweeper);
    rendezvousSweeper = undefined;
  }
  if (statsInterval) {
    clearInterval(statsInterval);
    statsInterval = undefined;
  }
  if (relayHealthTimer) {
    clearInterval(relayHealthTimer);
    relayHealthTimer = undefined;
  }
  if (eventLoopLagTimer) {
    clearInterval(eventLoopLagTimer);
    eventLoopLagTimer = undefined;
  }
  if (hintsGossipTimer) {
    clearInterval(hintsGossipTimer);
    hintsGossipTimer = undefined;
  }
  // C4: clear the DHT re-provide interval + detach the relay-control handler.
  if (provideInterval) {
    clearInterval(provideInterval);
    provideInterval = undefined;
  }
  if (detachRelayControl) {
    detachRelayControl();
    detachRelayControl = undefined;
  }
  if (detachCommunityJoinRetry) {
    detachCommunityJoinRetry();
    detachCommunityJoinRetry = undefined;
  }
  if (detachRosterPullSync) {
    detachRosterPullSync();
    detachRosterPullSync = undefined;
  }
  // M1: explicitly close the WebSocket servers and home-tunnel-proxy so active
  // connections are terminated promptly (systemd SIGTERM shouldn't hang).
  try {
    await homeTunnelProxy?.shutdown();
  } catch {
    /* ignore */
  }
  homeTunnelProxy = undefined;
  try {
    directWss?.close();
  } catch {
    /* ignore */
  }
  try {
    wss?.close();
  } catch {
    /* ignore */
  }
  directWss = undefined;
  wss = undefined;
  if (httpServer) {
    httpServer.close();
  }
  if (stopRelayLivenessWatchdog) {
    try {
      stopRelayLivenessWatchdog();
    } catch {
      /* ignore */
    }
    stopRelayLivenessWatchdog = undefined;
  }
  if (started) {
    await mesh.stop();
  }
  logBuffer.dispose();
  console.log("[relay] Stopped.");
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

function startEventLoopLagMonitor(): void {
  let expectedAt = Date.now() + EVENT_LOOP_LAG_SAMPLE_MS;
  eventLoopLagTimer = setInterval(() => {
    const now = Date.now();
    lastEventLoopLagMs = Math.max(0, now - expectedAt);
    expectedAt = now + EVENT_LOOP_LAG_SAMPLE_MS;
  }, EVENT_LOOP_LAG_SAMPLE_MS);
}

function startRelayHealthWatchdog(): void {
  relayHealthTimer = setInterval(() => {
    void runRelayHealthCycle("periodic").catch((error) => {
      recordFatalError("relayHealthWatchdog", error);
      console.error("[relay] Health watchdog failed:", error);
    });
  }, RELAY_HEALTH_INTERVAL_MS);
}

async function runRelayHealthCycle(source: "startup" | "periodic"): Promise<void> {
  // Fingerprint dial/connection pressure when lag is high (same class as
  // home-node overnight async-generator wedges).
  if (started && lastEventLoopLagMs > 2_000) {
    try {
      const conn = mesh.getConnectionStats();
      console.warn(
        `[relay] event-loop lag=${lastEventLoopLagMs}ms dialQueue=${conn.dialQueueLength ?? "?"} ` +
          `totalPeers=${conn.totalPeerIds} totalConns=${conn.totalConnections} ` +
          `reservations=${mesh.getCircuitRelayReservationCount()} (source=${source})`,
      );
    } catch {
      /* ignore */
    }
  }

  const result = evaluateStandaloneRelayHealth({
    startedAtMs,
    listenAddrs: started ? mesh.multiaddrs : [],
    connectedRelayPeerCount: started ? mesh.getConnectedRelayPeerIds().length : 0,
    httpEnabled: args.httpPort != null,
    httpListening: args.httpPort == null || httpServer?.listening === true || (source === "startup" && httpServer != null),
    eventLoopLagMs: lastEventLoopLagMs,
    consecutiveGossipFailures,
    gossipStallRestartCount,
    rssBytes: process.memoryUsage().rss,
    recentFatalErrors,
    previous: relayHealthState,
    maxRssBytesOverride: relayCapacityMaxRssMb * 1024 * 1024,
  });
  relayHealthState = result.state;
  relayHealthSnapshot = result.snapshot;

  const reasonText = result.snapshot.reasons.join("; ") || "-";
  console.log(
    `[relay] Health ${result.snapshot.status} source=${source} actions=${result.snapshot.actions.join(",")} reasons=${reasonText}`,
  );

  if (result.snapshot.actions.includes("exit-for-supervisor")) {
    await exitForSupervisor(reasonText);
    return;
  }

  if (result.snapshot.actions.includes("restart-libp2p")) {
    // A restart requested because gossip stalled counts toward escalation.
    // The counter survives the restart and is only reset by a successful
    // gossip tick (see startSiblingHintsGossip), so a relay that stays
    // stalled will escalate to exit-for-supervisor after a bounded number
    // of repair attempts instead of flapping restarts forever.
    if (result.snapshot.reasons.some((reason) => reason.startsWith("gossip stalled"))) {
      gossipStallRestartCount += 1;
    }
    await restartLibp2pForHealth(reasonText);
  }
}

async function restartLibp2pForHealth(reason: string): Promise<void> {
  if (relayRepairInProgress) {
    return;
  }
  relayRepairInProgress = true;
  try {
    console.warn(`[relay] Health requested libp2p restart: ${reason}`);
    if (started) {
      await mesh.stop();
      started = false;
    }
  await mesh.start();
  started = true;
    // Give the control plane a fresh stall window after a repair; otherwise
    // the still-stalled gossip counter would immediately re-trigger restart
    // escalation before gossip has had a chance to recover (tick every 90s).
    consecutiveGossipFailures = 0;
    console.warn("[relay] Libp2p restart completed.");
  } catch (error) {
    recordFatalError("libp2pRestart", error);
    console.error("[relay] Libp2p restart failed; exiting for supervisor:", error);
    await exitForSupervisor("libp2p restart failed");
  } finally {
    relayRepairInProgress = false;
  }
}

async function exitForSupervisor(reason: string): Promise<void> {
  console.error(`[relay] Critical health state; exiting for supervisor restart: ${reason}`);
  try {
    if (started) {
      await mesh.stop();
      started = false;
    }
  } catch (error) {
    console.error("[relay] Failed to stop cleanly before supervisor exit:", error);
  } finally {
    process.exit(2);
  }
}

function relayCircuitBases(): string[] {
  const bases = [
    ...args.advertiseAddrs,
    ...mesh.multiaddrs,
  ]
    .map((a) => a.trim())
    .filter((a) => a.length > 0 && a.includes("/p2p/") && !a.includes("/p2p-circuit"));
  return [...new Set(bases)];
}

function seedRelayBookFromBootstrap(selfPeerId: string): void {
  const expiresAt = new Date(Date.now() + RELAY_BOOK_TTL_MS).toISOString();
  let seeded = 0;
  for (const addr of args.bootstrapPeers) {
    const t = addr.trim();
    if (!t || t.includes("/p2p-circuit/") || t.includes("bootstrap.libp2p.io")) continue;
    const m = t.match(/\/p2p\/([^/]+)$/);
    const relayId = m?.[1];
    if (!relayId || relayId === selfPeerId) continue;
    relayRoster.registerRelay({
      relayId,
      addrs: [t],
      relation: "sibling",
      state: "verified",
      expiresAt,
    });
    seeded += 1;
  }
  if (seeded > 0) {
    console.log(`[relay] Seeded ${seeded} sibling(s) into relay book from --bootstrap`);
  }
}

// ingestSiblingHints is now imported from standalone-relay-control.ts
// (shared between production binary and E2E tests). The call sites below
// use the wrapper that passes (relayRoster, mesh, hints, opts, TTL).

function startSiblingHintsGossip(): void {
  if (hintsGossipTimer) return;
  let gossipInFlight = false;
  const tick = async (): Promise<void> => {
    if (gossipInFlight) return;
    gossipInFlight = true;
    try {
      const selfPeerId = mesh.peerId;
      // Primary gossip: probe verified/active/seed siblings (refresh + learn new candidates).
      // Never probe self — the roster refuses to register self, but a stale
      // entry could still appear (defense in depth against "Can not dial self").
      const verifiedBook = relayRoster
        .relayBook()
        .filter(
          (e) =>
            e.relayId !== selfPeerId &&
            e.expiresAt > Date.now() &&
            (e.state === "verified" || e.state === "active" || e.state === "seed") &&
            e.addrs.length > 0,
        )
        .slice(0, 4);

      // Gossip only verified siblings. Candidates from leaf checkins or untrusted
      // hints never auto-promote — admission requires relay.join from a preset gatekeeper.
      const targets = verifiedBook;
      let gossipSucceeded = false;
      await Promise.allSettled(
        targets.map(async (entry) => {
          const target = entry.addrs[0];
          if (!target) return;
          try {
            const payload = createRelayHintsRequestPayload({
              reason: "refresh",
              maxResults: 8,
              expiresAt: new Date(Date.now() + RELAY_BOOK_TTL_MS).toISOString(),
            });
            const envelope = relayControlIdentity.signControl({
              intent: "relay.hints.request",
              payload,
              recipientPeerId: entry.relayId.startsWith("/") ? undefined : entry.relayId,
            });
            const reply = await mesh.sendExpectReply(target, envelope, {
              timeoutMs: RELAY_FORWARD_LOOKUP_REPLY_MS,
            });
            if (reply.intent !== "relay.hints.response") {
              relayRoster.recordRelayFailure(entry.relayId);
              return;
            }
            const response = parseRelayHintsResponsePayload(reply.payload);
            // Successful RTT → refresh verified sibling + ingest vouched hints.
            relayRoster.promoteRelay(entry.relayId, entry.state);
            ingestSiblingHints(
              relayRoster,
              mesh,
              response.relayHints,
              { verified: false, trustSourcePeerId: entry.relayId },
              RELAY_BOOK_TTL_MS,
            );
            gossipSucceeded = true;
            console.log(
              `[relay] hints gossip ok target=${entry.relayId.slice(0, 12)}… got=${response.relayHints.length}`,
            );
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            const after = relayRoster.recordRelayFailure(entry.relayId);
            const demoteNote = after
              ? ` failures=${after.failureCount} state=${after.state}`
              : " removed";
            console.warn(
              `[relay] hints gossip failed target=${entry.relayId.slice(0, 12)}… error=${msg}${demoteNote}`,
            );
          }
        }),
      );
      // Control-plane progress signal for the health watchdog. An empty book
      // is idle, not a stall; only an all-failed tick counts as a failure.
      // A successful tick also clears the stall-restart counter, so a relay
      // that recovers stops escalating.
      if (targets.length === 0 || gossipSucceeded) {
        consecutiveGossipFailures = 0;
        gossipStallRestartCount = 0;
      } else {
        consecutiveGossipFailures += 1;
      }
    } finally {
      gossipInFlight = false;
    }
  };
  void tick();
  hintsGossipTimer = setInterval(() => {
    void tick();
  }, RELAY_HINTS_INTERVAL_MS);
}

try {
  await mesh.start();
  started = true;

  if (relayCapacitySnapshot.autoCapacityEnabled) {
    const applied = mesh.setCircuitRelayServerMaxReservations(
      relayCapacityRuntimeState.adaptiveReservationBudget,
    );
    if (!applied) {
      console.warn(
        "[relay-capacity] could not apply initial adaptive reservation cap — " +
          "will retry on next stats tick",
      );
    }
  }

  const listenAddrs = mesh.multiaddrs;
  console.log(`[relay] Relay server started.`);
  console.log(`[relay] Listen addresses: ${listenAddrs.join(", ")}`);
  console.log(`[relay] Peer ID: ${mesh.peerId}`);
  console.log(`[relay] Control identity: ${relayControlIdentity.peerId}`);
  console.log(`[relay] Ready to accept relay connections.`);

  // Drop non-family libp2p peers soon after Identify (do not wait for stats tick).
  mesh.onPeerConnect(({ peerId }) => {
    void (async () => {
      await new Promise((r) => setTimeout(r, 2_500));
      const protect = [
        ...mesh
          .inspectCircuitRelayReservations()
          .map((r) => r.peerId)
          .filter((id): id is string => Boolean(id)),
        ...DEFAULT_ENVOY_COMMUNITY_RELAY_PEER_IDS,
      ];
      await mesh.closeIfNonFamilyPeer(peerId, { protectPeerIds: protect });
    })().catch((err) => {
      console.warn(
        "[relay] closeIfNonFamilyPeer failed:",
        err instanceof Error ? err.message : err,
      );
    });
  });

  relayRoster.setSelfPeerId(mesh.peerId);
  seedRelayBookFromBootstrap(mesh.peerId);
  startSiblingHintsGossip();

  // FD limit check — warn operators who haven't raised ulimit -n.
  // 1024 reservations + WS connections can exhaust the default 1024 FD
  // limit on many Linux boxes. Node.js surfaces the soft limit via
  // process.stdout.fd (not the OS rlimit), so use the OS API directly.
  try {
    const { execSync } = await import("node:child_process");
    // ulimit is a shell builtin, not an executable — must run via shell.
    const ulimitOut = execSync("ulimit -n", { timeout: 2000, shell: "/bin/sh" }).toString().trim();
    const fdLimit = parseInt(ulimitOut, 10);
    const recommendedMin = 4096;
    if (!isNaN(fdLimit) && fdLimit < recommendedMin) {
      console.warn(
        `[relay] WARNING: file descriptor limit is ${fdLimit} (recommended ≥${recommendedMin}). ` +
        `Raise with: ulimit -n ${recommendedMin} (or set LimitNOFILE=${recommendedMin} in systemd). ` +
        `With ${args.relayPublicMode ? "1024" : "15"} reservations + WebSocket connections, ` +
        `the relay may run out of file descriptors under load.`,
      );
    }
  } catch {
    // ulimit not available (Windows) — skip silently.
  }

  // DHT server mode: advertise self + periodically re-provide so other
  // peers can findPeer(this relay) via DHT. Client-mode relays skip this
  // (they can query but can't serve routing records).
  if (args.enableDht && !args.dhtClientMode) {
    console.log("[relay] DHT server mode: advertising self on DHT for findPeer discovery");
    void mesh.provideSelf().catch((err) => {
      console.warn("[relay] provideSelf failed at startup:", err instanceof Error ? err.message : String(err));
    });
    // Re-advertise every 10 minutes (TTL on DHT records is typically 24h,
    // but re-providing keeps the routing table fresh).
    provideInterval = setInterval(() => {
      // L1: log failures instead of silently swallowing — a relay that
      // looks healthy but can't provide is silently un-discoverable.
      mesh.provideSelf().catch((err) => {
        console.warn("[relay] periodic provideSelf failed:", err instanceof Error ? err.message : String(err));
      });
    }, 10 * 60_000);
    // Don't keep the process alive just for this timer.
    if (provideInterval.unref) provideInterval.unref();
  }

  // Phase 46 — Attach the shared standalone relay control-plane handlers
  // (checkin / lookup / miss-forward / hints). This replaces the inline
  // duplicate that was previously in the mesh.onMessage handler below.
  // Production binary and E2E tests now share the same implementation.
  detachRelayControl = attachStandaloneRelayControl({
    mesh,
    roster: relayRoster,
    router: relayLookupRouter,
    identity: relayControlIdentity,
    circuitBases: relayCircuitBases,
    forwardTimeoutMs: RELAY_FORWARD_LOOKUP_REPLY_MS,
    bookTtlMs: RELAY_BOOK_TTL_MS,
    communityJoin: {
      joinToken: args.relayJoinToken,
      relayPublicMode: args.relayPublicMode,
    },
    onCheckin: (info) => {
      relayMetrics.recordCheckin();
    },
    onLookup: (info) => {
      relayMetrics.recordLookup({
        topicHash: info.topicHash,
        targetPeerId: info.targetPeerId,
        capability: info.capability,
        peersReturned: info.peersReturned,
      });
    },
  });

  const rosterFilePath = resolveRelayRosterFilePath({
    profileDir: args.profileDir,
    envPath: process.env.ENVOYMESH_RELAY_ROSTER_PATH,
  });
  await ensureRelayRosterSeeded({
    destPath: rosterFilePath,
    seedPath: process.env.ENVOYMESH_RELAY_ROSTER_SEED,
  });
  if (args.httpPort && args.relayJoinToken && !args.skipCommunitySiblings) {
    detachRosterPullSync = startRelayRosterPullSync({
      localPath: rosterFilePath,
      extraMultiaddrs: () => [
        ...relayCircuitBases(),
        ...relayRoster.verifiedRelayHints(16).flatMap((h) => h.multiaddrs ?? []),
      ],
    });
  }

  async function publishSelfRosterAfterJoin(): Promise<void> {
    if (!args.relayJoinToken || args.skipCommunitySiblings) return;
    if (process.env.ENVOYMESH_RELAY_ROSTER_PUBLISH === "0") {
      console.log("[relay-roster-sync] publish skipped (ENVOYMESH_RELAY_ROSTER_PUBLISH=0)");
      return;
    }
    const publicAddrs = relayCircuitBases();
    const selfEntry = buildSelfRosterEntry({
      peerId: mesh.peerId,
      publicAddrs,
      id: process.env.ENVOYMESH_RELAY_ROSTER_ID,
      region: process.env.ENVOYMESH_RELAY_ROSTER_REGION,
      priority: process.env.ENVOYMESH_RELAY_ROSTER_PRIORITY
        ? Number(process.env.ENVOYMESH_RELAY_ROSTER_PRIORITY)
        : undefined,
    });
    if (!selfEntry) {
      console.warn("[relay-roster-sync] publish skipped (no public multiaddrs yet)");
      return;
    }
    const skipSelf = args.httpPort
      ? selfRosterHttpUrlsFromAddrs(publicAddrs, args.httpPort)
      : [];
    const result = await publishSelfOntoFleetRoster({
      localPath: rosterFilePath,
      joinToken: args.relayJoinToken,
      selfEntry,
      extraMultiaddrs: publicAddrs,
      selfHttpUrlsToSkip: skipSelf,
    });
    if (!result.ok) {
      console.warn(`[relay-roster-sync] publish failed: ${result.reason}`);
    }
  }

  if (args.relayJoinToken && !args.skipCommunitySiblings) {
    detachCommunityJoinRetry = startCommunityRelayJoinRetry({
      mesh,
      identity: relayControlIdentity,
      roster: relayRoster,
      joinToken: args.relayJoinToken,
      publicAddrs: relayCircuitBases,
      bookTtlMs: RELAY_BOOK_TTL_MS,
      skipCommunitySiblings: args.skipCommunitySiblings,
      onJoined: () => {
        void publishSelfRosterAfterJoin();
      },
    });
  }

  if (args.enableRendezvous) {
    capabilityRegistry = new CapabilityRegistry({ verbosity: "full", logPrefix: "[registry]" });
    rendezvousSweeper = capabilityRegistry.startSweeper();
    console.log("[relay] Rendezvous capability registry enabled (TTL + indexes)");
  } else {
    console.warn(
      "[relay] Rendezvous storage disabled; rendezvous.register/query still get empty/query-less ACKs so clients using sendExpectReply do not hang.",
    );
  }

  if (args.httpPort) {
    // Direct client WebSocket connections (mobile → relay direct envelope routing)
    directWss = new WebSocketServer({ noServer: true });
    const _directWss = directWss; // local alias (non-undefined within this block)
    // M2: WSS servers must have error handlers — a bad upgrade/TLS reset emits
    // 'error' with no listener → uncaughtException on a long-running relay.
    _directWss.on("error", (err) => {
      console.warn("[relay] directWss error:", err instanceof Error ? err.message : String(err));
    });
    const directClients = new Map<WebSocket, string>(); // ws → peerId
    const MAX_DIRECT_CLIENTS = 200;

    // WebSocket proxy for mobile client connections (Phase 10A relay bridge)
    wss = new WebSocketServer({ noServer: true });
    const _wss = wss; // local alias
    _wss.on("error", (err) => {
      console.warn("[relay] proxyWss error:", err instanceof Error ? err.message : String(err));
    });
    const proxySlots = new ProxyConnectionSlots({
      maxTotal: MAX_PROXY_CONNECTIONS,
      maxPerTarget: MAX_PROXY_CONNS_PER_TARGET,
    });
    /** Live client-proxy callers tagged by `?product=` (Veda / EnvoyDev mobile / …). */
    const proxyClientMeta = new Map<
      WebSocket,
      { product?: string; kind: string; targetPeerId: string }
    >();
    /** Admin `/peers` polls often; Identify peerStore reads for ~280 peers are expensive. */
    const PEERS_DESCRIBE_CACHE_TTL_MS = 5_000;
    let peersDescribeCache:
      | { atMs: number; peers: Awaited<ReturnType<EnvoyMesh["describeConnectedPeers"]>> }
      | undefined;

    function wsProxyProductSummary(): Record<string, number> {
      const counts: Record<string, number> = {};
      for (const meta of proxyClientMeta.values()) {
        const key = meta.product ?? meta.kind;
        counts[key] = (counts[key] ?? 0) + 1;
      }
      return counts;
    }

    // ------------------------------------------------------------------------
    // Home-tunnel-proxy (TURN-like, for NAT-traversing pairing)
    // ------------------------------------------------------------------------
    // Home nodes behind NAT cannot be reached directly by libp2p. They
    // maintain a persistent outbound WebSocket to
    // /ws/home?peerId=<homePeerId>. When a mobile client arrives at
    // /ws?target=<homePeerId>&token=... and the target has a registered
    // tunnel, traffic is forwarded through the tunnel instead of a
    // libp2p dial. This makes pairing work regardless of NAT.
    //
    // The full state machine (channel tracking, orphan detection,
    // re-claim on new tunnel) lives in `./home-tunnel-proxy.ts` so it
    // can be unit-tested in isolation.
    const MAX_HOME_TUNNELS = 200;
    homeTunnelProxy = createHomeTunnelProxy({
      maxHomeTunnels: MAX_HOME_TUNNELS,
      // One budget with libp2p client-proxy (no 10+10 double cap).
      proxySlots,
      maxProxyConnections: MAX_PROXY_CONNECTIONS,
      maxProxyConnectionsPerTarget: MAX_PROXY_CONNS_PER_TARGET,
      maxHomeTunnelDataBytes: MAX_HOME_TUNNEL_DATA_BYTES,
      logPrefix: "[relay]",
    });
    const _homeTunnelProxy = homeTunnelProxy; // local alias (non-undefined within block)

    const adminDeps: AdminHttpDeps = {
      creds: adminCreds,
      logBuffer,
      adminUiRoot,
      buildStatus: () => {
        const conn = mesh.getConnectionStats();
        const health = currentRelayHealthSnapshot();
        const versions = buildRelayVersionReport(new Date(startedAtMs).toISOString());
        const tunnelStats = _homeTunnelProxy.stats();
        const metrics = relayMetrics.snapshot();
        const wsProxyHomeTunnel = tunnelStats.mobileProxyConnections;
        const wsProxyConnections = proxySlots.totalConnections;
        const wsProxyLibp2p = Math.max(0, wsProxyConnections - wsProxyHomeTunnel);
        return {
          uptimeMs: Date.now() - startedAtMs,
          health,
          peerId: mesh.peerId,
          listenAddrs: mesh.multiaddrs,
          advertiseAddrs: args.advertiseAddrs,
          publicMode: args.relayPublicMode,
          reservationCount: mesh.getCircuitRelayReservationCount(),
          maxReservations: circuitRelayServerConfig.maxReservations ?? 15,
          rosterSize: relayRoster.size(),
          connectionStats: conn,
          /** Shared slot budget (libp2p fallback + home-tunnel). */
          wsProxyConnections,
          wsProxyLibp2p,
          wsProxyHomeTunnel,
          wsProxyByProduct: wsProxyProductSummary(),
          homeTunnels: tunnelStats.homeTunnels,
          directClients: directClients.size,
          versions,
          metrics,
          topicHashes: relayRoster.topicHashSummary(32),
          relayCapacity: relayCapacitySnapshot.autoCapacityEnabled
            ? {
                tier: relayCapacitySnapshot.tier,
                adaptiveConnectionBudget: relayCapacitySnapshot.adaptiveConnectionBudget,
                adaptiveReservationBudget: relayCapacitySnapshot.adaptiveReservationBudget,
                maxConnections: relayCapacitySnapshot.maxConnections,
                maxReservations: relayCapacitySnapshot.maxReservations,
                effectiveMaxPeers: relayCapacitySnapshot.effectiveMaxPeers,
              }
            : undefined,
        };
      },
      buildReservations: () => {
        const reservations = mesh.inspectCircuitRelayReservations();
        return {
          count: reservations.length,
          reservations,
          checkedAt: new Date().toISOString(),
        };
      },
      buildPeers: async () => {
        const conn = mesh.getConnectionStats();
        const tunnelStats = _homeTunnelProxy.stats();
        const now = Date.now();
        const cached = peersDescribeCache;
        const peers =
          cached != null && now - cached.atMs < PEERS_DESCRIBE_CACHE_TTL_MS
            ? cached.peers
            : await (async () => {
                const fresh = await mesh.describeConnectedPeers();
                peersDescribeCache = { atMs: now, peers: fresh };
                return fresh;
              })();
        const byKind = summarizePeerKinds(peers.map((p) => p.kind));
        const wsProxyHomeTunnel = tunnelStats.mobileProxyConnections;
        const wsProxyConnections = proxySlots.totalConnections;
        const wsProxyLibp2p = Math.max(0, wsProxyConnections - wsProxyHomeTunnel);
        return {
          connectedPeerIds: conn.connectedPeerIds,
          connectedPeerCount: conn.connectedPeerIds.length,
          circuitPeerIds: conn.circuitPeerIds,
          circuitPeerCount: conn.circuitPeerIds.length,
          totalConnections: conn.totalConnections,
          rosterSize: relayRoster.size(),
          wsProxyConnections,
          wsProxyLibp2p,
          wsProxyHomeTunnel,
          wsProxyByProduct: wsProxyProductSummary(),
          homeTunnels: tunnelStats.homeTunnels,
          directClients: directClients.size,
          /** Per-peer Identify classification (ops label; spoofable). */
          peers,
          /** Counts of libp2p peer kinds for the admin strip. */
          byKind,
        };
      },
      buildRoster: () => {
        const live = new Set(
          mesh
            .inspectCircuitRelayReservations()
            .filter((r) => r.expireAt > Date.now())
            .map((r) => r.peerId),
        );
        const entries = relayRoster.entries().map((e) => ({
          peerId: e.peerId,
          ownerId: e.ownerId,
          displayName: e.displayName,
          capabilities: e.capabilities,
          topicHashes: e.advertisements.map((a) => a.topicHash).filter(Boolean),
          lastSeenAt: new Date(e.lastSeenAt).toISOString(),
          expiresAt: new Date(e.expiresAt).toISOString(),
          reservationFreshUntil: new Date(e.reservationFreshUntil).toISOString(),
          hasHopSlot: live.has(e.peerId),
        }));
        return {
          size: entries.length,
          topicHashes: relayRoster.topicHashSummary(64),
          entries,
          checkedAt: new Date().toISOString(),
        };
      },
      buildFleet: async () => {
        const conn = mesh.getConnectionStats();
        const fleetDocument = await loadRelayRosterDocument(rosterFilePath);
        return buildRelayAdminFleetSnapshot({
          selfPeerId: mesh.peerId,
          advertiseAddrs: args.advertiseAddrs,
          listenAddrs: mesh.multiaddrs.map(String),
          publicMode: args.relayPublicMode,
          httpPort: args.httpPort ?? undefined,
          connectedPeerIds: conn.connectedPeerIds,
          fleetDocument,
          relayBook: relayRoster.relayBook(),
          rosterRegion: process.env.ENVOYMESH_RELAY_ROSTER_REGION?.trim() || undefined,
          health: currentRelayHealthSnapshot(),
          relayCapacity: relayCapacitySnapshot.autoCapacityEnabled
            ? relayCapacitySnapshot
            : undefined,
        });
      },
      buildMetrics: () => ({
        ...relayMetrics.snapshot(),
        rosterSize: relayRoster.size(),
        reservationCount: mesh.getCircuitRelayReservationCount(),
        publicMode: args.relayPublicMode,
        advertiseAddrs: args.advertiseAddrs,
        checkedAt: new Date().toISOString(),
      }),
      restartLibp2p: (reason) => restartLibp2pForHealth(reason),
      restartProcess: () => {
        // Guard against concurrent restart from health watchdog + admin API.
        // relayRepairInProgress prevents double mesh.stop(); for process
        // restart, we just ensure shutdown hasn't already started.
        if (relayRepairInProgress) {
          console.warn("[relay] restartProcess skipped — another restart in progress");
          return;
        }
        void shutdown();
      },
    };

    httpServer = createServer((req: IncomingMessage, res: ServerResponse) => {
      // Fast path: answer /health and /readyz without entering the async
      // request pipeline (admin, roster, tunnels). Under load this still
      // needs the event loop — sibling liveness watchdog covers full wedges.
      const fastPath = (req.url ?? "/").split("?")[0] ?? "/";
      if (req.method === "GET" && fastPath === "/health") {
        writeRelayProbeResponse(res, "health");
        return;
      }
      if (req.method === "GET" && fastPath === "/readyz") {
        writeRelayProbeResponse(res, "readyz");
        return;
      }

      void (async () => {
        const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
        const pathname = url.pathname;

        if (await handleAdminRequest(req, res, pathname, url, adminDeps)) {
          return;
        }

        // Use the shared requiresAdminAuth helper as the single source of
        // truth for auth decisions (review n1 — was exported but unused).
        if (
          adminCreds &&
          requiresAdminAuth(pathname, adminCreds) &&
          !checkBasicAuth(req, adminCreds)
        ) {
          sendUnauthorized(res);
          return;
        }

        if (pathname === "/info") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            peerId: mesh.peerId,
            addrs: mesh.multiaddrs,
            rendezvous: args.enableRendezvous,
              clientProxy: true,
              rosterSize: relayRoster.size(),
          }),
        );
        } else if (pathname === "/version") {
          // Resolved libp2p + @envoymesh/* package versions + node + platform.
          // Operators rely on this to verify a redeploy actually picked up
          // the latest build — a stale package-lock.json can pin old versions
          // even after `git pull && ./scripts/run-relay.sh`.
          const report = buildRelayVersionReport(new Date(startedAtMs).toISOString());
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(
            JSON.stringify({
              ...report,
              publicMode: args.relayPublicMode,
              advertiseAddrs: args.advertiseAddrs,
              live: {
                rosterSize: relayRoster.size(),
                reservationCount: mesh.getCircuitRelayReservationCount(),
                maxReservations: circuitRelayServerConfig.maxReservations ?? 15,
                metrics: relayMetrics.snapshot(),
                topicHashes: relayRoster.topicHashSummary(16),
                checkedAt: new Date().toISOString(),
              },
            }),
          );
        } else if (pathname === "/protocols") {
          // The protocol strings the relay accepts on inbound streams + uses
          // when dialing outbound. Compare against what connecting peers
          // expect — a missing entry here is the smoking gun for "Protocol
          // selection failed" handshake errors.
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify(buildRelayProtocolReport()));
        } else if (pathname === "/health" || pathname === "/readyz") {
          // Also reachable via the sync fast-path above; keep for completeness.
          writeRelayProbeResponse(res, pathname === "/readyz" ? "readyz" : "health");
        } else if (await handleRelayRosterHttpRequest({
          req,
          res,
          pathname,
          profileDir: args.profileDir,
          envPath: process.env.ENVOYMESH_RELAY_ROSTER_PATH,
          joinToken: args.relayJoinToken,
          onApplied: async (doc, syncDepth) => {
            if (!args.relayJoinToken) return;
            await fanoutRelayRoster({
              document: doc,
              joinToken: args.relayJoinToken,
              syncDepth,
              skipUrls: args.httpPort
                ? selfRosterHttpUrlsFromAddrs(relayCircuitBases(), args.httpPort)
                : [],
            });
          },
        })) {
          return;
        } else if (pathname === "/reservations") {
          // Live circuit-relay-v2 reservation store size. Operators rely on
          // this to see "is the store filling up?" in real time without
          // scraping the relay log. A persistently-near-cap count means
          // the public-mode preset (or hand-tuned override) is too tight.
          const count = mesh.getCircuitRelayReservationCount();
          const maxReservations = circuitRelayServerConfig.maxReservations ?? 15;
          const pct = maxReservations > 0 ? Math.round((count / maxReservations) * 100) : 0;
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({
            count,
            maxReservations,
            utilizationPercent: pct,
            status: pct >= 90 ? "near-capacity" : pct >= 70 ? "high" : "ok",
            publicMode: args.relayPublicMode,
            reservationTtlMs: circuitRelayServerConfig.reservationTtl ?? (args.relayPublicMode ? 30 * 60_000 : 2 * 60_000),
            checkedAt: new Date().toISOString(),
          }));
        } else if (pathname === "/reservations/inspect") {
          // Per-peer reservation snapshot. Operators use this to answer
          // "who actually has a reservation on my relay?" without scraping
          // libp2p internals. Crucial for debugging /p2p-circuit/ dial
          // failures: if the target peer is not in this list, the relay
          // will refuse STOP traffic to them with NO_RESERVATION, and the
          // dialer's "peer closed stream" error is the symptom — the root
          // cause is on the target side (stale addRelay, expired TTL,
          // wrong relay, etc).
          try {
            const reservations = mesh.inspectCircuitRelayReservations();
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify({
              count: reservations.length,
              reservations,
              checkedAt: new Date().toISOString(),
            }));
          } catch (inspectErr) {
            res.writeHead(500, { "Content-Type": "application/json" });
            res.end(JSON.stringify({
              error: inspectErr instanceof Error ? inspectErr.message : String(inspectErr),
            }));
          }
        } else if (pathname === "/.well-known/agent-card.json") {
          // Phase 48C — A2A Agent Card Bridge. Publishes the relay's
          // Agent Card in A2A v1.0 format so external A2A clients can
          // discover this EnvoyMesh agent.
          // Opt-in via --a2a-bridge flag or ENVOYMESH_A2A_BRIDGE=1.
          if (!args.a2aBridgeEnabled) {
            res.writeHead(404);
            res.end();
      } else {
            // SECURITY: do NOT fall back to req.headers.host for the
            // gateway URL — a malicious Host header would otherwise
            // cause the published card to point clients at attacker-
            // controlled servers. Require --a2a-gateway-url (or
            // ENVOYMESH_A2A_GATEWAY_URL) to be set; if unset, fall
            // back to a safe loopback URL.
            const gatewayUrl = args.a2aBridgeGatewayUrl ??
              `http://127.0.0.1:${args.httpPort}`;
            // Delegate to the shared builder so the card shape can't
            // drift from the node-side builder.
            handleA2ARelayAgentCardRequest(
              req,
              res,
              {
                peerId: mesh.peerId,
                multiaddrs: mesh.multiaddrs.map(String),
                rosterSize: relayRoster.size(),
              },
              gatewayUrl,
              {
                // exposeOperational defaults to false — see security comment.
                sign: {
                  privateKeyPem: relayControlIdentity.privateKeyPem,
                  publicKeyPem: relayControlIdentity.publicKeyPem,
                  keyId: relayControlIdentity.peerId,
                },
              },
            );
          }
        } else if (pathname === "/.well-known/a2a/jsonrpc") {
          // Phase 48D — A2A Task Bridge. External A2A clients POST
          // JSON-RPC 2.0 here. The relay validates the bearer token,
          // looks up the home node, and forwards the body to the home
          // node for execution.
          //
          // Phase 48D.5 — forward via home-tunnel HTTP to the home node's
          // `/a2a/jsonrpc` (bearer preserved). Returns 502/504 when the
          // home peer has no live tunnel.
          if (!args.a2aBridgeEnabled) {
        res.writeHead(404);
        res.end();
            return;
          }
          await handleA2AJsonRpcProxy(req, res, {
            bearerTokens: a2aBearerTokens,
            lookupHomePeerId: (ownerId) => {
              const now = Date.now();
              const matches = relayRoster
                .entries()
                .filter((e) => e.ownerId === ownerId && e.expiresAt > now);
              if (matches.length === 0) return null;
              const withTunnel = matches.find((e) => _homeTunnelProxy.hasHomeTunnel(e.peerId));
              return (withTunnel ?? matches[0])!.peerId;
            },
            forwardToHome: async (homePeerId, body, headers, stream) => {
              const a2aPath =
                process.env.ENVOYMESH_A2A_HOME_PATH?.trim() || "/a2a/jsonrpc";
              return _homeTunnelProxy.requestHttpViaHomeTunnel(homePeerId, {
                method: "POST",
                path: a2aPath,
                headers: {
                  "Content-Type": "application/json",
                  ...(headers ?? {}),
                },
                body,
                ...(stream ? { onStream: stream } : {}),
              });
            },
            observe: ({ outcome, ownerId, durationMs }) => {
              console.log(
                `[relay] a2a jsonrpc outcome=${outcome} owner=${ownerId ?? "?"} ms=${durationMs ?? 0}`,
              );
            },
          });
        } else if (pathname.startsWith("/vault/")) {
          // Phase 48D.5 — proxy FileArtifact GETs to home via tunnel.
          if (!args.a2aBridgeEnabled) {
            res.writeHead(404);
            res.end();
            return;
          }
          const authHeader = req.headers["authorization"];
          const auth = Array.isArray(authHeader) ? authHeader[0] : authHeader;
          const token = auth?.startsWith("Bearer ") ? auth.slice(7).trim() : "";
          const tokenEntry = token
            ? a2aBearerTokens.find((t) => t.token === token)
            : undefined;
          if (!tokenEntry) {
            res.writeHead(401, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ ok: false, reason: "unauthorized" }));
            return;
          }
          const now = Date.now();
          const matches = relayRoster
            .entries()
            .filter((e) => e.ownerId === tokenEntry.ownerId && e.expiresAt > now);
          const withTunnel = matches.find((e) => _homeTunnelProxy.hasHomeTunnel(e.peerId));
          const homePeerId = (withTunnel ?? matches[0])?.peerId;
          if (!homePeerId || !_homeTunnelProxy.hasHomeTunnel(homePeerId)) {
            res.writeHead(504, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ ok: false, reason: "home tunnel unavailable" }));
            return;
          }
          const qs = url.search ?? "";
          const upstream = await _homeTunnelProxy.requestHttpViaHomeTunnel(homePeerId, {
            method: "GET",
            path: `${pathname}${qs}`,
            headers: { Authorization: `Bearer ${token}` },
          });
          if (!upstream) {
            res.writeHead(504, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ ok: false, reason: "upstream timeout" }));
            return;
          }
          res.writeHead(upstream.status, {
            "Content-Type": upstream.contentType ?? "application/octet-stream",
            "Cache-Control": "private, max-age=60",
            "Access-Control-Allow-Origin": "*",
          });
          res.end(upstream.body);
        } else {
          res.writeHead(404);
          res.end();
        }
      })().catch((err) => {
        console.error("[relay] HTTP handler error:", err);
        if (!res.headersSent) {
          res.writeHead(500);
          res.end();
        }
      });
    });

    httpServer.on("upgrade", (req, socket, head) => {
      const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);

      // ---- /ws/client — direct client envelope routing (mobile standalone) ----
      if (url.pathname === "/ws/client") {
        // Optional auth token check
        if (args.wsAuthToken) {
          const token = url.searchParams.get("token") ?? "";
          if (token !== args.wsAuthToken) {
            socket.write("HTTP/1.1 401 Unauthorized\r\n\r\nInvalid or missing token");
            socket.destroy();
            return;
          }
        }
        if (directClients.size >= MAX_DIRECT_CLIENTS) {
          socket.write("HTTP/1.1 503 Service Unavailable\r\n\r\nToo many direct clients");
          socket.destroy();
          return;
        }
        _directWss.handleUpgrade(req, socket, head, (ws) => {
          handleDirectClientConnection(ws);
        });
        return;
      }

      // ---- /ws/home — home node registers a persistent tunnel ----
      if (url.pathname === "/ws/home") {
        const peerId = (url.searchParams.get("peerId") ?? "").trim();
        void _homeTunnelProxy.handleHomeUpgrade(req, socket, head, peerId);
        return;
      }

      if (url.pathname !== "/ws") {
        socket.destroy();
        return;
      }

      // Read target / token from query params first, fall back to HTTP headers.
      // Mobile clients (HomeClawApp) may send these as upgrade headers (e.g.
      // x-pairing-token, x-target-peer-id, or sec-websocket-protocol).
      const hdr = (name: string): string | undefined => {
        const v = req.headers[name];
        return Array.isArray(v) ? v[0] : v;
      };
      const targetPeerId = (
        url.searchParams.get("target") ??
        hdr("x-target-peer-id") ??
        ""
      ).trim();
      if (!targetPeerId) {
        socket.write("HTTP/1.1 400 Bad Request\r\n\r\nMissing target peer ID");
        socket.destroy();
        return;
      }
      const token = (
        url.searchParams.get("token") ??
        hdr("x-pairing-token") ??
        hdr("sec-websocket-protocol") ??
        ""
      ).trim();
      // Ops label only (spoofable): which family app opened this client-proxy.
      // Phones without libp2p (Veda, EnvoyDev mobile) never appear in the peer
      // table — this is how the admin console attributes WS proxy load.
      const productQuery = (
        url.searchParams.get("product") ??
        url.searchParams.get("client") ??
        hdr("x-envoy-product") ??
        ""
      ).trim();

      _wss.handleUpgrade(req, socket, head, (ws) => {
        // SECURITY: /ws?target=<peerId> is unauthenticated at the relay
        // level — the token is passed through to the home node's handshake.
        // Anyone can open a connection and cause the relay to dial an
        // arbitrary peerId via CLIENT_PROXY_PROTOCOL. Mitigations:
        //   - MAX_PROXY_CONNECTIONS = 50 (total)
        //   - MAX_PROXY_CONNS_PER_TARGET = 10
        //   - family product= gate (below) on *both* tunnel and libp2p paths
        // Operators who want stricter control should set --ws-auth-token
        // (which gates /ws/client but not /ws?target= today — a future
        // hardening item is to extend the token gate to /ws?target=).
        //
        // Gate *before* attachMobileProxy so home-tunnel cannot bypass
        // REQUIRE_FAMILY_PRODUCT / allowlist.
        const productGate = evaluateWsProductGate(productQuery, wsProductPolicy);
        if (!productGate.ok) {
          console.warn(
            `[relay] client-proxy: rejected — ${productGate.closeMessage} (policy=${wsProductPolicy})`,
          );
          try {
            ws.close(1008, productGate.closeMessage);
          } catch {
            /* ignore */
          }
          return;
        }
        proxyClientMeta.set(ws, {
          ...(productGate.product ? { product: productGate.product } : {}),
          kind: productGate.kind,
          targetPeerId,
        });
        ws.on("close", () => {
          proxyClientMeta.delete(ws);
        });
        if (productGate.legacyMissingProduct) {
          console.log(
            `[relay] client-proxy: legacy thin client without product= ` +
              `(compat until apps ship; policy=${wsProductPolicy})`,
          );
        }
        _homeTunnelProxy.attachMobileProxy(ws, targetPeerId, token, (fallbackWs) => {
          void handleProxyConnection(fallbackWs, targetPeerId, token, productQuery);
        });
      });
    });

    async function handleProxyConnection(
      ws: WebSocket,
      targetPeerId: string,
      token: string,
      productQuery = "",
    ): Promise<void> {
      // Defense in depth — upgrade handler already gated; keep for direct calls.
      const productGate = evaluateWsProductGate(productQuery, wsProductPolicy);
      if (!productGate.ok) {
        console.warn(
          `[relay] client-proxy: rejected — ${productGate.closeMessage} (policy=${wsProductPolicy})`,
        );
        ws.close(1008, productGate.closeMessage);
        return;
      }

      const acquired = proxySlots.tryAcquire(ws, targetPeerId);
      if (!acquired.ok) {
        if (acquired.reason === "gone") {
          return;
        }
        if (acquired.reason === "full") {
          console.warn(`[relay] client-proxy: rejected — max total connections ${MAX_PROXY_CONNECTIONS}`);
          ws.close(1013, "relay proxy connections full");
        } else {
          console.warn(`[relay] client-proxy: rejected — max connections per target ${MAX_PROXY_CONNS_PER_TARGET}`);
          ws.close(1013, "too many connections to target");
        }
        return;
      }

      // Meta was set on upgrade (covers tunnel + libp2p); refresh if needed.
      proxyClientMeta.set(ws, {
        ...(productGate.product ? { product: productGate.product } : {}),
        kind: productGate.kind,
        targetPeerId,
      });
      console.log(
        `[relay] client-proxy: connecting to ${targetPeerId.slice(0, 12)}… (total=${proxySlots.totalConnections}` +
          `${productGate.product ? `, product=${productGate.product}` : ", product=unknown"})`,
      );
      let libp2pStream: any = null;
      // AbortController cancels the in-flight libp2p dial when the phone hangs up
      // or the wall-clock budget elapses — Promise.race alone left dialProtocol
      // running and holding relay resources after we already closed the WS.
      const dialAbort = new AbortController();
      // Slot must be released exactly once. The close listener used to be
      // registered *after* dialProtocol + handshake — if the phone hung up (or
      // we called ws.close) during that await, 'close' fired with no listener
      // and the per-target count leaked until the relay restarted. That is why
      // a single phone's retry storm could fill MAX_PROXY_CONNS_PER_TARGET=10.
      let slotReleased = false;
      const releaseProxySlot = (reason: string): void => {
        if (slotReleased) return;
        slotReleased = true;
        dialAbort.abort();
        proxySlots.release(ws);
        proxyClientMeta.delete(ws);
        if (libp2pStream) {
          try {
            libp2pStream.close();
          } catch {
            /* ignore */
          }
          libp2pStream = null;
        }
        console.log(
          `[relay] client-proxy: released ${targetPeerId.slice(0, 12)}… (${reason}) (total=${proxySlots.totalConnections})`,
        );
      };
      // Arm before any await; sync-release if `close` already fired (acquire race).
      armProxySlotRelease(ws, () => releaseProxySlot("ws-close"));
      if (slotReleased) return;
      ws.on("error", () => {
        try {
          ws.close();
        } catch {
          /* ignore */
        }
      });

      // C2: Cap early-buffer to prevent OOM when dialProtocol + handshake stalls
      // but the mobile keeps sending. Mirrors home-tunnel-proxy's MAX_EARLY_BUFFER_FRAMES.
      const MAX_EARLY_BUFFER_FRAMES = 100;
      const MAX_EARLY_BUFFER_BYTES = 2 * 1024 * 1024; // 2 MB total cap
      const earlyBuffer: Uint8Array[] = [];
      let earlyBufferBytes = 0;
      let streamReady = false;
      let streamIo: ReturnType<typeof byteStream> | null = null;

      // C3: Backpressure cap — if the mobile client is slow to read, ws.send
      // queues frames in memory. Close before this grows unbounded (slow-client OOM).
      const MAX_WS_BUFFERED_AMOUNT = 4 * 1024 * 1024; // 4 MB

      const rawToBytes = (raw: string | Buffer | ArrayBuffer | Buffer[]): Uint8Array => {
        if (typeof raw === "string") return new TextEncoder().encode(raw);
        if (raw instanceof Uint8Array) return raw;
        if (Array.isArray(raw)) return new Uint8Array(Buffer.concat(raw));
        return new Uint8Array(raw as ArrayBuffer);
      };

      // Register message handler IMMEDIATELY so no early RPC probes are dropped.
      ws.on("message", (raw: string | Buffer | ArrayBuffer | Buffer[]) => {
        try {
          const bytes = rawToBytes(raw);
          if (streamReady && streamIo) {
            void streamIo.write(bytes).catch(() => ws.close());
          } else {
            // C2: cap the early buffer — drop oldest if over frame/byte limits.
            earlyBuffer.push(bytes);
            earlyBufferBytes += bytes.byteLength;
            while (
              (earlyBuffer.length > MAX_EARLY_BUFFER_FRAMES ||
                earlyBufferBytes > MAX_EARLY_BUFFER_BYTES) &&
              earlyBuffer.length > 0
            ) {
              const dropped = earlyBuffer.shift()!;
              earlyBufferBytes -= dropped.byteLength;
            }
          }
        } catch {
          ws.close();
        }
      });

      try {
        console.log(`[relay] client-proxy: dialing ${targetPeerId.slice(0, 12)}… protocol=${CLIENT_PROXY_PROTOCOL}`);

        // Bound the libp2p dial: the connection-manager dialTimeout is 45s, which
        // would hold a capped proxy slot for almost a minute per abandoned phone
        // attempt. Keep this at/under the phone's per-candidate budget (~6s) plus
        // a little slack so a slow home still wins when the phone is waiting.
        const PROXY_DIAL_TIMEOUT_MS = 8_000;
        const dialTimer = setTimeout(() => dialAbort.abort(), PROXY_DIAL_TIMEOUT_MS);
        try {
          libp2pStream = await mesh.dialProtocol(targetPeerId, CLIENT_PROXY_PROTOCOL, {
            signal: dialAbort.signal,
            dialTimeoutMs: PROXY_DIAL_TIMEOUT_MS,
          });
        } finally {
          clearTimeout(dialTimer);
        }
        if (dialAbort.signal.aborted) {
          try {
            libp2pStream?.close?.();
          } catch {
            /* ignore */
          }
          libp2pStream = null;
          throw new Error(`client-proxy dial timed out after ${PROXY_DIAL_TIMEOUT_MS} ms`);
        }
        streamIo = byteStream(libp2pStream);

        // C1: Attach an error handler on the raw libp2p stream. Without it, a
        // connection reset after handshake emits 'error' with no listener →
        // uncaughtException on a long-running relay. Close both stream + WS.
        libp2pStream.on?.("error", (err: unknown) => {
          const msg = err instanceof Error ? err.message : String(err);
          console.warn(`[relay] client-proxy: libp2p stream error: ${msg}`);
          try { libp2pStream.close?.(); } catch { /* ignore */ }
          try { ws.close(); } catch { /* ignore */ }
        });

        console.log(`[relay] client-proxy: dialed ${targetPeerId.slice(0, 12)}…, sending handshake`);

        // Send the handshake as a newline-delimited frame. The home reads frames, and a bare
        // `JSON.stringify` is not one: it buffers it as incomplete and waits forever, so the phone
        // sees "Connecting" with no error. `writeProxyConnect` owns the framing (see that module).
        await writeProxyConnect(streamIo, token);

        // Read handshake response, bounded: a home that takes the stream and then says nothing must
        // fail the phone, not hold this proxy connection (and its capped slot) open.
        const responseResult = await readProxyResponse(streamIo);
        if (responseResult.kind === "closed") {
          console.warn(`[relay] client-proxy: home node closed stream before handshake response`);
          ws.close(1011, "home node closed stream");
          return;
        }
        if (responseResult.kind === "timeout") {
          console.warn(
            `[relay] client-proxy: home node did not answer the handshake within ${PROXY_HANDSHAKE_TIMEOUT_MS} ms`,
          );
          ws.close(1011, "home node did not answer the proxy handshake");
          return;
        }
        const response = JSON.parse(new TextDecoder().decode(responseResult.bytes.subarray()));
        if (response.type !== "proxy-accept") {
          console.warn(`[relay] client-proxy: home node rejected proxy: ${response.reason ?? "unknown"}`);
          ws.close(1011, response.reason ?? "home node rejected proxy");
          return;
        }
        console.log(`[relay] client-proxy: proxy-accept received from ${targetPeerId.slice(0, 12)}…`);

        // Mark stream as ready and flush buffered early messages.
        streamReady = true;
        if (earlyBuffer.length > 0) {
          console.log(`[relay] client-proxy: flushing ${earlyBuffer.length} buffered early message(s)`);
          for (const bytes of earlyBuffer) {
            await streamIo.write(bytes);
          }
          earlyBuffer.length = 0;
          earlyBufferBytes = 0;
        }

        // Send "connected" event immediately so the mobile knows the RPC channel is ready.
        ws.send(JSON.stringify({
          event: "connected",
          data: { relayProxied: true },
        }));
        console.log(`[relay] client-proxy: sent connected event to mobile client`);

        // Bridge: libp2p stream → WebSocket (send as text frames — mobile client expects text)
        void (async () => {
          const decoder = new TextDecoder();
          try {
            while (ws.readyState === WebSocket.OPEN) {
              const bytes = await streamIo!.read();
              if (!bytes) {
                console.log(`[relay] client-proxy: home node stream ended`);
                ws.close();
                break;
              }
              const text = decoder.decode(bytes.subarray());
              // C3: backpressure — if the mobile is slow to read, ws.bufferedAmount
              // grows unbounded (each pending frame holds the full string). Close
              // the connection before this becomes an OOM vector.
              if (ws.bufferedAmount > MAX_WS_BUFFERED_AMOUNT) {
                console.warn(
                  `[relay] client-proxy: closing slow client (bufferedAmount=${ws.bufferedAmount} > ${MAX_WS_BUFFERED_AMOUNT})`,
                );
                ws.close(1011, "slow client (backpressure)");
                break;
              }
              if (process.env.ENVOYMESH_RELAY_DEBUG_PROXY === "1") {
                console.log(
                  `[relay] client-proxy: forwarding from home node (${text.length} chars): ${text.slice(0, 100)}`,
                );
              }
              ws.send(text);
            }
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            console.error(`[relay] client-proxy: bridge read error: ${msg}`);
            try { ws.close(); } catch { /* ignore */ }
          }
        })();
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.error(`[relay] client-proxy: failed to connect to ${targetPeerId.slice(0, 12)}…: ${msg}`);
        if (ws.readyState === WebSocket.OPEN) {
          ws.close(1011, "unable to reach home node");
        } else {
          // Phone already gone — close may have been missed before the listener
          // existed on older builds; release explicitly.
          releaseProxySlot("dial-failed");
        }
      }
    }

    /**
     * Handle a direct client WebSocket connection (mobile standalone mode).
     *
     * The client sends EnvoyEnvelopes as JSON text frames. This handler routes
     * them by intent — rendezvous.register, rendezvous.query, and relay.checkin.
     * Responses are sent back as JSON on the same WebSocket.
     */
    function handleDirectClientConnection(ws: WebSocket): void {
      let peerId = "";
      directClients.set(ws, peerId);
      const maxDirectClientConnections = MAX_DIRECT_CLIENTS;
      console.log(`[relay] direct-client: connected (total=${directClients.size}/${maxDirectClientConnections})`);

      ws.on("message", (raw: string | Buffer | ArrayBuffer | Buffer[]) => {
        try {
          const text = typeof raw === "string" ? raw : Buffer.isBuffer(raw) ? raw.toString("utf-8") :
            Array.isArray(raw) ? Buffer.concat(raw).toString("utf-8") : new TextDecoder().decode(new Uint8Array(raw as ArrayBuffer));
          const envelope = JSON.parse(text) as Record<string, unknown>;

          // Size guard
          if (text.length > MAX_ENVELOPE_BYTES) {
            console.warn(`[relay] direct-client: payload too large ${text.length} > ${MAX_ENVELOPE_BYTES}`);
            return;
          }

          // Track peer ID from checkin or envelope
          const senderPeerId = (envelope.senderPeerId as string) ?? "";
          if (senderPeerId && peerId !== senderPeerId) {
            peerId = senderPeerId;
            directClients.set(ws, peerId);
          }

          const intent = envelope.intent as string;
          const payload = (envelope.payload as Record<string, unknown>) ?? {};

          // ---- relay.checkin — track connected peer + store in roster ----
          if (intent === "relay.checkin") {
            if (senderPeerId) {
              peerId = senderPeerId;
              directClients.set(ws, peerId);
            }
            // Route through the same live-reservation lookup as the libp2p
            // path (attachStandaloneRelayControl). Without this, direct-client
            // checkins have no reservationFreshUntil and are omitted from
            // lookup results — "found but can't dial" (review finding M1).
            try {
              const checkinPayload = parseRelayCheckinPayload(payload);
              const checkinPeerId = checkinPayload.peerId || senderPeerId;
              // O(1) store probe, same as the libp2p checkin path.
              const liveExpireAt = mesh.getLiveCircuitRelayReservationExpireAt(checkinPeerId);
              relayRoster.checkin(
                checkinPayload,
                senderPeerId,
                liveExpireAt !== undefined ? { reservationExpireAtMs: liveExpireAt } : undefined,
              );
              relayMetrics.recordCheckin();
              const topicCount = checkinPayload.advertisements.filter((a) => a.topicHash).length;
              if (process.env.ENVOYMESH_RELAY_VERBOSE === "1" || process.env.ENVOYMESH_RELAY_VERBOSE === "true") {
                console.log(
                  `[relay] direct-client checkin peer=${checkinPayload.peerId} topics=${topicCount} roster=${relayRoster.size()} hop=${liveExpireAt !== undefined ? "live" : "none"}`,
                );
              }
            } catch (err) {
              console.warn(`[relay] direct-client: failed to parse relay.checkin for roster:`, err);
            }
            return;
          }

          // ---- rendezvous.register — register capabilities ----
          if (intent === "rendezvous.register") {
            // Rate-limit on the WebSocket remote address, not the self-attested
            // senderPeerId from the envelope. An attacker rotating peerIds per
            // request bypasses a peerId-keyed limit; the socket address can't
            // be spoofed (review m4).
            const wsRemoteAddr = (ws as any)?.remoteAddress ?? (ws as any)?._socket?.remoteAddress ?? senderPeerId;
            if (!checkRegistrationRateLimit(`ws:${wsRemoteAddr}`)) {
              console.warn(`[relay] direct-client: rendezvous.register rate limited for ${wsRemoteAddr}`);
              return;
            }
            try {
              const regPayload = parseRendezvousRegisterPayload(payload);
              if (capabilityRegistry) {
                capabilityRegistry.register(regPayload);
              }
              console.log(`[relay] direct-client: rendezvous.register from ${senderPeerId}`);
            } catch (err) {
              console.error(`[relay] direct-client: failed to parse rendezvous.register:`, err);
            }
            return;
          }

          // ---- rendezvous.query — search capabilities ----
          if (intent === "rendezvous.query") {
            const handleQuery = async () => {
              try {
                const queryPayload = parseRendezvousQueryPayload(payload);
                const matches: Array<{ peerId: string; multiaddr: string; capabilities: Array<{ tag: string }> }> = [];

                // 1. Search local rendezvous registry
                if (capabilityRegistry) {
                  const localMatches = capabilityRegistry.query(queryPayload);
                  for (const m of localMatches) {
                    matches.push({
                      peerId: m.peerId,
                      multiaddr: m.multiaddr,
                      capabilities: m.capabilities as Array<{ tag: string }>,
                    });
                  }
                }

                // 2. Search DHT for the tag (public libp2p network discovery)
                const searchTag = ("tag" in queryPayload.match) ? queryPayload.match.tag : undefined;
                if (searchTag && args.enableDht) {
                  // Search for the exact tag topic and username variant
                  const topics = [searchTag, `username:${searchTag}`];
                  for (const topic of topics) {
                    try {
                      const dhtPeers = await mesh.findCapabilityTopicProviders(topic, {
                        limit: queryPayload.maxResults ?? 10,
                        queryTimeoutMs: 3000,
                      });
                      for (const p of dhtPeers) {
                        // Skip if already in results
                        if (matches.some((m) => m.peerId === p.peerId)) continue;
                        matches.push({
                          peerId: p.peerId,
                          multiaddr: p.multiaddrs[0] ?? `/p2p/${p.peerId}`,
                          capabilities: [{ tag: topic }],
                        });
                      }
                    } catch { /* DHT search timeout or unavailable — continue */ }
                  }
                }

                const responsePayload = createRendezvousResponsePayload({ matches });
                const correlationId = (envelope.correlationId as string) ?? "";
                const response = {
                  version: "0.1",
                  messageId: randomUUID(),
                  correlationId,
                  createdAt: new Date().toISOString(),
                  senderPeerId: mesh.peerId,
                  senderPublicKey: RENDEZVOUS_RESPONSE_PLACEHOLDER_PUBLIC_KEY,
                  senderRole: "agent",
                  recipientPeerId: senderPeerId,
                  recipientRole: "agent",
                  intent: "rendezvous.response",
                  signature: RENDEZVOUS_RESPONSE_PLACEHOLDER_SIGNATURE,
                  payload: responsePayload,
                };
                if (ws.readyState === WebSocket.OPEN) {
                  ws.send(JSON.stringify(response));
                }
                console.log(`[relay] direct-client: rendezvous.query from ${senderPeerId} → ${matches.length} matches (registry + DHT)`);
              } catch (err) {
                console.error(`[relay] direct-client: failed to handle rendezvous.query:`, err);
                try {
                  const responsePayload = createRendezvousResponsePayload({ matches: [] });
                  const response = {
                    version: "0.1",
                    messageId: randomUUID(),
                    correlationId: (envelope.correlationId as string) ?? "",
                    createdAt: new Date().toISOString(),
                    senderPeerId: mesh.peerId,
                    senderPublicKey: RENDEZVOUS_RESPONSE_PLACEHOLDER_PUBLIC_KEY,
                    senderRole: "agent",
                    recipientPeerId: senderPeerId,
                    recipientRole: "agent",
                    intent: "rendezvous.response",
                    signature: RENDEZVOUS_RESPONSE_PLACEHOLDER_SIGNATURE,
                    payload: responsePayload,
                  };
                  if (ws.readyState === WebSocket.OPEN) {
                    ws.send(JSON.stringify(response));
                  }
                } catch { /* ignore */ }
              }
            };
            handleQuery();
            return;
          }
        } catch (err) {
          console.warn(`[relay] direct-client: failed to parse message:`, err);
        }
      });

      ws.on("close", () => {
        directClients.delete(ws);
        console.log(`[relay] direct-client: disconnected ${peerId ? peerId.slice(0, 12) + "..." : ""} (total=${directClients.size})`);
      });

      ws.on("error", () => {
        directClients.delete(ws);
        ws.close();
      });
    }

    httpServer.on("error", (error) => {
      recordFatalError("httpServer", error);
      console.error("[relay] HTTP info server error:", error);
    });

    httpServer.listen(args.httpPort, "0.0.0.0", () => {
      console.log(`[relay] HTTP info + WebSocket proxy listening on port ${args.httpPort}`);
      stopRelayLivenessWatchdog = startRelayHttpLivenessWatchdog({
        port: args.httpPort!,
        heartbeatPath: join(args.profileDir, "liveness.heartbeat"),
      });
    });
  }

  statsInterval = setInterval(() => {
    const relays = mesh.getConnectedRelayPeerIds();
    if (relays.length > 0) {
      console.log(`[relay] Relay connections: ${relays.length} (${relays.join(", ")})`);
    }
    try {
      const conn = mesh.getConnectionStats();
      const dialPart = conn.dialQueueLength != null ? ` dialQueue=${conn.dialQueueLength}` : "";
      const mem = process.memoryUsage();
      const reservationPeerIds = mesh
        .inspectCircuitRelayReservations()
        .map((r) => r.peerId)
        .filter(Boolean);
      const reservationCount = mesh.getCircuitRelayReservationCount();
      console.log(
        `[relay-stats] circuitPeers=${conn.circuitPeerIds.length} totalPeers=${conn.totalPeerIds} ` +
          `totalConns=${conn.totalConnections} reservations=${reservationCount}` +
          `${dialPart} roster=${relayRoster.size()} lagMs=${lastEventLoopLagMs} ` +
          `rssMB=${Math.floor(mem.rss / 1024 / 1024)}`,
      );
      const maxReservations =
        circuitRelayServerConfig.maxReservations ??
        (args.relayPublicMode ? PUBLIC_RELAY_V2_DEFAULTS.maxReservations : 15);
      if (relayCapacitySnapshot.autoCapacityEnabled) {
        const capacityTick = tickRelayCapacityController(relayCapacityRuntimeState, {
          eventLoopLagMs: lastEventLoopLagMs,
          dialQueueLength: conn.dialQueueLength ?? null,
          totalPeerIds: conn.totalPeerIds,
          reservationCount,
          maxConnections: relayCapacitySnapshot.hardwareConnectionCeiling,
          connectionBudgetFloor: relayCapacitySnapshot.hardwareConnectionFloor,
          adaptiveConnectionBudget: relayCapacityRuntimeState.adaptiveConnectionBudget,
          maxReservations: relayCapacitySnapshot.hardwareReservationCeiling,
          reservationBudgetFloor: relayCapacitySnapshot.hardwareReservationFloor,
          adaptiveReservationBudget: relayCapacityRuntimeState.adaptiveReservationBudget,
          rssMb: Math.floor(mem.rss / 1024 / 1024),
          maxRssMb: relayCapacitySnapshot.maxRssMb,
        });
        const prevAdaptiveRes = relayCapacityRuntimeState.adaptiveReservationBudget;
        relayCapacityRuntimeState = capacityTick.state;
        relayCapacitySnapshot = {
          ...relayCapacitySnapshot,
          effectiveMaxPeers: capacityTick.state.effectiveMaxPeers,
          adaptiveConnectionBudget: capacityTick.state.adaptiveConnectionBudget,
          adaptiveReservationBudget: capacityTick.state.adaptiveReservationBudget,
        };
        if (capacityTick.state.adaptiveReservationBudget !== prevAdaptiveRes) {
          mesh.setCircuitRelayServerMaxReservations(
            capacityTick.state.adaptiveReservationBudget,
          );
        }
        if (capacityTick.logLine) {
          console.log(capacityTick.logLine);
        }
      }
      if (conn.dialQueueLength != null && conn.dialQueueLength > 50) {
        console.warn(
          `[relay-stats] WARNING: dialQueue=${conn.dialQueueLength} (>50) — event-loop wedge risk`,
        );
      }
      // Always drop Identify-classified `unknown` peers (kubo / go-ipfs / …).
      // Protect live reservation holders + shipped community sibling peer ids.
      // This runs under the peer-count cap — maxConnections alone was letting
      // hundreds of public-swarm dials sit forever.
      const protectPeerIds = [
        ...reservationPeerIds,
        ...DEFAULT_ENVOY_COMMUNITY_RELAY_PEER_IDS,
      ];
      void mesh
        .pruneNonFamilySwarmConnections({
          protectPeerIds,
          maxClosePerTick: 96,
        })
        .catch((err) => {
          console.warn(
            "[relay-stats] pruneNonFamilySwarmConnections failed:",
            err instanceof Error ? err.message : err,
          );
        });
      // Protect live reservation holders; drop remaining excess under pressure.
      const pruneTriggerPeers = relayCapacitySnapshot.autoCapacityEnabled
        ? relayCapacityPruneTriggerPeers(
            relayCapacityRuntimeState.effectiveMaxPeers,
            resolvedMaxConnections,
          )
        : Math.max(256, Math.floor(resolvedMaxConnections * 0.75));
      const pruneTargetPeers = relayCapacitySnapshot.autoCapacityEnabled
        ? relayCapacityPruneTargetPeers(relayCapacityRuntimeState.effectiveMaxPeers)
        : Math.max(128, Math.floor(resolvedMaxConnections * 0.6));
      if (
        (conn.dialQueueLength != null && conn.dialQueueLength > 20) ||
        conn.totalPeerIds > pruneTriggerPeers
      ) {
        void mesh
          .pruneExcessSwarmConnections({
            maxPeers: pruneTargetPeers,
            dialQueueThreshold: 20,
            protectPeerIds,
          })
          .catch((err) => {
            console.warn(
              "[relay-stats] pruneExcessSwarmConnections failed:",
              err instanceof Error ? err.message : err,
            );
          });
      }
    } catch (err) {
      console.warn(
        "[relay-stats] failed:",
        err instanceof Error ? err.message : err,
      );
    }
    if (capabilityRegistry) {
      const stats = capabilityRegistry.stats();
      console.log(
        `[relay] Registry stats: ${stats.totalEntries} entries, ${stats.tagIndexSize} tags, ${stats.typeIndexSize} types`,
      );
    }
    const rosterSize = relayRoster.size();
    if (rosterSize > 0) {
      console.log(`[relay] Roster stats: ${rosterSize} peers`);
    }
  }, 60_000);

  /**
   * Clients use sendExpectReply — one reply is required on the same stream.
   * Always handle rendezvous intents; when storage is off, ACK with empty matches only.
   */
  mesh.onMessage(async (message) => {
    try {
      const intent = message.envelope.intent;

      // Guard: payload size limit to prevent memory exhaustion
      try {
        const payloadBytes = JSON.stringify(message.envelope.payload).length;
        if (payloadBytes > MAX_ENVELOPE_BYTES) {
          console.warn(`[relay] payload too large ${payloadBytes} > ${MAX_ENVELOPE_BYTES} bytes, dropping`);
          return;
        }
      } catch {
        console.warn(`[relay] failed to measure payload size, dropping`);
        return;
      }

      // Handle rendezvous intents
      if (intent === "rendezvous.register" || intent === "rendezvous.query") {
        const ack = async (matches: Parameters<typeof createRendezvousResponsePayload>[0]["matches"]) => {
          try {
            if (!message.replyWithEnvelope) {
              console.warn(`[relay] rendezvous ${intent}: no replyWithEnvelope (unexpected)`);
              return;
            }
            const responsePayload = createRendezvousResponsePayload({ matches });
            await message.replyWithEnvelope({
              version: "0.1",
              messageId: randomUUID(),
              createdAt: new Date().toISOString(),
              senderPeerId: mesh.peerId,
              senderPublicKey: RENDEZVOUS_RESPONSE_PLACEHOLDER_PUBLIC_KEY,
              senderRole: "agent",
              recipientPeerId: message.envelope.senderPeerId,
              recipientRole: "agent",
              intent: "rendezvous.response",
              signature: RENDEZVOUS_RESPONSE_PLACEHOLDER_SIGNATURE,
              payload: responsePayload,
            } as EnvoyEnvelope);
          } catch (ackErr) {
            console.error("[relay] Failed to send rendezvous ACK:", ackErr);
          }
        };

      if (intent === "rendezvous.register") {
        try {
          const payload = parseRendezvousRegisterPayload(message.envelope.payload);

          // Rate limit check
          if (!checkRegistrationRateLimit(message.envelope.senderPeerId)) {
            console.warn(`[relay] rendezvous.register rate limited for ${message.envelope.senderPeerId}`);
            await ack([]);
            return;
          }

          if (capabilityRegistry) {
            capabilityRegistry.register(payload);
          }
          await ack([]);
        } catch (error) {
          console.error("[relay] Failed to handle rendezvous.register:", error);
          try {
            await ack([]);
          } catch (replyErr) {
            console.error("[relay] Failed to ACK rendezvous.register:", replyErr);
          }
        }
        return;
      }

      if (intent === "rendezvous.query") {
        try {
          const queryPayload = parseRendezvousQueryPayload(message.envelope.payload);
          const matches = capabilityRegistry ? capabilityRegistry.query(queryPayload) : [];
          await ack(matches);
        } catch (error) {
          console.error("[relay] Failed to handle rendezvous.query:", error);
          try {
            await ack([]);
          } catch (replyErr) {
            console.error("[relay] Failed to ACK rendezvous.query:", replyErr);
          }
        }
      }
      return;
    }

    // relay.checkin / relay.lookup / relay.hints.* are handled by
    // attachStandaloneRelayControl() above (Phase 46 consolidation).
    // Do NOT add inline handlers for these intents here — use the shared
    // standalone-relay-control.ts module so production and E2E tests
    // exercise the same code path.

    // Handle broadcast.request — fan out to all connected peers (except sender)
    if (intent === "broadcast.request") {
      try {
        // Deduplicate: skip if we've already processed this message ID
        if (isMessageSeen(message.envelope.messageId)) {
          return;
        }
        markMessageSeen(message.envelope.messageId);

        const payload = parseBroadcastRequestPayload(message.envelope.payload);
        // Fan out to all open libp2p connections (direct TCP clients + circuit).
        // Do NOT use getConnectedRelayPeerIds() — that returns only /p2p-circuit
        // remotes. Home/mobile clients dial the relay over direct TCP, so they
        // appear in connectedPeerIds but not circuitPeerIds.
        const connectedPeers = mesh.getConnectedPeerIds();
        // Envelope senderPeerId is envoy_* (device); connection peers are
        // libp2p 12D3Koo*. Exclude the inbound remote (the broadcaster's
        // connection), not envelope.senderPeerId.
        const targets = connectedPeers.filter((pid) => pid !== message.remotePeerId);

        // Guard: limit fan-out targets to prevent resource exhaustion
        if (targets.length > MAX_FANOUT_TARGETS) {
          console.warn(
            `[relay] broadcast.request queryId=${payload.queryId}: too many targets ${targets.length} > ${MAX_FANOUT_TARGETS}, truncating`,
          );
          targets.length = MAX_FANOUT_TARGETS;
        }

        if (targets.length === 0) {
          console.log(`[relay] broadcast.request queryId=${payload.queryId}: no peers to fan out to`);
          return;
        }

        // TTL gate only — do NOT mutate messageId/payload before forward.
        // Those fields are covered by the sender signature; rewriting them
        // makes verifyInboundEnvelope fail on every recipient.
        if (payload.ttl < 1) {
          console.log(`[relay] broadcast.request queryId=${payload.queryId}: TTL expired, not forwarding`);
          return;
        }

        // Fan out with bounded concurrency (original signed envelope)
        let delivered = 0;
        const CONCURRENCY_LIMIT = 50;
        for (let i = 0; i < targets.length; i += CONCURRENCY_LIMIT) {
          const batch = targets.slice(i, i + CONCURRENCY_LIMIT);
          await Promise.allSettled(
            batch.map(async (targetPeer) => {
              try {
                await mesh.send(targetPeer, message.envelope);
                delivered++;
              } catch (err) {
                console.warn(`[relay] broadcast.request fanout to ${targetPeer}: ${err}`);
              }
            }),
          );
        }
        console.log(
          `[relay] broadcast.request queryId=${payload.queryId} ttl=${payload.ttl}: delivered to ${delivered}/${targets.length} peers`,
        );
      } catch (error) {
        console.error("[relay] Failed to handle broadcast.request:", error);
      }
      return;
    }

    // Handle broadcast.cancel — log and silently ignore (relay doesn't track state)
    if (intent === "broadcast.cancel") {
      try {
        const payload = parseBroadcastCancelPayload(message.envelope.payload);
        console.log(`[relay] broadcast.cancel queryId=${payload.queryId} reason=${payload.reason}`);
      } catch (error) {
        console.error("[relay] Failed to handle broadcast.cancel:", error);
      }
      return;
    }

    // Handle task.cancel — fan out to forwardToPeerIds (if hops remain)
    // NOTE: We do NOT modify relayRemainingHops or forwardToPeerIds in the payload.
    // The signature covers the original payload, so we must not modify it.
    // Recipients verify using the ORIGINAL sender's signature (relay is just transport).
    if (intent === "task.cancel") {
      try {
        // Deduplicate: skip if we've already processed this message ID
        if (isMessageSeen(message.envelope.messageId)) {
          return;
        }
        markMessageSeen(message.envelope.messageId);

        const payload = parseTaskCancelPayload(message.envelope.payload);
        const hops = payload.relayRemainingHops ?? 0;
        const allForwards = payload.forwardToPeerIds ?? [];

        if (allForwards.length === 0 || hops <= 0) {
          return;
        }

        // Filter out sender from forward list (don't send cancel back to originator)
        const senderPeerId = message.envelope.senderPeerId;
        const forwards = allForwards.filter((pid) => pid !== senderPeerId);

        // Guard: limit forward targets to prevent resource exhaustion
        if (forwards.length > MAX_FORWARD_TARGETS) {
          console.warn(
            `[relay] task.cancel taskId=${payload.taskId}: too many forwards ${forwards.length} > ${MAX_FORWARD_TARGETS}, truncating`,
          );
          forwards.length = MAX_FORWARD_TARGETS;
        }

        if (forwards.length === 0) {
          return;
        }

        // Decrement hops for next relay, but keep original payload intact for signature
        const nextHops = hops - 1;

        // Fan out with bounded concurrency
        let delivered = 0;
        const CONCURRENCY_LIMIT = 50;
        for (let i = 0; i < forwards.length; i += CONCURRENCY_LIMIT) {
          const batch = forwards.slice(i, i + CONCURRENCY_LIMIT);
          await Promise.allSettled(
            batch.map(async (targetPeer) => {
              try {
                const forwardEnvelope: EnvoyEnvelope = {
                  ...message.envelope,
                  messageId: randomUUID(),
                  recipientPeerId: targetPeer,
                  // Keep original payload — signature must remain valid!
                } as EnvoyEnvelope;
                await mesh.send(targetPeer, forwardEnvelope);
                delivered++;
              } catch (err) {
                console.warn(`[relay] task.cancel fanout to ${targetPeer}: ${err}`);
              }
            }),
          );
        }
        console.log(
          `[relay] task.cancel taskId=${payload.taskId} hops=${hops}→${nextHops}: delivered to ${delivered}/${forwards.length} peers`,
        );
      } catch (error) {
        console.error("[relay] Failed to handle task.cancel:", error);
      }
      return;
    }
    } catch (error) {
      // Guard: catch-all for any unexpected errors in message handling
      console.error("[relay] Unexpected error in message handler:", error);
    }
  });

  startEventLoopLagMonitor();
  await runRelayHealthCycle("startup");
  startRelayHealthWatchdog();
} catch (error) {
  console.error(`[relay] Failed to start:`, error);
  process.exit(1);
}

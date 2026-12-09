import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { randomUUID } from "node:crypto";
import { loadBundledNodeConfig } from "./bundled-node-config-loader.js";
import {
  defaultBootstrapPresetsForDiscoveryProfile,
  ensureCommunityRelaySiblingPresets,
  normalizeBootstrapPresetsForContactsOnly,
  ensureDefaultAutonomousPoliciesForModel,
} from "@envoymesh/api";
import type {
  AiBotDefinition,
  AiSettings,
  AnonymousDiscoveryMode,
  AutonomousPolicy,
  ConnectivityTuning,
  ContactAiPreferences,
  DiscoveryProfile,
  ExternalPublishConfig,
  ModelProviderConfig,
  PiSettings,
  RelayConfig,
} from "@envoymesh/api";
import type { FriendMatchingPreferencesPayload } from "@envoymesh/protocol";

const NODE_CONFIG_FILE = "node-config.json";
const warnedInvalidConfigPaths = new Set<string>();

/**
 * Overlay store-review pairing fields from the bundled `node-config.json`
 * onto a loaded/saved config whenever the bundled file has review pairing
 * enabled — i.e. the Apple review package (`APPLE_REVIEW=1`).
 *
 * The bundled review config must stay authoritative for review fields so a
 * stale profile-dir `node-config.json` (created by an earlier normal build
 * on the same machine) or a config save that drops review fields can never
 * silently turn the Apple-review home back into an owner-pairing home. For
 * normal builds the bundled file has no review fields and this is a no-op.
 */
async function applyBundledReviewOverlay(
  config: PersistedNodeConfig,
  bundleDir?: string,
): Promise<PersistedNodeConfig> {
  const bundled = await loadBundledNodeConfig(bundleDir);
  if (!bundled?.reviewPairingEnabled) return config;
  return {
    ...config,
    reviewPairingEnabled: true,
    ...(bundled.reviewPairingToken !== undefined
      ? { reviewPairingToken: bundled.reviewPairingToken }
      : {}),
    ...(bundled.reviewPairingFamilyOnly !== undefined
      ? { reviewPairingFamilyOnly: bundled.reviewPairingFamilyOnly }
      : {}),
    ...(bundled.reviewPairingTtlDays !== undefined
      ? { reviewPairingTtlDays: bundled.reviewPairingTtlDays }
      : {}),
    ...(bundled.reviewPairingExpiresAt !== undefined
      ? { reviewPairingExpiresAt: bundled.reviewPairingExpiresAt }
      : {}),
  };
}

const VALID_DISCOVERY_PROFILES = new Set<DiscoveryProfile>([
  "lan-fast",
  "wan-default",
  "relay-only",
  "contacts-only",
]);

function isValidDiscoveryProfile(value: unknown): value is DiscoveryProfile {
  return typeof value === "string" && VALID_DISCOVERY_PROFILES.has(value as DiscoveryProfile);
}

export interface PersistedNodeConfig {
  version: "0.1";
  profileDir: string;
  /**
   * Owner-set capabilities for attached local products — see `NodeConfig.productGrants`.
   * Optional, so every existing `node-config.json` keeps parsing unchanged.
   */
  productGrants?: Record<string, string[]>;
  discoveryProfile: DiscoveryProfile;
  enableMdns?: boolean; // Optional, defaults to true if not set
  relayEnabled: boolean;
  relayServerEnabled: boolean;
  /**
   * Force a circuit-relay-v2 reservation on each configured relay at startup
   * so the local node stays inbound-reachable via /p2p-circuit/. Default true
   * when relayEnabled is true. Set false for ultra-low-memory nodes that
   * never expect to be dialed.
   */
  relayReservationEnabled?: boolean;
  advertiseAddrs: string[];
  bootstrapPeers: string[];
  bootstrapPresets: string[];
  /**
   * One-shot: legacy homes that only had `cn-relay` were backfilled with `us-relay`.
   * Once true, Settings can uncheck US without the load path re-adding it.
   */
  communityUsRelayBackfilled?: boolean;
  configuredRelays: RelayConfig[];
  /**
   * Phase 46E — HTTPS URL of a signed relay roster JSON (fleet of N).
   * Homes poll, verify, and select ≤ maxActiveTargets hops without a package upgrade.
   */
  relayRosterUrl?: string;
  /** PEM public keys that may sign the remote relay roster. */
  relayRosterTrustKeys?: string[];
  /** When false, roster poll is off even if trust keys exist. Default: on when keys+URL set. */
  relayRosterEnabled?: boolean;
  /** Poll interval ms (min 60s). Default ~20 min. */
  relayRosterPollMs?: number;
  modelProviders: ModelProviderConfig;
  /** Optional model name override for terminal assist (Phase 30I). */
  terminalAssistModelName?: string;
  terminalCommandAllowPatterns?: readonly string[];
  terminalCommandDenyPatterns?: readonly string[];
  terminalCommandDestructivePatterns?: readonly string[];
  terminalAgentModeDefault?: boolean;
  terminalAutoRunPolicy?: import("@envoymesh/api").TerminalAutoRunPolicy;
  terminalInlineSuggestEnabled?: boolean;
  /** Opt-in: intercept /envoy in Manual xterm input (Phase 31D). */
  terminalXtermSlashIntercept?: boolean;
  chatAssistEnabled: boolean;
  updatedAt: string;
  /** Anonymous discovery mode. Default: "off". */
  anonymousDiscoveryMode?: AnonymousDiscoveryMode;
  /** EMP intent allowlist for anonymous requests. Defaults to ["discovery.request"]. */
  anonymousIntentAllowlist?: readonly string[];
  /** Sensitivity ceiling for anonymous auto-answer. Default: "public". */
  anonymousSensitivityCeiling?: "public" | "friends";
  /** Trusted anchor public keys for verifying official credentials. Maps anchorId → PEM public key. */
  trustAnchorPublicKeys?: Record<string, string>;
  /** Master kill switch for all autonomous actions. Default: false (autonomous actions allowed). */
  autonomousKillSwitch?: boolean;
  /** Per-domain autonomous policies. Default: empty (all autonomous actions require approval). */
  autonomousPolicies?: AutonomousPolicy[];
  /** AI Assistant settings — identity, online/offline behavior, defaults. */
  aiSettings?: AiSettings;
  /** Per-contact AI preferences. */
  contactAiPreferences: ContactAiPreferences[];
  /**
   * When true, inbound `device.pair.request` with a valid `pairingToken` matching the latest
   * `getPairingPayload` token can be auto-accepted. Default: false (undefined).
   */
  companionPairingAutoAcceptWithToken?: boolean;
  /**
   * Public WebSocket URL of the relay node for mobile pairing (Phase 10A relay bridge).
   * When set, the pairing QR encodes this URL so mobile can connect via the relay from any network.
   */
  relayPublicWsUrl?: string;
  /**
   * Whether the agent bridge is enabled. When true, the bridge is activated on next
   * node start. Default: false.
   */
  bridgeEnabled?: boolean;
  /** HomeClaw Core base URL on the node's LAN (`homeclawCoreProxy`). */
  homeClawCoreBaseUrl?: string;
  /** Trust mode — agent-assisted intros (`social.intro.*`). Default false. */
  trustModeEnabled?: boolean;
  /** Owner-authored friend matching criteria for the agent (bounded length). */
  friendMatchingPreferencesText?: string;
  /** Owner-signed matching preferences (optional Phase F). */
  friendMatchingPreferencesSigned?: FriendMatchingPreferencesPayload;
  /** External distribution policy (IPFS export gate). */
  externalPublish?: ExternalPublishConfig;
  /**
   * Resource / connectivity duty-cycle mode.
   * Default: optimized. Takes effect after node restart for mesh options.
   */
  connectivityMode?: import("@envoymesh/api").ConnectivityMode;
  /**
   * True when the operator chose the mode in Settings (or CLI). When false/omitted,
   * CGNAT startup detection may auto-apply `quietWan` over the default `optimized`.
   */
  connectivityModeExplicit?: boolean;
  /**
   * Set when `quietWan` was persisted by CGNAT auto-apply (not a user choice).
   * Cleared when the operator picks a mode in Settings.
   */
  connectivityModeAutoAppliedReason?: "cgnat";
  /** libp2p connection cap (client nodes). Omitted uses network default (150). */
  maxConnections?: number;
  /** mDNS interval in ms. Default 10_000. */
  mdnsIntervalMs?: number;
  /** Background capability discovery cycle interval in ms. Default 90_000. */
  capabilityDiscoveryIntervalMs?: number;
  /** Skip periodic DHT capability find; Search triggers on-demand find. */
  lazyCapabilityDiscovery?: boolean;
  /** Stretch relay/capability/bootstrap timers when idle. */
  idleTimerStretch?: boolean;
  /** Per-domain Activity notify loudness (Phase 13E). */
  agentVisibility?: import("@envoymesh/api").AgentVisibilityConfig;
  /** Local chat system lines on A2A milestones. Default off. */
  a2aChatNotifications?: import("@envoymesh/api").A2aChatNotificationMode;
  agentInteractionMode?: import("@envoymesh/api").AgentInteractionMode;
  /** Phase 14A — Trust-mode friend autopilot (requires trustModeEnabled). */
  friendAutopilotEnabled?: boolean;
  friendAutopilotIntervalHours?: number;
  friendAutopilotLastRunAt?: string;
  /** Phase 14B — inbound peer knowledge.query syndication ceiling. */
  knowledgeSyndicationMaxSensitivity?: "public" | "friends" | "private";
  /** Phase 16B — social proxy posture. */
  socialProxyEnabled?: boolean;
  socialProxyMandateId?: string;
  socialProxyLastPassAt?: string;
  /** Phase 69B — hours between scheduled social-proxy passes (default 1; 0 = chat/manual only). */
  socialProxyIntervalHours?: 0 | 1 | 6 | 24 | 168;
  /** Phase 16C — document acquisition. */
  documentAcquisitionEnabled?: boolean;
  documentAcquisitionMandateId?: string;
  /**
   * Phase 69C — background bonded library shortlist (no auto-acquire).
   * When omitted, scheduled pass follows documentAcquisitionEnabled.
   */
  bondedResourceShortlistEnabled?: boolean;
  bondedResourceShortlistIntervalHours?: 0 | 6 | 24 | 168;
  bondedResourceShortlistLastPassAt?: string;
  /** Phase 16D — capability provider (agent intent routing jobs). */
  capabilityProviderEnabled?: boolean;
  capabilityProviderMandateId?: string;
  /**
   * Owner-attested Agent Network profile (advertised when capability provider on).
   */
  agentNetworkProfile?: import("@envoymesh/protocol").AgentNetworkProfile;
  /**
   * Which local AI engine executes accepted Team-job subtasks on this node.
   * Default `openclaw`. Independent of chat AI Engine toggles — see
   * docs/agent-network-engine.md.
   */
  agentNetworkWorkerEngine?: "openclaw" | "ext" | "envoy-harness";
  /** Phase 19 — bond autonomy posture (agent-driven bond acceptance). */
  bondAutonomyEnabled?: boolean;
  bondAutonomyMandateId?: string;
  bondAutonomyMaxAutoBondsPerDay?: number;
  bondAutonomyRequireReferralProof?: boolean;
  bondAutonomyMaxAutoBondTier?: "referred" | "direct";
  bondAutonomyMinTrustOverlapScore?: number;
  bondAutonomyNotifyOwnerOnAutoBond?: boolean;
  /** When set, only auto-accept when inbound proofOfContext matches. */
  bondAutonomySponsorProofToken?: string;
  /** Phase 23C — bond steward dormant threshold in days. */
  dormantBondThresholdDays?: number;
  /** Phase 23C — auto-nudge owner about dormant bonds. */
  autoNudgeDormantBonds?: boolean;
  /** Phase 25D — intent prediction enabled. */
  intentPredictionEnabled?: boolean;
  /** Phase 25D — max prefetch results for intent prediction. */
  prefetchMaxResults?: number;
  /** Phase 32 — whether the built-in OpenClaw agent (EnvoyAI) is enabled. */
  openclawEnabled?: boolean;
  /** Phase 54 — Envoy Local (post-install llama-server). */
  envoyLocal?: import("@envoymesh/api").EnvoyLocalConfig;
  /** Phase 57E — Envoy Local embedding sidecar (separate llama-server + embed GGUF). */
  envoyLocalEmbed?: import("@envoymesh/api").EnvoyLocalEmbedConfig;
  /** Phase 71 — Envoy Local Strata engine (strata-control CLI + model packs). */
  envoyLocalStrata?: import("@envoymesh/api").EnvoyLocalStrataConfig;
  /**
   * Phase 49 — whether the built-in Pi local coding agent is enabled.
   * Default: true on full builds (macOS/Linux); false on Windows slim
   * builds where the Pi sidecar is omitted (see tauri.conf.slim.json).
   * Pi is local-only — it has no access to mesh.* tools.
   */
  piEnabled?: boolean;
  /** Phase 49 — Pi agent settings (model override, permission policy, allowlist). */
  piSettings?: PiSettings;
  /** Dynamic AI character bots — user-created, synced to all clients. */
  aiBots?: AiBotDefinition[];
  /** Phase 33 — max age of a cached agent card before the auto-fetcher re-issues a request. Default 24h. */
  agentCardAutoFetchMaxAgeMs?: number;
  /**
   * Phase 35C — opt-in LAN auto-bond. When true, two home nodes on the same
   * network auto-bond as "direct" trust on first mDNS contact when either both
   * share the same `lanAutoBondFleetToken`, or both have no token (open LAN).
   * **Default: false.** Never enable by default — open mode bonds anyone on
   * the subnet who also opted in.
   */
  lanAutoBondEnabled?: boolean;
  /**
   * Phase 35C — optional shared fleet secret used to gate LAN auto-bond.
   * When set, peers must carry the same value. When empty/undefined and
   * `lanAutoBondEnabled` is true, open LAN mode applies (any opted-in peer
   * on the LAN can auto-bond).
   */
  lanAutoBondFleetToken?: string;
  /**
   * Phase 35C — last time the LAN auto-bond loop ran (ISO 8601). Used for
   * backoff and audit dedup; the field is informational and not part of any
   * user-facing UI.
   */
  lanAutoBondLastRunAt?: string;
  /**
   * When true (the default when LAN auto-bond is enabled), a node that
   * accepts a fleet-token auto-bond also auto-enables
   * `capabilityProviderEnabled` so it joins the Agent Network without a
   * manual toggle. Set to false to keep fleet-bonded contacts as pure
   * messaging peers that do not participate as chain workers.
   */
  lanAutoBondAutoJoinAgentNetwork?: boolean;
  /**
   * Phase 35D — opt-in pairing-kiosk HTTP server. Default: false (off).
   * When false, the home node does not start the kiosk endpoint regardless
   * of any other kiosk* setting.
   */
  pairingKioskEnabled?: boolean;
  /** Phase 35D — bearer token the kiosk's `POST /pair` checks. Required when enabled. */
  pairingKioskAdminToken?: string;
  /** Phase 35D — bind address. Default 127.0.0.1 (loopback). */
  pairingKioskBindAddress?: string;
  /** Phase 35D — bind port. Default 3737. */
  pairingKioskPort?: number;
  /**
   * Phase 35D — when true, the kiosk is allowed to bind to a non-loopback
   * address. The `kioskEnabled` flag must still be on. Default: false.
   */
  pairingKioskAllowLanBind?: boolean;
  /**
   * Phase 35D — optional ISO 8601 expiry for the kiosk. After this point the
   * endpoint starts returning HTTP 410 instead of serving the page.
   */
  pairingKioskExpiresAt?: string;
  /**
   * Store-review demo pairing (default OFF). When enabled, getPairingPayload
   * embeds a stable token accepted until reviewPairingExpiresAt / TTL days.
   * Prefer env ENVOY_REVIEW_PAIRING=* on a terminal demo node — never ship
   * enabled in end-user DMG/Tauri defaults.
   */
  reviewPairingEnabled?: boolean;
  /** Stable pairing token for review QR (required when enabled). */
  reviewPairingToken?: string;
  /**
   * Absolute ISO expiry for the review token.
   */
  reviewPairingExpiresAt?: string;
  /** TTL in days when expiresAt is unset (default 14, 30 in family-only mode). */
  reviewPairingTtlDays?: number;
  /**
   * Family-only review mode: every QR (including the EnvoyGo owner QR) binds
   * the scanner as a family member, never the home owner. Set by the Apple
   * review build (APPLE_REVIEW=1) so reviewers can never claim the home.
   */
  reviewPairingFamilyOnly?: boolean;
  /**
   * Phase 38 — WebRTC ICE servers (STUN/TURN) for voice/video calls.
   * When unset, the default set of public STUN servers is used.
   * Set to an empty array to use no ICE servers (Path 1 / LAN only).
   */
  iceServers?: { urls: string; username?: string; credential?: string }[];
  /** Phase 42 — enable LLM cost estimation in chainPlan. Default false (no LLM cost). */
  chainCostEstimationEnabled?: boolean;
  /** Zero-step first friend on first setup (distributor installer). */
  setupSponsorFriendEnabled?: boolean;
  setupSponsorFriendContactUri?: string;
  setupSponsorFriendOwnerId?: string;
  setupSponsorFriendPeerId?: string;
  setupSponsorFriendJoinToken?: string;
  setupSponsorFriendDisplayName?: string;
  setupSponsorFriendHelloMessage?: string;
  setupSponsorFriendProofOfContext?: string;
  setupSponsorFriendMaxAttempts?: number;
  setupSponsorFriendRetryDelayMs?: number;
  setupSponsorFriendCooldownMs?: number;
  setupSponsorFriendCompletedAt?: string;
  setupSponsorFriendLastError?: string;
  /** Classified failure kind for the last error — drives the UI hint.
   *  See `classifySponsorError` in `node-service-setup-sponsor-friend.ts`. */
  setupSponsorFriendLastErrorKind?:
    | "network-unreachable"
    | "proof-token-mismatch"
    | "profile-not-ready"
    | "mesh-not-ready"
    | "protocol-mismatch"
    | "sponsor-no-ack"
    | "other";
  setupSponsorFriendAttempts?: number;
  /** ISO timestamp until which auto-retry is paused. Set by the runtime
   *  when the loop exhausts `maxAttempts`. The tile shows a countdown
   *  and the auto-trigger gate is closed until this time. */
  setupSponsorFriendCooldownUntil?: string;
  /** Why a sponsor hello was skipped (not started, not auto-retrying).
   *  Mirrors `SetupSponsorFriendState.skipReason`. */
  setupSponsorFriendSkipReason?: string;
  /** ISO timestamp of the last attempt start (whether it succeeded or
   *  failed). Useful for the UI to show "last tried X minutes ago". */
  setupSponsorFriendLastAttemptAt?: string;

  /** Phase 48A — MCP Tool Consumer. Configures external MCP servers
   *  whose tools become callable via mesh.mcp.call_tool. */
  mcpConsumers?: Array<{
    name: string;
    transport: "stdio" | "http";
    command?: string;
    args?: string[];
    url?: string;
    bearerToken?: string;
    env?: Record<string, string>;
    requestTimeoutMs?: number;
    allowRemoteHttp?: boolean;
  }>;

  /** Phase 48C — A2A Agent Card Bridge. When enabled, publishes the
   *  node's Agent Card at /.well-known/agent-card.json in A2A v1.0
   *  format so external A2A clients can discover this agent.
   *  Phase 48D — also hosts the A2A JSON-RPC endpoint that lets
   *  external clients `message/send`, `tasks/get`, `tasks/cancel`. */
  a2aBridge?: {
    enabled: boolean;
    /** Public gateway URL where the A2A JSON-RPC endpoint is reachable
     *  (e.g. "https://relay.example.com:15432"). */
    gatewayUrl?: string;
    /** Bearer tokens → ownerId mappings. Each inbound A2A request
     *  must carry `Authorization: Bearer <token>` and the token is
     *  resolved to an EnvoyMesh ownerId. The owner's Bond tier +
     *  mandates + audit all use this ownerId. */
    bearerTokens?: Array<{
      token: string;
      ownerId: string;
      label?: string;
    }>;
    /** HTTP path that the JSON-RPC endpoint is mounted at on this
     *  node's local bridge HTTP server. Default `/a2a/jsonrpc`. */
    homeA2aPath?: string;
    /**
     * When true, `message/send` auto-completes with a local TextArtifact
     * if no task.result arrives within `waitForResultMs`. Default false.
     */
    autoCompleteLocal?: boolean;
    /** Milliseconds to poll for an external task.result. Default 0. */
    waitForResultMs?: number;
  };

  // ----- Phase 8 / v1.4 — Agent Routing UI affordances -----

  /**
   * Per-node opt-in flag for the signal-based
   * router (v1.1 + v1.2). When `"disabled"`, the
   * router never picks envoy-harness regardless
   * of mesh keywords, tool names, or hint
   * prefixes — the Tauri user prompt always goes
   * to OpenClaw. When `"enabled"`, the router
   * runs as designed.
   *
   * **Resolution order** (see
   * `readEffectiveSignalOptIn` in
   * `node-config-loader.ts`):
   * 1. This field when set.
   * 2. The env var `ENVOY_HARNESS_SIGNAL_OPT_IN`
   *    (v0 fallback for headless / dev / CI).
   * 3. The implicit default (`"enabled"`).
   *
   * **Default (when undefined):** use the env
   * var + implicit default. Existing nodes
   * without this field keep their current
   * behavior — backward compatible.
   *
   * **Why a per-node field:** the v0 env var
   * is process-wide and survives only as long
   * as the launch config. The Tauri UI writes
   * this field to give owners a durable
   * per-node switch.
   */
  signalOptIn?: "enabled" | "disabled";

  /**
   * Per-node default for the chain-verify mode
   * (Step 6). When set, overrides the per-runtime
   * `defaultVerifyModeForWorker(runtime)` default
   * in `chain-verify-loop.ts`. Applies to all
   * Team jobs on the node — unless the job
   * author set `ChainMandate.verifyMode`
   * explicitly (per-mandate wins over per-node).
   *
   * **Resolution order** (see
   * `readEffectiveVerifyModeDefault` in
   * `node-config-loader.ts`):
   * 1. This field when set.
   * 2. The per-runtime default
   *    (`defaultVerifyModeForWorker(runtime)`).
   *
   * **Default (when undefined):** use the
   * per-runtime default. Existing nodes without
   * this field keep their current behavior.
   *
   * **Why a per-node field:** the per-runtime
   * default is a v0 design decision, not an
   * operator preference. The Tauri UI writes
   * this field to let owners apply a node-wide
   * posture (e.g. "always strict" on a
   * high-stakes setup).
   */
  verifyModeDefault?:
    | "rule-only"
    | "cross-runtime"
    | "cross-runtime-strict";
  /**
   * v1.16 — per-node verifier model override for cross-model-on-same-
   * runtime verification. When set, the chain-verify loop's cross branch
   * re-runs the subtask on the second adapter with this
   * `ExecuteInput.verifierModel` (e.g. `"anthropic:claude-instant"`).
   * Optional — absent = the v1.8 cross-runtime behavior.
   */
  verifierProviderHint?: string;
  /** R2 — static standalone peer endpoints for the envoy-harness execution
   *  pool. Each entry: `{ id, endpoint: "host:port", model?, capabilities? }`.
   *  When set, the node's envoy-harness worker routes sub-agents to the
   *  peer cluster (Pattern A). Optional — absent = local sub-agents only. */
  envoyHarnessPeers?: ReadonlyArray<{
    id: string;
    endpoint: string;
    model?: string;
    capabilities?: string[];
  }>;
  /** U4+ — persisted project folder for the envoy-harness runtime
   *  (overrides `ENVOY_HARNESS_CWD`; default `process.cwd()`). */
  envoyHarnessCwd?: string;
  /**
   * Per-project harness session ids (normalized absolute cwd → session UUID).
   * Each project folder gets one persisted JSONL transcript; switching
   * project in the Envoy chat panel loads the matching session.
   */
  envoyHarnessSessionByCwd?: Record<string, string>;
  /** Envoy sidebar chat threads (one per project folder, like Terminal sessions). */
  envoyHarnessChats?: import("@envoymesh/api").EhChatTask[];
  /** Active chat id for legacy bare thread key and default open. */
  activeEnvoyHarnessChatId?: string;
  /**
   * Permission policy for Envoy Harness chat + terminal tool calls:
   * - `always-confirm` — ask for every tool (default)
   * - `safe-only` — auto-allow read-only tools + safe bash, ask for the rest
   * - `off` / `never` — never ask (auto-allow everything)
   */
  envoyHarnessAutoRunPolicy?: "always-confirm" | "safe-only" | "off" | "never";
  /**
   * Optional System One decision gate (Laya / Jev). Default off.
   * Secrets stay in env / secret store — not here.
   */
  envoyHarnessDecision?: {
    mode?: "off" | "shadow" | "enforce";
    backend?: "null" | "laya-http" | "jev" | "onnx";
    endpoint?: string;
  };
}

export interface NodeConfigStore {
  load(): Promise<PersistedNodeConfig | undefined>;
  save(config: PersistedNodeConfig): Promise<void>;
  exists(): Promise<boolean>;
  /**
   * Phase 8 / v1.4 — sync accessor for the
   * in-memory snapshot of the last
   * successfully loaded or saved config. Used
   * by the signal router + chain-verify loop
   * to resolve the effective `signalOptIn` +
   * `verifyModeDefault` at request time without
   * the cost of a disk read.
   *
   * **Returns `undefined` when:**
   * - The store hasn't been `load()`ed or
   *   `save()`d yet (cold start, before the
   *   first `getNodeConfig` call).
   * - The store is the stub
   *   (`createStubNodeConfigStore` — used in
   *   tests / contexts without a profile dir).
   *
   * **Why sync:** the consumers (the routing
   * context builder + the chain-verify loop's
   * `shouldEscalateToCrossAgent` / `combineToVerdict`
   * call sites) are sync code paths. Reading
   * the disk async would cascade the change
   * through every caller. The in-memory cache
   * is updated by every `load()` and `save()`
   * call (see `cachedConfig` below), so the
   * peek is always up-to-date after the first
   * I/O. On cold start, the consumers fall
   * back to the env var + per-runtime default
   * — the v0 behavior, preserved.
   */
  peek(): PersistedNodeConfig | undefined;
}

export function createDefaultPersistedNodeConfig(profileDir: string): PersistedNodeConfig {
  return {
    version: "0.1",
    profileDir,
    discoveryProfile: "lan-fast",
    enableMdns: true,
    relayEnabled: true,
    relayServerEnabled: false,
    relayReservationEnabled: true,
    advertiseAddrs: [],
    bootstrapPeers: [],
    bootstrapPresets: [],
    configuredRelays: [],
    modelProviders: { mode: "disabled" },
    chatAssistEnabled: false,
    contactAiPreferences: [],
    connectivityMode: "optimized",
    updatedAt: new Date().toISOString(),
  };
}

export function createNodeConfigStore(profileDir: string): NodeConfigStore {
  const path = join(profileDir, NODE_CONFIG_FILE);

  // Serialize config writes so two concurrent save() calls (or a save()
  // and a load()'s normalization write) don't interleave. On Windows,
  // writeNodeConfigFile does unlink(path) → rename(tmp, path) because
  // rename cannot overwrite an existing file. That creates a window where
  // the file is temporarily absent — a concurrent load() would hit ENOENT
  // and return undefined, causing updateNodeConfigViaRuntime to fall back
  // to createDefaultPersistedNodeConfig() and clobber user-saved fields
  // (worker profile, capabilityProviderEnabled, bond autonomy, …). The
  // write chain serializes the unlink+rename critical sections so only one
  // write is in flight at a time.
  let writeChain: Promise<void> = Promise.resolve();
  // In-memory snapshot of the last successfully loaded/saved config. When
  // load() hits ENOENT during the Windows rename window (or any transient
  // absence), we return this snapshot instead of undefined so concurrent
  // updaters don't reset to defaults. This is strictly better than returning
  // undefined: the caller sees a slightly stale config instead of losing
  // every field the user had saved.
  let cachedConfig: PersistedNodeConfig | undefined;

  /** Run a disk write on the serialized write chain. Errors are caught on
   *  the chain (so a failed write doesn't poison all future writes) but
   *  re-thrown to the caller so they can audit/react. */
  function serializedWrite(payload: PersistedNodeConfig): Promise<void> {
    const next = writeChain.then(() => writeNodeConfigFile(path, payload));
    // Swallow errors on the stored chain so subsequent writes still run.
    writeChain = next.catch(() => undefined);
    return next;
  }

  return {
    async load() {
      const overlayReview = (cfg: PersistedNodeConfig) =>
        applyBundledReviewOverlay(cfg, process.env.ENVOYMESH_NODE_BUNDLE_DIR);
      try {
        const raw = await readFile(path, "utf8");
        const parsed = JSON.parse(stripJsonComments(raw)) as unknown;
        if (isValidNodeConfig(parsed)) {
          let normalized = withDefaultAutonomousPolicies(parsed);
          let shouldPersist =
            autonomousPoliciesChanged(parsed, normalized) ||
            piSettingsChanged(parsed, normalized) ||
            !normalized.communityUsRelayBackfilled;
          if (!normalized.communityUsRelayBackfilled) {
            normalized = {
              ...normalized,
              bootstrapPresets: ensureCommunityRelaySiblingPresets(normalized.bootstrapPresets),
              communityUsRelayBackfilled: true,
            };
          }
          if (shouldPersist) {
            await serializedWrite(normalized);
          }
          const overlaid = await overlayReview(normalized);
          cachedConfig = overlaid;
          return overlaid;
        }
        const reason = describeNodeConfigValidationFailure(parsed);
        const migrated = tryMigrateNodeConfig(parsed, profileDir);
        if (migrated) {
          console.warn(`[node-config] ${path} invalid (${reason}); migrated and repaired`);
          await serializedWrite(migrated);
          const overlaid = await overlayReview(migrated);
          cachedConfig = overlaid;
          return overlaid;
        }
        const salvaged = tryMigrateNodeConfig(
          { ...createDefaultPersistedNodeConfig(profileDir), ...(parsed as Record<string, unknown>) },
          profileDir,
        );
        if (salvaged) {
          console.warn(`[node-config] ${path} invalid (${reason}); repaired with defaults`);
          await serializedWrite(salvaged);
          const overlaid = await overlayReview(salvaged);
          cachedConfig = overlaid;
          return overlaid;
        }
        if (!warnedInvalidConfigPaths.has(path)) {
          console.warn(`[node-config] ${path} has invalid shape (${reason}), treating as uninitialized`);
          warnedInvalidConfigPaths.add(path);
        }
        return undefined;
      } catch (error) {
        if (isMissingFileError(error)) {
          // No profile-dir copy yet — try the bundled default from the
          // desktop app's resource dir. This is the path that turns a fresh
          // install into a working mesh on first launch (CN relay preset,
          // standard bootstrap presets, wan-default profile) instead of
          // leaving the user staring at "libp2p mesh offline until first-run
          // setup writes node-config.json" until they manually opt in via
          // Settings. The profile-dir copy is the source of truth once
          // written; we DON'T auto-write the bundled config to disk —
          // saving happens only on user-initiated save() (Settings → Network).
          // This keeps the bundled config a pure default the user can compare
          // against via git, rather than a copy that drifts.
          const bundled = await loadBundledNodeConfig(process.env.ENVOYMESH_NODE_BUNDLE_DIR);
          if (bundled) {
            // Override profileDir with the actual runtime profile dir —
            // the bundled file is canonical for the other fields, but the
            // user's actual profile dir is canonical for where state lives.
            const result = { ...bundled, profileDir, updatedAt: new Date().toISOString() };
            cachedConfig = result;
            return result;
          }
          // The file may be temporarily absent during a concurrent save's
          // Windows unlink+rename window. Return the cached snapshot so the
          // caller doesn't fall back to createDefaultPersistedNodeConfig
          // and clobber user-saved fields (worker profile, capability flag,
          // bond autonomy, etc.). Without this, restarting the node while
          // a background save is in flight would reset the worker profile
          // to "disabled and empty" — the exact symptom reported on Windows.
          if (cachedConfig) {
            const overlaid = await overlayReview(cachedConfig);
            cachedConfig = overlaid;
            return overlaid;
          }
          return undefined;
        }
        console.warn(`[node-config] failed to read ${path}: ${error}`);
        return undefined;
      }
    },

    async save(config) {
      const payload: PersistedNodeConfig = {
        ...(await applyBundledReviewOverlay(
          config,
          process.env.ENVOYMESH_NODE_BUNDLE_DIR,
        )),
        profileDir,
        updatedAt: new Date().toISOString(),
      };
      // Update the cache BEFORE the serialized write lands so a concurrent
      // load() hitting the ENOENT window sees the new values rather than the
      // previous snapshot. If the write fails the cache is stale, but that's
      // strictly better than undefined → default-reset.
      cachedConfig = payload;
      await serializedWrite(payload);
    },

    async exists() {
      try {
        await readFile(path, "utf8");
        return true;
      } catch {
        return false;
      }
    },

    /**
     * Sync accessor for the in-memory snapshot.
     * Returns the last successfully loaded or
     * saved config (`cachedConfig` above). The
     * snapshot is always up-to-date after the
     * first `load()` or `save()` call, so the
     * caller doesn't need to await a disk read.
     * Cold start (no I/O yet) returns `undefined`.
     */
    peek(): PersistedNodeConfig | undefined {
      return cachedConfig;
    },
  };
}

function tryMigrateNodeConfig(value: unknown, profileDir: string): PersistedNodeConfig | undefined {
  if (value === null || typeof value !== "object") {
    return undefined;
  }
  const file = value as Record<string, unknown>;
  const defaults = createDefaultPersistedNodeConfig(profileDir);
  const merged: PersistedNodeConfig = {
    ...defaults,
    ...(file as Partial<PersistedNodeConfig>),
    version: "0.1",
    profileDir,
    discoveryProfile: isValidDiscoveryProfile(file.discoveryProfile)
        ? file.discoveryProfile
        : defaults.discoveryProfile,
    relayEnabled: typeof file.relayEnabled === "boolean" ? file.relayEnabled : defaults.relayEnabled,
    relayServerEnabled:
      typeof file.relayServerEnabled === "boolean" ? file.relayServerEnabled : defaults.relayServerEnabled,
    relayReservationEnabled:
      typeof file.relayReservationEnabled === "boolean"
        ? file.relayReservationEnabled
        : defaults.relayReservationEnabled,
    advertiseAddrs: Array.isArray(file.advertiseAddrs)
      ? file.advertiseAddrs.filter((a): a is string => typeof a === "string")
      : defaults.advertiseAddrs,
    bootstrapPeers: Array.isArray(file.bootstrapPeers)
      ? file.bootstrapPeers.filter((a): a is string => typeof a === "string")
      : defaults.bootstrapPeers,
    bootstrapPresets: Array.isArray(file.bootstrapPresets)
      ? file.bootstrapPresets.filter((a): a is string => typeof a === "string")
      : [...defaultBootstrapPresetsForDiscoveryProfile(
          isValidDiscoveryProfile(file.discoveryProfile) ? file.discoveryProfile : defaults.discoveryProfile,
        )],
    configuredRelays: Array.isArray(file.configuredRelays)
      ? (file.configuredRelays as RelayConfig[])
      : defaults.configuredRelays,
    modelProviders: isValidModelProviders(file.modelProviders)
      ? (file.modelProviders as ModelProviderConfig)
      : defaults.modelProviders,
    chatAssistEnabled:
      typeof file.chatAssistEnabled === "boolean" ? file.chatAssistEnabled : defaults.chatAssistEnabled,
    contactAiPreferences: Array.isArray(file.contactAiPreferences)
      ? (file.contactAiPreferences as ContactAiPreferences[])
      : defaults.contactAiPreferences,
    updatedAt: typeof file.updatedAt === "string" ? file.updatedAt : defaults.updatedAt,
  };
  if (merged.discoveryProfile === "contacts-only" || merged.discoveryProfile === "relay-only") {
    merged.bootstrapPresets = normalizeBootstrapPresetsForContactsOnly(merged.bootstrapPresets);
    merged.communityUsRelayBackfilled = true;
  } else if (!merged.communityUsRelayBackfilled) {
    merged.bootstrapPresets = ensureCommunityRelaySiblingPresets(merged.bootstrapPresets);
    merged.communityUsRelayBackfilled = true;
  }
  merged.autonomousPolicies = ensureDefaultAutonomousPoliciesForModel(
    merged.autonomousPolicies,
    merged.modelProviders.mode,
  );
  if (!isValidNodeConfig(merged)) {
    return undefined;
  }
  return merged;
}

function withDefaultAutonomousPolicies(config: PersistedNodeConfig): PersistedNodeConfig {
  const autonomousPolicies = ensureDefaultAutonomousPoliciesForModel(
    config.autonomousPolicies,
    config.modelProviders.mode,
  );
  let next: PersistedNodeConfig = config;
  if (autonomousPoliciesChanged(config, { ...config, autonomousPolicies })) {
    next = { ...config, autonomousPolicies };
  }
  // Drop legacy piSettings.codingBackend if present (field removed from API).
  const pi = next.piSettings as (PiSettings & { codingBackend?: unknown }) | undefined;
  if (pi && "codingBackend" in pi) {
    const { codingBackend: _removed, ...rest } = pi;
    next = { ...next, piSettings: rest };
  }
  return next;
}

function autonomousPoliciesChanged(
  before: PersistedNodeConfig,
  after: PersistedNodeConfig,
): boolean {
  return JSON.stringify(before.autonomousPolicies ?? []) !== JSON.stringify(after.autonomousPolicies ?? []);
}

function piSettingsChanged(
  before: PersistedNodeConfig,
  after: PersistedNodeConfig,
): boolean {
  return JSON.stringify(before.piSettings ?? null) !== JSON.stringify(after.piSettings ?? null);
}

export function describeNodeConfigValidationFailure(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return "not an object";
  }
  const file = value as Record<string, unknown>;
  if (file.version !== "0.1") {
    return `version=${String(file.version)} (expected "0.1")`;
  }
  if (typeof file.profileDir !== "string") {
    return "missing profileDir string";
  }
  if (!isValidDiscoveryProfile(file.discoveryProfile)) {
    return `discoveryProfile=${String(file.discoveryProfile)}`;
  }
  if (typeof file.relayEnabled !== "boolean") {
    return "missing relayEnabled boolean";
  }
  if (typeof file.relayServerEnabled !== "boolean") {
    return "missing relayServerEnabled boolean";
  }
  if (!Array.isArray(file.advertiseAddrs)) {
    return "missing advertiseAddrs array";
  }
  if (!Array.isArray(file.bootstrapPeers)) {
    return "missing bootstrapPeers array";
  }
  if (!Array.isArray(file.bootstrapPresets)) {
    return "missing bootstrapPresets array";
  }
  if (!Array.isArray(file.configuredRelays)) {
    return "missing configuredRelays array";
  }
  if (!isValidModelProviders(file.modelProviders)) {
    return `invalid modelProviders.mode=${String((file.modelProviders as Record<string, unknown> | undefined)?.mode)}`;
  }
  if (typeof file.chatAssistEnabled !== "boolean") {
    return "missing chatAssistEnabled boolean";
  }
  return "unknown validation failure";
}

export function isValidNodeConfig(value: unknown): value is PersistedNodeConfig {
  if (value === null || typeof value !== "object") {
    return false;
  }
  const file = value as Record<string, unknown>;
  if (file.version !== "0.1") {
    return false;
  }
  if (typeof file.profileDir !== "string") {
    return false;
  }
  if (!isValidDiscoveryProfile(file.discoveryProfile)) {
    return false;
  }
  if (typeof file.relayEnabled !== "boolean") {
    return false;
  }
  if (typeof file.relayServerEnabled !== "boolean") {
    return false;
  }
  if (!Array.isArray(file.advertiseAddrs)) {
    return false;
  }
  if (!Array.isArray(file.bootstrapPeers)) {
    return false;
  }
  if (!Array.isArray(file.bootstrapPresets)) {
    return false;
  }
  if (!Array.isArray(file.configuredRelays)) {
    return false;
  }
  if (!isValidModelProviders(file.modelProviders)) {
    return false;
  }
  if (typeof file.chatAssistEnabled !== "boolean") {
    return false;
  }
  return true;
}

function isValidModelProviders(value: unknown): value is ModelProviderConfig {
  if (value === null || typeof value !== "object") {
    return false;
  }
  const cfg = value as Record<string, unknown>;
  const validModes = ["mock", "ollama", "litellm", "openai-compatible", "anthropic-compatible", "disabled"];
  if (typeof cfg.mode !== "string" || !validModes.includes(cfg.mode)) {
    return false;
  }
  return true;
}

function isMissingFileError(error: unknown): boolean {
  if (error instanceof Error) {
    const code = (error as NodeJS.ErrnoException).code;
    return code === "ENOENT" || code === "ENOTFOUND";
  }
  return false;
}

/** Strip line and block comments so node-config.json can include JSONC-style guidance. */
export function stripJsonComments(text: string): string {
  let out = "";
  let i = 0;
  while (i < text.length) {
    const ch = text[i]!;
    if (ch === '"') {
      out += ch;
      i += 1;
      while (i < text.length) {
        const current = text[i]!;
        out += current;
        if (current === "\\") {
          i += 1;
          if (i < text.length) {
            out += text[i]!;
            i += 1;
          }
          continue;
        }
        if (current === '"') {
          i += 1;
          break;
        }
        i += 1;
      }
      continue;
    }
    if (ch === "/" && text[i + 1] === "/") {
      i += 2;
      while (i < text.length && text[i] !== "\n") {
        i += 1;
      }
      continue;
    }
    if (ch === "/" && text[i + 1] === "*") {
      i += 2;
      while (i < text.length - 1 && !(text[i] === "*" && text[i + 1] === "/")) {
        i += 1;
      }
      i += 2;
      continue;
    }
    out += ch;
    i += 1;
  }
  return out;
}

async function writeNodeConfigFile(path: string, config: PersistedNodeConfig): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const payload = JSON.stringify(config, null, 2) + "\n";
  const tmp = join(dirname(path), `.node-config.${randomUUID()}.tmp`);
  try {
    await writeFile(tmp, payload, { mode: 0o600 });
    if (process.platform === "win32") {
      try {
        await unlink(path);
      } catch (error) {
        if (!isMissingFileError(error)) {
          throw error;
        }
      }
    }
    await rename(tmp, path);
  } catch (error) {
    try {
      await unlink(tmp);
    } catch {
      // best effort
    }
    throw error;
  }
}

/**
 * Creates a stub config store for testing when no profile directory is available
 */
export function createStubNodeConfigStore(): NodeConfigStore {
  return {
    async load() {
      return undefined;
    },
    async save() {
      // no-op
    },
    async exists() {
      return false;
    },
    peek() {
      // Stub has no in-memory snapshot. The
      // consumers fall back to the env var +
      // per-runtime default — the v0 behavior.
      return undefined;
    },
  };
}

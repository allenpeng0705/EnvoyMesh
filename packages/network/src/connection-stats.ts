import { relayPeerIdFromCircuitAddr } from "./relay-circuit-hints.js";

/**
 * Default libp2p connection cap for client (home) nodes.
 *
 * Lowered from 150 to 48 (2026-07-31): the public DHT swarm fills 150
 * connections with anonymous peers, overloading the dial queue (250+) and
 * intermittently starving the circuit relay CONNECT handler. This causes
 * bond.request timeouts on WAN even though the relay reservation is "live."
 *
 * 48 is enough for:
 *   - DHT routing (bootstrap peers + k-bucket peers)
 *   - Discovery (capability topic providers)
 *   - Bonded contacts (direct + referred)
 *   - Circuit relay hops
 *   - mDNS LAN peers
 *
 * When the cap is hit, libp2p's connection manager evicts the lowest-priority
 * connections — anonymous DHT peers go first, tagged contacts/relays stay.
 */
export const DEFAULT_CLIENT_MAX_CONNECTIONS = 48;

/**
 * Default libp2p connection cap for standalone / embedded relay-server nodes.
 * Previously left uncapped (`undefined`), which lets multi-day DHT + hop
 * churn exhaust FDs and RSS on 24/7 community relays. 2048 covers public-mode
 * 1024 reservations + hoppers + DHT/bootstrap headroom; operators can raise
 * via EnvoyMeshOptions.maxConnections / ENVOYMESH_RELAY_MAX_CONNECTIONS.
 */
export const DEFAULT_RELAY_SERVER_MAX_CONNECTIONS = 2048;

/**
 * Defaults for {@link EnvoyMesh.pruneExcessSwarmConnections}.
 * Keep node-stats prune *triggers* in sync with these thresholds.
 */
export const PRUNE_EXCESS_SWARM_MAX_PEERS = 32;
export const PRUNE_EXCESS_SWARM_DIAL_QUEUE_THRESHOLD = 20;

/**
 * Derive the prune threshold from a connectivity mode's maxConnections so
 * low-cap presets (quietWan=24) don't prune legitimate LAN/discovered peers
 * too aggressively, and high-cap presets don't let the pool balloon. The
 * threshold tracks `maxConnections - headroom` (8-slot headroom). Falls back
 * to the fixed {@link PRUNE_EXCESS_SWARM_MAX_PEERS} when maxConnections is
 * unknown. See docs/connectivity-internals-and-design.md Solution C1.
 */
export function pruneThresholdForMaxConnections(maxConnections: number | undefined): number {
  if (typeof maxConnections !== "number" || maxConnections <= 0) {
    return PRUNE_EXCESS_SWARM_MAX_PEERS;
  }
  return Math.max(8, maxConnections - 8);
}

/** Default mDNS browse interval — lower values increase LAN multicast CPU use. */
export const DEFAULT_MDNS_INTERVAL_MS = 10_000;

export interface MeshConnectionStats {
  totalPeerIds: number;
  totalConnections: number;
  circuitPeerIds: string[];
  circuitConnections: number;
  /**
   * Relay hop ids extracted from circuit remote addrs
   * (`/p2p/<relay>/p2p-circuit/p2p/<target>`) — the relays actually
   * carrying our relayed traffic. Distinct from {@link circuitPeerIds},
   * which lists the remote PEERS (contacts) reached via a circuit.
   */
  circuitRelayHopIds: string[];
  /** Open libp2p remote peer ids (direct + relay). */
  connectedPeerIds: string[];
  /** Pending outbound dials in libp2p queue (if available). */
  dialQueueLength?: number;
}

type Libp2pConnectionLike = {
  remoteAddr?: { toString?: () => string };
  remotePeer?: { toString?: () => string };
  status?: string;
};

function isOpenConnection(conn: Libp2pConnectionLike | undefined): boolean {
  return conn?.status === "open" || conn?.status === undefined;
}

function remoteAddrIncludesCircuit(conn: Libp2pConnectionLike | undefined): boolean {
  return (conn?.remoteAddr?.toString?.() ?? "").includes("/p2p-circuit");
}

function aggregatePeerConnectionStats(
  peerConns: Iterable<[string, Libp2pConnectionLike[]]>,
): MeshConnectionStats {
  const circuitPeerIds: string[] = [];
  const circuitRelayHopIds: string[] = [];
  const connectedPeerIds: string[] = [];
  let totalConnections = 0;
  let circuitConnections = 0;
  let totalPeerIds = 0;

  for (const [peerIdStr, conns] of peerConns) {
    if (!Array.isArray(conns) || conns.length === 0) {
      continue;
    }

    const openConns = conns.filter((conn) => isOpenConnection(conn));
    if (openConns.length === 0) {
      continue;
    }

    totalPeerIds += 1;
    totalConnections += openConns.length;
    connectedPeerIds.push(String(peerIdStr));

    const circuitConns = openConns.filter((conn) => remoteAddrIncludesCircuit(conn));
    if (circuitConns.length > 0) {
      circuitPeerIds.push(String(peerIdStr));
      circuitConnections += circuitConns.length;
      for (const conn of circuitConns) {
        const hopId = relayPeerIdFromCircuitAddr(conn?.remoteAddr?.toString?.() ?? "");
        if (hopId && !circuitRelayHopIds.includes(hopId)) {
          circuitRelayHopIds.push(hopId);
        }
      }
    }
  }

  return {
    totalPeerIds,
    totalConnections,
    circuitPeerIds,
    circuitConnections,
    circuitRelayHopIds,
    connectedPeerIds,
  };
}

/**
 * Scan libp2p `getConnections()` output (libp2p v3+ API).
 */
export function scanLibp2pConnectionsFlat(
  connections: Libp2pConnectionLike[] | undefined,
): MeshConnectionStats {
  if (!connections?.length) {
    return {
      totalPeerIds: 0,
      totalConnections: 0,
      circuitPeerIds: [],
      circuitConnections: 0,
      circuitRelayHopIds: [],
      connectedPeerIds: [],
    };
  }

  const byPeer = new Map<string, Libp2pConnectionLike[]>();
  for (const conn of connections) {
    if (!isOpenConnection(conn)) {
      continue;
    }
    const peerIdStr = conn.remotePeer?.toString?.() ?? "unknown";
    const list = byPeer.get(peerIdStr) ?? [];
    list.push(conn);
    byPeer.set(peerIdStr, list);
  }

  return aggregatePeerConnectionStats(byPeer.entries());
}

/**
 * Scan libp2p connection-manager peer map (`getConnectionsMap()`).
 */
export function scanLibp2pConnectionsMap(
  connections: Map<string, Libp2pConnectionLike[]> | undefined,
): MeshConnectionStats {
  if (!connections) {
    return {
      totalPeerIds: 0,
      totalConnections: 0,
      circuitPeerIds: [],
      circuitConnections: 0,
      circuitRelayHopIds: [],
      connectedPeerIds: [],
    };
  }
  return aggregatePeerConnectionStats(connections.entries());
}

/**
 * @deprecated Prefer {@link scanLibp2pConnectionsFlat} or {@link scanLibp2pConnectionsMap}.
 * Legacy shape: iterable of `[peerId, connections[]]`.
 */
// Removed in P2 #20 — call sites already migrated. Keep this comment as a
// breadcrumb in case someone greps for the old name.

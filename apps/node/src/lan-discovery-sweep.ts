/**
 * Office LAN rediscovery helpers.
 *
 * libp2p/@libp2p/mdns emits `peer:discovery` at most once per peer. Later
 * multicast replies update the peer store silently, so Discover + LAN
 * auto-bond must periodically re-probe LAN candidates instead of waiting
 * for another discovery event.
 */

export const LAN_DISCOVERY_SWEEP_INTERVAL_MS = 20_000;

/** Force a full nearby re-probe every N soft ticks (~60s at 20s interval). */
export const LAN_DISCOVERY_SWEEP_FORCE_EVERY_N = 3;

/**
 * Soft LAN sweep when Office LAN auto-bond is on, or when the user chose
 * Same Wi‑Fi (`lan-fast`) with mDNS left on. Without this, Discover stays
 * empty until a manual Refresh — mDNS only fires once per peer.
 */
export function shouldRunLanDiscoverySweep(cfg: {
  lanAutoBondEnabled?: boolean;
  discoveryProfile?: string;
  enableMdns?: boolean;
} | null | undefined): boolean {
  if (!cfg) return false;
  if (cfg.lanAutoBondEnabled === true) return true;
  if (cfg.discoveryProfile === "lan-fast" && cfg.enableMdns !== false) return true;
  return false;
}

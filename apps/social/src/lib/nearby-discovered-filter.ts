/**
 * Which nearby discovery cards Social should show.
 * Resolved Envoy people (name + owner) and provisional LAN "Identifying…" cards.
 */

export type NearbyCardLike = {
  nodeId?: string;
  ownerId?: string;
  profileStatus?: string;
  discoverySource?: string;
};

export function isDiscoverNearbyCard(
  peer: NearbyCardLike,
  selfOwnerId = "",
): boolean {
  if (!peer?.nodeId?.trim()) return false;
  if (selfOwnerId && peer.ownerId === selfOwnerId) return false;
  if (peer.profileStatus === "pending") {
    // Only explicit LAN/mDNS provisional cards — never missing-source DHT noise.
    return peer.discoverySource === "mdns";
  }
  if (peer.profileStatus !== "resolved") return false;
  return Boolean(peer.ownerId?.trim());
}

export function filterDiscoverNearbyCards<T extends NearbyCardLike>(
  peers: readonly T[],
  selfOwnerId = "",
): T[] {
  const byId = new Map<string, T>();
  for (const peer of peers) {
    if (!isDiscoverNearbyCard(peer, selfOwnerId)) continue;
    byId.set(peer.nodeId!.trim(), peer);
  }
  return [...byId.values()];
}

/**
 * Live `peer:discovered` merge for NodeStateContext.
 * Prefer sticky resolved cards over a late pending re-emit.
 */
export function mergeIncomingNearbyPeer<T extends NearbyCardLike & { username?: string; displayName?: string }>(
  prev: readonly T[],
  incoming: T,
): readonly T[] {
  const nodeId = incoming.nodeId?.trim() ?? "";
  if (!nodeId) return prev;
  const existing = prev.find((p) => p.nodeId === nodeId);
  if (!existing) return [...prev, incoming];
  if (existing.profileStatus === "resolved" && incoming.profileStatus === "pending") {
    return prev;
  }
  if (
    existing.ownerId === (incoming.ownerId ?? "") &&
    existing.displayName === (incoming.displayName ?? "") &&
    existing.username === incoming.username &&
    existing.profileStatus === incoming.profileStatus
  ) {
    return prev;
  }
  return prev.map((p) => (p.nodeId === nodeId ? { ...p, ...incoming } : p));
}

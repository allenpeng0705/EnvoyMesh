/**
 * Which nearby cards `getNearbyDiscoveredPeers` returns to Social.
 * Keep in sync with `apps/social/src/lib/nearby-discovered-filter.ts`.
 */

export type NearbyHydrateCardLike = {
  nodeId?: string;
  ownerId?: string;
  profileStatus?: string;
  discoverySource?: string;
};

function isResolvedNearbyCard(peer: NearbyHydrateCardLike): boolean {
  return peer.profileStatus === "resolved" && Boolean(peer.ownerId?.trim());
}

function isMdnsPendingNearbyCard(peer: NearbyHydrateCardLike): boolean {
  return peer.profileStatus === "pending" && peer.discoverySource === "mdns";
}

/** True when a card should appear in Discover hydrate / Refresh snapshots. */
export function isNearbyHydrateCard(peer: NearbyHydrateCardLike): boolean {
  if (!peer?.nodeId?.trim()) return false;
  if (isResolvedNearbyCard(peer)) return true;
  // Only explicit LAN/mDNS provisional cards — never missing-source DHT noise.
  return isMdnsPendingNearbyCard(peer);
}

export function filterNearbyHydrateCards<T extends NearbyHydrateCardLike>(
  peers: readonly T[],
): T[] {
  return peers.filter(isNearbyHydrateCard);
}

/**
 * Sticky Discover map update (mirrors NodeServiceImpl.emit peer:discovered).
 * Never replace a good resolved card with unreachable/pending noise.
 */
export function shouldKeepStickyNearbyCard(
  prev: NearbyHydrateCardLike | undefined,
  incoming: NearbyHydrateCardLike,
): boolean {
  const incomingOk = isResolvedNearbyCard(incoming);
  const prevOk = prev ? isResolvedNearbyCard(prev) : false;
  return Boolean(prevOk && !incomingOk);
}

/**
 * `peer:lost` must not wipe a resolved Discover person — Social ignores
 * peer:lost in the UI, but hydrate/Refresh read this map.
 */
export function shouldKeepNearbyOnPeerLost(peer: NearbyHydrateCardLike | undefined): boolean {
  return Boolean(peer && isResolvedNearbyCard(peer));
}

/**
 * After Refresh / force LAN sweep: keep resolved people and in-flight mDNS
 * Identifying… cards; drop unreachable / DHT noise.
 */
export function shouldKeepNearbyAfterRefresh(peer: NearbyHydrateCardLike): boolean {
  return isResolvedNearbyCard(peer) || isMdnsPendingNearbyCard(peer);
}

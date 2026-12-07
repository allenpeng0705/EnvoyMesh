/**
 * Coverage for the lookup router's throttled expiry sweep
 * (`pruneIntervalMs`). Production relays run with 5s so a lookup no
 * longer sweeps seenQueries (50k cap) + negativeCache (20k cap)
 * multiple times per query.
 *
 * Semantics: an expired queryId / negative-cache entry lingers up to
 * the interval past its TTL (dedupe / suppression may last slightly
 * longer), while the hard size caps stay unconditional.
 */
import { describe, expect, it } from "vitest";
import type { RelayLookupPayload } from "@envoymesh/protocol";
import { createRelayLookupRouter, type RelayBookEntry } from "../src/relay-lookup-router.js";

const T0 = Date.parse("2026-12-07T10:00:00.000Z");

function lookupPayload(queryId: string): RelayLookupPayload {
  return {
    queryId,
    targetPeerId: "peer-target",
    maxResults: 4,
    maxHops: 1,
    maxFanout: 2,
    visibilityScope: "public",
    expiresAt: new Date(T0 + 600_000).toISOString(),
  };
}

function bookEntry(now: number): RelayBookEntry {
  return {
    relayId: "relay-1",
    addrs: ["/ip4/1.2.3.4/tcp/4001/p2p/relay-1"],
    relation: "sibling",
    state: "verified",
    lastVerifiedAt: now,
    expiresAt: now + 600_000,
    failureCount: 0,
  };
}

describe("lookup router prune throttle", () => {
  it("expired queryIds keep deduping within the interval, then are swept", () => {
    let now = T0;
    const router = createRelayLookupRouter({
      now: () => now,
      seenQueryTtlMs: 1_000,
      pruneIntervalMs: 5_000,
    });
    expect(router.markSeen("q1")).toBe(true);

    // TTL (1s) expired but sweep throttled (2s < 5s): still deduped.
    now = T0 + 2_000;
    expect(router.markSeen("q1")).toBe(false);

    // Past the interval the sweep runs: the id is accepted again.
    now = T0 + 6_000;
    expect(router.markSeen("q1")).toBe(true);
  });

  it("expired negatives keep suppressing within the interval, then are swept", () => {
    let now = T0;
    const router = createRelayLookupRouter({
      now: () => now,
      negativeCacheTtlMs: 1_000,
      pruneIntervalMs: 5_000,
    });
    router.recordNegative(lookupPayload("q1"), "relay-1");

    // Negative fresh: relay-1 suppressed.
    expect(
      router.selectForwardTargets({
        payload: lookupPayload("q2"),
        relayBook: [bookEntry(now)],
        selfRelayId: "relay-self",
      }).forwardTargets,
    ).toEqual([]);

    // Negative TTL (1s) expired but sweep throttled: still suppressed.
    now = T0 + 2_000;
    expect(
      router.selectForwardTargets({
        payload: lookupPayload("q3"),
        relayBook: [bookEntry(now)],
        selfRelayId: "relay-self",
      }).forwardTargets,
    ).toEqual([]);

    // Past the interval: swept, relay-1 forwardable again.
    now = T0 + 6_000;
    expect(
      router.selectForwardTargets({
        payload: lookupPayload("q4"),
        relayBook: [bookEntry(now)],
        selfRelayId: "relay-self",
      }).forwardTargets,
    ).toHaveLength(1);
  });

  it("default (no pruneIntervalMs) sweeps expired queryIds on the next call", () => {
    let now = T0;
    const router = createRelayLookupRouter({
      now: () => now,
      seenQueryTtlMs: 1_000,
    });
    expect(router.markSeen("q1")).toBe(true);
    now = T0 + 1_500;
    expect(router.markSeen("q1")).toBe(true);
  });
});

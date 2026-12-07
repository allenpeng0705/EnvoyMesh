/**
 * Coverage for the roster's throttled expiry sweep (`pruneIntervalMs`).
 *
 * Production relays run with pruneIntervalMs=5s so a checkin no longer
 * sweeps the whole roster up to ~19× per call. Semantics that matter:
 *
 * - Memory reclamation of expired entries lags up to the interval …
 * - … but lookup RESULTS are unaffected (expired entries are filtered
 *   inline during candidate collection, independent of the sweep) …
 * - … and capacity eviction is NEVER throttled (memory bounds hold).
 * - Default (0) keeps the previous sweep-every-call behavior.
 */
import { describe, expect, it } from "vitest";
import { createRelayRoster } from "../src/relay-roster.js";

const T0 = Date.parse("2026-12-07T10:00:00.000Z");

function checkinPayload(peerId: string, expiresAtMs: number) {
  return {
    peerId,
    ownerId: `envoy:owner:${peerId}`,
    relayReachableAddrs: [],
    capabilities: ["mesh.discovery"],
    advertisements: [{ capability: "mesh.discovery", visibility: "public" as const }],
    relayHints: [],
    expiresAt: new Date(expiresAtMs).toISOString(),
  };
}

function lookupAll(now: number) {
  return {
    payload: {
      queryId: "q1",
      capability: "mesh.discovery",
      maxResults: 10,
      maxHops: 0,
      maxFanout: 1,
      visibilityScope: "public" as const,
      expiresAt: new Date(now + 60_000).toISOString(),
    },
    requesterPeerId: "requester",
    relayMultiaddrs: [],
    relayPeerId: "relay-self",
  };
}

describe("roster prune throttle", () => {
  it("delays memory reclamation within the interval but lookup results stay correct", () => {
    let now = T0;
    const roster = createRelayRoster({
      now: () => now,
      rosterTtlMs: 60_000,
      pruneIntervalMs: 5_000,
    });
    roster.checkin(checkinPayload("peer-a", T0 + 2_000));
    expect(roster.size()).toBe(1);

    // Entry expired at T0+2s; at T0+3s the sweep is throttled (3s < 5s)…
    now = T0 + 3_000;
    expect(roster.size()).toBe(1); // memory not yet reclaimed
    // …but lookup still excludes the expired entry inline.
    expect(roster.lookup(lookupAll(now)).peers).toEqual([]);

    // Past the interval the sweep runs and memory is reclaimed.
    now = T0 + 6_000;
    expect(roster.size()).toBe(0);
  });

  it("applies the same throttle to the relay book", () => {
    let now = T0;
    const roster = createRelayRoster({
      now: () => now,
      pruneIntervalMs: 5_000,
    });
    roster.registerRelay({
      relayId: "relay-x",
      addrs: ["/ip4/1.2.3.4/tcp/4001/p2p/relay-x"],
      relation: "sibling",
      state: "verified",
      expiresAt: new Date(T0 + 2_000).toISOString(),
    });
    expect(roster.relayBook()).toHaveLength(1);

    now = T0 + 3_000;
    expect(roster.relayBook()).toHaveLength(1); // throttled
    now = T0 + 6_000;
    expect(roster.relayBook()).toHaveLength(0); // swept
  });

  it("capacity eviction is not throttled", () => {
    let now = T0;
    const roster = createRelayRoster({
      now: () => now,
      rosterTtlMs: 60_000,
      maxRosterEntries: 2,
      pruneIntervalMs: 60_000, // long window: expiry sweep essentially off
    });
    roster.checkin(checkinPayload("peer-1", T0 + 60_000));
    roster.checkin(checkinPayload("peer-2", T0 + 60_000));
    roster.checkin(checkinPayload("peer-3", T0 + 60_000));
    now = T0 + 1_000; // still inside the throttle window
    expect(roster.size()).toBe(2);
  });

  it("default (no pruneIntervalMs) sweeps expired entries on the next call", () => {
    let now = T0;
    const roster = createRelayRoster({ now: () => now, rosterTtlMs: 60_000 });
    roster.checkin(checkinPayload("peer-a", T0 + 2_000));
    expect(roster.size()).toBe(1);
    now = T0 + 3_000;
    expect(roster.size()).toBe(0);
  });
});

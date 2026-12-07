import { describe, expect, it } from "vitest";
import {
  filterDiscoverNearbyCards,
  isDiscoverNearbyCard,
  mergeIncomingNearbyPeer,
  type NearbyCardLike,
} from "../../src/lib/nearby-discovered-filter.js";

type TestNearbyCard = NearbyCardLike & { displayName?: string; username?: string };

describe("nearby-discovered-filter", () => {
  it("keeps resolved people with ownerId", () => {
    expect(
      isDiscoverNearbyCard({
        nodeId: "12D3KooWAlice",
        ownerId: "envoy:owner:alice",
        profileStatus: "resolved",
      }),
    ).toBe(true);
  });

  it("keeps provisional mDNS Identifying cards", () => {
    expect(
      isDiscoverNearbyCard({
        nodeId: "12D3KooWPending",
        ownerId: "",
        profileStatus: "pending",
        discoverySource: "mdns",
      }),
    ).toBe(true);
  });

  it("drops unreachable, DHT noise, and pending without mdns source", () => {
    expect(
      isDiscoverNearbyCard({
        nodeId: "12D3KooWX",
        ownerId: "",
        profileStatus: "unreachable",
        discoverySource: "mdns",
      }),
    ).toBe(false);
    expect(
      isDiscoverNearbyCard({
        nodeId: "12D3KooWY",
        ownerId: "",
        profileStatus: "pending",
        discoverySource: "unknown",
      }),
    ).toBe(false);
    expect(
      isDiscoverNearbyCard({
        nodeId: "12D3KooWZ",
        ownerId: "",
        profileStatus: "pending",
      }),
    ).toBe(false);
  });

  it("filters self and dedupes by nodeId", () => {
    const out = filterDiscoverNearbyCards(
      [
        {
          nodeId: "12D3KooWSelf",
          ownerId: "envoy:owner:me",
          profileStatus: "resolved",
        },
        {
          nodeId: "12D3KooWBob",
          ownerId: "envoy:owner:bob",
          profileStatus: "resolved",
        },
        {
          nodeId: "12D3KooWBob",
          ownerId: "envoy:owner:bob",
          profileStatus: "resolved",
          displayName: "Bob",
        },
        {
          nodeId: "12D3KooWLan",
          ownerId: "",
          profileStatus: "pending",
          discoverySource: "mdns",
        },
      ] as Array<{
        nodeId: string;
        ownerId: string;
        profileStatus: string;
        discoverySource?: string;
        displayName?: string;
      }>,
      "envoy:owner:me",
    );
    expect(out.map((p) => p.nodeId)).toEqual(["12D3KooWBob", "12D3KooWLan"]);
  });

  it("mergeIncoming keeps sticky resolved over late pending (UI flash regression)", () => {
    const prev: TestNearbyCard[] = [
      {
        nodeId: "12D3KooWAlice",
        ownerId: "envoy:owner:alice",
        displayName: "Alice",
        profileStatus: "resolved",
      },
    ];
    const merged = mergeIncomingNearbyPeer(prev, {
      nodeId: "12D3KooWAlice",
      ownerId: "",
      displayName: "",
      profileStatus: "pending",
      discoverySource: "mdns",
    });
    expect(merged).toBe(prev);
    expect(merged[0]?.displayName).toBe("Alice");
  });

  it("mergeIncoming upgrades pending → resolved", () => {
    const prev: TestNearbyCard[] = [
      {
        nodeId: "12D3KooWAlice",
        ownerId: "",
        displayName: "Identifying…",
        profileStatus: "pending",
        discoverySource: "mdns",
      },
    ];
    const merged = mergeIncomingNearbyPeer(prev, {
      nodeId: "12D3KooWAlice",
      ownerId: "envoy:owner:alice",
      displayName: "Alice",
      profileStatus: "resolved",
    });
    expect(merged).toHaveLength(1);
    expect(merged[0]?.displayName).toBe("Alice");
    expect(merged[0]?.profileStatus).toBe("resolved");
  });

  it("mergeIncoming skips no-op identical resolved updates", () => {
    const prev: TestNearbyCard[] = [
      {
        nodeId: "12D3KooWAlice",
        ownerId: "envoy:owner:alice",
        displayName: "Alice",
        username: "alice",
        profileStatus: "resolved",
      },
    ];
    const merged = mergeIncomingNearbyPeer(prev, { ...prev[0]! });
    expect(merged).toBe(prev);
  });
});

/**
 * Regression: Discover hydrate must keep LAN Identifying… cards and never
 * sticky-wipe a resolved Envoy person with pending/unreachable noise.
 */
import { describe, expect, it } from "vitest";
import {
  filterNearbyHydrateCards,
  isNearbyHydrateCard,
  shouldKeepNearbyAfterRefresh,
  shouldKeepNearbyOnPeerLost,
  shouldKeepStickyNearbyCard,
} from "../src/nearby-hydrate-filter.js";

describe("nearby-hydrate-filter (regression)", () => {
  it("keeps resolved people with ownerId", () => {
    expect(
      isNearbyHydrateCard({
        nodeId: "12D3KooWAlice",
        ownerId: "envoy:owner:alice",
        profileStatus: "resolved",
      }),
    ).toBe(true);
  });

  it("keeps mdns pending Identifying cards (the Wave 1 blank-list fix)", () => {
    expect(
      isNearbyHydrateCard({
        nodeId: "12D3KooWLan",
        ownerId: "",
        profileStatus: "pending",
        discoverySource: "mdns",
      }),
    ).toBe(true);
  });

  it("drops DHT pending / missing-source pending / unreachable / empty nodeId", () => {
    expect(
      isNearbyHydrateCard({
        nodeId: "12D3KooWDht",
        ownerId: "",
        profileStatus: "pending",
        discoverySource: "unknown",
      }),
    ).toBe(false);
    expect(
      isNearbyHydrateCard({
        nodeId: "12D3KooWNoSource",
        ownerId: "",
        profileStatus: "pending",
      }),
    ).toBe(false);
    expect(
      isNearbyHydrateCard({
        nodeId: "12D3KooWFail",
        ownerId: "",
        profileStatus: "unreachable",
        discoverySource: "mdns",
      }),
    ).toBe(false);
    expect(isNearbyHydrateCard({ nodeId: "", profileStatus: "pending" })).toBe(false);
    expect(
      isNearbyHydrateCard({
        nodeId: "12D3KooWNoOwner",
        ownerId: "",
        profileStatus: "resolved",
      }),
    ).toBe(false);
  });

  it("filters a mixed snapshot the way getNearbyDiscoveredPeers must", () => {
    const out = filterNearbyHydrateCards([
      {
        nodeId: "12D3KooWAlice",
        ownerId: "envoy:owner:alice",
        profileStatus: "resolved",
      },
      {
        nodeId: "12D3KooWLan",
        ownerId: "",
        profileStatus: "pending",
        discoverySource: "mdns",
      },
      {
        nodeId: "12D3KooWNoise",
        ownerId: "",
        profileStatus: "unreachable",
        discoverySource: "mdns",
      },
      {
        nodeId: "12D3KooWDht",
        ownerId: "",
        profileStatus: "pending",
        discoverySource: "unknown",
      },
    ]);
    expect(out.map((p) => p.nodeId)).toEqual(["12D3KooWAlice", "12D3KooWLan"]);
  });

  it("sticky: resolved survives pending/unreachable re-emit (Refresh wipe regression)", () => {
    const resolved = {
      nodeId: "12D3KooWAlice",
      ownerId: "envoy:owner:alice",
      profileStatus: "resolved",
    };
    expect(
      shouldKeepStickyNearbyCard(resolved, {
        nodeId: "12D3KooWAlice",
        ownerId: "",
        profileStatus: "pending",
        discoverySource: "mdns",
      }),
    ).toBe(true);
    expect(
      shouldKeepStickyNearbyCard(resolved, {
        nodeId: "12D3KooWAlice",
        ownerId: "",
        profileStatus: "unreachable",
      }),
    ).toBe(true);
    expect(
      shouldKeepStickyNearbyCard(undefined, {
        nodeId: "12D3KooWAlice",
        ownerId: "",
        profileStatus: "pending",
        discoverySource: "mdns",
      }),
    ).toBe(false);
    expect(
      shouldKeepStickyNearbyCard(
        { nodeId: "12D3KooWAlice", ownerId: "", profileStatus: "pending" },
        {
          nodeId: "12D3KooWAlice",
          ownerId: "envoy:owner:alice",
          profileStatus: "resolved",
        },
      ),
    ).toBe(false);
  });

  it("peer:lost keeps resolved people and drops pending/unreachable", () => {
    expect(
      shouldKeepNearbyOnPeerLost({
        nodeId: "12D3KooWAlice",
        ownerId: "envoy:owner:alice",
        profileStatus: "resolved",
      }),
    ).toBe(true);
    expect(
      shouldKeepNearbyOnPeerLost({
        nodeId: "12D3KooWLan",
        ownerId: "",
        profileStatus: "pending",
        discoverySource: "mdns",
      }),
    ).toBe(false);
    expect(shouldKeepNearbyOnPeerLost(undefined)).toBe(false);
  });

  it("refresh keeps resolved + mdns pending; drops unreachable", () => {
    expect(
      shouldKeepNearbyAfterRefresh({
        nodeId: "12D3KooWAlice",
        ownerId: "envoy:owner:alice",
        profileStatus: "resolved",
      }),
    ).toBe(true);
    expect(
      shouldKeepNearbyAfterRefresh({
        nodeId: "12D3KooWLan",
        ownerId: "",
        profileStatus: "pending",
        discoverySource: "mdns",
      }),
    ).toBe(true);
    expect(
      shouldKeepNearbyAfterRefresh({
        nodeId: "12D3KooWFail",
        ownerId: "",
        profileStatus: "unreachable",
        discoverySource: "mdns",
      }),
    ).toBe(false);
    expect(
      shouldKeepNearbyAfterRefresh({
        nodeId: "12D3KooWNoSource",
        ownerId: "",
        profileStatus: "pending",
      }),
    ).toBe(false);
  });
});

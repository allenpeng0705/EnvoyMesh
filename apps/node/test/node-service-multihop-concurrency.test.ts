/**
 * requestMultiHopDiscovery / executeDiscoveryForward query independent bonds
 * with bounded concurrency instead of serial 18s-timeout loops. These tests
 * pin the bound and the aggregation behavior with a mocked transport.
 */
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createDeviceCertificate,
  generateDeviceIdentity,
  generateOwnerIdentity,
} from "@envoymesh/identity";
import { createDiscoveryResponsePayload } from "@envoymesh/protocol";
import { createMultiHopDiscoveryStore, type NodeProfile } from "@envoymesh/local-store";

const trackers = vi.hoisted(() => ({
  inFlight: 0,
  maxInFlight: 0,
  queriedPeers: [] as string[],
}));

vi.mock("../src/chat-outbound-deliver.js", () => ({
  sendExpectReplyWithRetry: async (args: { transportPeerId: string }) => {
    trackers.inFlight += 1;
    trackers.maxInFlight = Math.max(trackers.maxInFlight, trackers.inFlight);
    try {
      await new Promise((resolve) => setTimeout(resolve, 25));
      trackers.queriedPeers.push(args.transportPeerId);
      return {
        intent: "discovery.response",
        payload: createDiscoveryResponsePayload({
          requestMessageId: "req-1",
          responderOwnerId: `envoy:owner:responder-${args.transportPeerId}`,
          matches: [],
          truncated: false,
        }),
      };
    } finally {
      trackers.inFlight -= 1;
    }
  },
  sendEnvelopeWithRetry: async () => undefined,
}));

import {
  MULTIHOP_BOND_QUERY_CONCURRENCY,
  NodeDiscoveryRuntime,
} from "../src/node-service-discovery.js";

function testProfile(): NodeProfile {
  const owner = generateOwnerIdentity();
  const device = generateDeviceIdentity();
  return {
    owner,
    device,
    deviceCertificate: createDeviceCertificate({
      owner,
      device,
      deviceProfile: "primary",
      capabilities: ["mesh.discovery"],
    }),
  };
}

describe("NodeDiscoveryRuntime multi-hop bond queries", () => {
  let profileDir: string;

  afterEach(async () => {
    if (profileDir) {
      await rm(profileDir, { recursive: true, force: true });
    }
  });

  it("requestMultiHopDiscovery runs bond queries with bounded concurrency", async () => {
    profileDir = await mkdtemp(join(tmpdir(), "envoymesh-multihop-conc-"));
    trackers.inFlight = 0;
    trackers.maxInFlight = 0;
    trackers.queriedPeers = [];

    const profile = testProfile();
    const bonds = Array.from({ length: 5 }, (_, i) => ({
      peerOwnerId: `envoy:owner:bond-${i}`,
      level: "direct" as const,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    }));

    const runtime = new NodeDiscoveryRuntime({
      getProfile: () => profile,
      requireProfile: () => profile,
      getMesh: () => ({ peerId: "12D3KooWSelf" }) as never,
      requireMesh: () => ({ peerId: "12D3KooWSelf" }) as never,
      getReachableMesh: () => undefined,
      trustStore: { listTrustRecords: async () => bonds } as never,
      peerDirectoryStore: {
        listPeerRecords: async () => [],
        getPeerByOwnerId: async (ownerId: string) => ({
          ownerId,
          peerId: `peer-${ownerId.replace(/\W/g, "")}`,
          listenAddrs: [],
        }),
      } as never,
      configStore: { load: async () => undefined } as never,
      taskStore: undefined,
      discoverySeedStore: undefined,
      contactOwnerKeyStore: null,
      multihopDiscoveryStore: createMultiHopDiscoveryStore(profileDir),
      getApprovalQueue: () => null,
      resolvePeerTransportForOwner: async (ownerId: string) => ({
        transportPeerId: `peer-${ownerId.replace(/\W/g, "")}`,
        recipientEnvelopePeerId: undefined,
        listenAddrs: [],
      }),
      dialHintsForChat: async () => [],
      emitMultiHopUpdate: () => undefined,
    });

    const result = await runtime.requestMultiHopDiscovery({
      requestedCapabilities: ["mesh.discovery"],
    });

    // All 5 bonds were queried…
    expect(trackers.queriedPeers).toHaveLength(5);
    expect(result.bondsQueried).toBe(5);
    // …in parallel (serial would never exceed 1 in flight)…
    expect(trackers.maxInFlight).toBeGreaterThan(1);
    // …but never above the bound.
    expect(trackers.maxInFlight).toBeLessThanOrEqual(MULTIHOP_BOND_QUERY_CONCURRENCY);
  });
});

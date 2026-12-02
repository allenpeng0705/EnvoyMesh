/**
 * Discovery / autonomy Wave 1–2 E2E (libp2p loopback).
 *
 * Covers:
 * - pending → resolved nearby hydrate via getNearbyDiscoveredPeers
 * - getDiscoveryStatus shape (LAN + WAN)
 * - public library title advertise (+ re-advertise after load from disk)
 *
 * Run: `RUN_E2E=1 npx vitest run apps/node/test/discovery-autonomy-wave-e2e.test.ts`
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { signHumanProfile } from "@envoymesh/identity";
import {
  cleanupPhase13Harness,
  connectPhase13Peers,
  createPhase13TestNode,
  registerBondedPeer,
  waitForPhase13,
  wireNodeServiceInboundHandlers,
  type Phase13TestNode,
} from "./phase13-e2e-harness.js";
import {
  getRelayClientAdvertisedTopics,
  syncDiscoveryTopics,
} from "../src/relay-client-cycle.js";
import { shouldRunLanDiscoverySweep } from "../src/lan-discovery-sweep.js";
import { collectPublicLibraryTopics } from "../src/public-library-topics.js";

const RUN = process.env.RUN_E2E === "1";
const describeE2e = RUN ? describe.sequential : describe.skip;

async function seedHumanProfile(
  node: Phase13TestNode,
  displayName: string,
  username: string,
): Promise<void> {
  const signed = signHumanProfile(
    {
      version: "0.1",
      ownerId: node.profile.owner.ownerId,
      displayName,
      username,
      bio: "",
      hobbies: ["jazz"],
      knowledge: [],
      profileVisibility: "public",
      updatedAt: new Date().toISOString(),
    },
    node.profile.owner.privateKeyPem,
  );
  await node.human.saveHumanProfile(signed);
}

describeE2e("discovery autonomy wave E2E", () => {
  let alice: Phase13TestNode;
  let bob: Phase13TestNode;

  beforeAll(async () => {
    syncDiscoveryTopics({ clearAll: true });
    alice = await createPhase13TestNode();
    bob = await createPhase13TestNode();
    wireNodeServiceInboundHandlers(alice);
    wireNodeServiceInboundHandlers(bob);
    await seedHumanProfile(alice, "Alice", "alice");
    await seedHumanProfile(bob, "Bob", "bob");
    await connectPhase13Peers(alice, bob);
    await registerBondedPeer(alice, bob, "Bob");
    await registerBondedPeer(bob, alice, "Alice");
  }, 60_000);

  afterAll(async () => {
    syncDiscoveryTopics({ clearAll: true });
    await cleanupPhase13Harness();
  }, 30_000);

  it("soft LAN sweep gate is on for lan-fast with mDNS", () => {
    expect(
      shouldRunLanDiscoverySweep({
        discoveryProfile: "lan-fast",
        enableMdns: true,
      }),
    ).toBe(true);
    expect(
      shouldRunLanDiscoverySweep({
        discoveryProfile: "wan-default",
        lanAutoBondEnabled: false,
      }),
    ).toBe(false);
  });

  it("discovery → getNearbyDiscoveredPeers resolves Bob; DiscoveryStatus reports cards", async () => {
    const events: Array<{ nodeId: string; profileStatus?: string; displayName?: string }> = [];
    const unsub = alice.service.on("peer:discovered", (data: any) => {
      events.push({
        nodeId: data.nodeId,
        profileStatus: data.profileStatus,
        displayName: data.displayName,
      });
    });

    await alice.service.handleMeshPeerDiscovered(
      bob.mesh.peerId,
      bob.mesh.multiaddrs.map(String),
    );

    await waitForPhase13(
      () =>
        events.some((e) => e.nodeId === bob.mesh.peerId && e.profileStatus === "pending") ||
        events.some((e) => e.nodeId === bob.mesh.peerId && e.displayName === "Bob"),
      10_000,
    );

    await waitForPhase13(async () => {
      const peers = await alice.service.getNearbyDiscoveredPeers();
      return peers.some(
        (p) =>
          p.nodeId === bob.mesh.peerId &&
          (p.profileStatus === "pending" ||
            (p.profileStatus === "resolved" && p.ownerId === bob.profile.owner.ownerId)),
      );
    }, 15_000);

    await waitForPhase13(
      () => events.some((e) => e.nodeId === bob.mesh.peerId && e.displayName === "Bob"),
      15_000,
    );

    const nearby = await alice.service.getNearbyDiscoveredPeers();
    const bobCard = nearby.find((p) => p.nodeId === bob.mesh.peerId);
    expect(bobCard?.profileStatus).toBe("resolved");
    expect(bobCard?.ownerId).toBe(bob.profile.owner.ownerId);

    const status = await alice.service.getDiscoveryStatus();
    expect(status.lan.discoveryProfile).toBeTruthy();
    expect(typeof status.lan.mdnsEnabled).toBe("boolean");
    expect(status.lan.nearbyCardCount).toBeGreaterThanOrEqual(1);
    expect(status.wan.reservation).toBeTruthy();
    expect(typeof status.wan.dhtEnabled).toBe("boolean");
    expect(["public", "private", "unknown"]).toContain(status.wan.profileVisibility);

    unsub();
  }, 45_000);

  it("CTA-equivalent: lan-fast private → wan-default + public + publish advertises", async () => {
    // Mirrors SearchView empty-state CTAs (discover-enable-wan-default,
    // discover-make-discoverable) then advertise — without Playwright UI.
    syncDiscoveryTopics({ clearAll: true });

    await alice.service.updateNodeConfig({
      discoveryProfile: "lan-fast",
      enableMdns: true,
    });
    await alice.service.updateHumanProfile({
      displayName: "Alice",
      username: "alice",
      hobbies: ["jazz"],
      knowledge: [],
      profileVisibility: "private",
    });

    let status = await alice.service.getDiscoveryStatus();
    expect(status.lan.discoveryProfile).toBe("lan-fast");
    expect(status.wan.profileVisibility).toBe("private");

    // CTA 1 — Explore public mesh
    await alice.service.updateNodeConfig({
      discoveryProfile: "wan-default",
      enableMdns: true,
    });
    // CTA 2 — Make me Discoverable
    await alice.service.updateHumanProfile({
      displayName: "Alice",
      username: "alice",
      hobbies: ["jazz"],
      knowledge: [],
      profileVisibility: "public",
    });

    status = await alice.service.getDiscoveryStatus();
    expect(status.lan.discoveryProfile).toBe("wan-default");
    expect(status.wan.profileVisibility).toBe("public");

    const title = "CTA jazz advertise note";
    const expectedTopics = collectPublicLibraryTopics([
      { title, sensitivity: "public", published: true },
    ]);
    await (alice.service as { publishDocument: (input: {
      title: string;
      topicTags: string[];
      sensitivity?: string;
    }) => Promise<unknown> }).publishDocument({
      title,
      topicTags: ["jazz"],
      sensitivity: "public",
    });

    await waitForPhase13(() => {
      const advertised = getRelayClientAdvertisedTopics();
      return expectedTopics.every((t) => advertised.includes(t));
    }, 5_000);

    status = await alice.service.getDiscoveryStatus();
    expect(status.wan.advertisedTopicCount).toBeGreaterThanOrEqual(expectedTopics.length);
  }, 45_000);

  it("publishDocument advertises public titles on discovery topics", async () => {
    syncDiscoveryTopics({ clearAll: true });
    const title = "Open jazz practice notes";
    const expectedTopics = collectPublicLibraryTopics([
      { title, sensitivity: "public", published: true },
    ]);
    expect(expectedTopics.length).toBeGreaterThan(0);

    await (alice.service as { publishDocument: (input: {
      title: string;
      topicTags: string[];
      sensitivity?: string;
    }) => Promise<unknown> }).publishDocument({
      title,
      topicTags: ["jazz"],
      sensitivity: "public",
    });

    await waitForPhase13(() => {
      const advertised = getRelayClientAdvertisedTopics();
      return expectedTopics.every((t) => advertised.includes(t));
    }, 5_000);

    const status = await alice.service.getDiscoveryStatus();
    expect(status.wan.advertisedTopicCount).toBeGreaterThanOrEqual(expectedTopics.length);
  }, 30_000);

  it("loadPublishedLibraryFromDisk re-advertises public catalog topics", async () => {
    syncDiscoveryTopics({ clearAll: true });
    await (alice.service as { publishDocument: (input: {
      title: string;
      topicTags: string[];
      sensitivity?: string;
    }) => Promise<unknown> }).publishDocument({
      title: "Public mesh cookbook",
      topicTags: ["cooking"],
      sensitivity: "public",
    });
    expect(getRelayClientAdvertisedTopics().length).toBeGreaterThan(0);

    syncDiscoveryTopics({ clearAll: true });
    expect(getRelayClientAdvertisedTopics()).toHaveLength(0);

    await alice.service.loadPublishedLibraryFromDisk();
    await waitForPhase13(() => getRelayClientAdvertisedTopics().length > 0, 5_000);
    expect(getRelayClientAdvertisedTopics().length).toBeGreaterThan(0);
  }, 30_000);
});

/**
 * Relay control-plane send policy (relay.checkin / relay.lookup):
 *
 * 1. One attempt per cycle — the 30s scheduler is the retry mechanism.
 *    The outer `withTimeout` bounds the await, not the work: a 3-attempt
 *    retry loop keeps ghost-dialing after the timeout fires, holding the
 *    per-peer outbound send lock across later cycles.
 * 2. In-flight guard — a relay whose previous control send is STILL
 *    running past its timeout is skipped, so a down relay can never pile
 *    up an unbounded queue behind `withOutboundSendLock`.
 */
import { describe, expect, it, vi, beforeEach } from "vitest";
import { generateIdentity } from "@envoymesh/identity";
import {
  queryRelayLookupWithDeps,
  runRelayClientCycle,
  type RelayClientCycleDeps,
} from "../src/relay-client-cycle.js";

vi.mock("../src/chat-outbound-deliver.js", () => ({
  sendEnvelopeWithRetry: vi.fn(async () => undefined),
  sendExpectReplyWithRetry: vi.fn(),
}));

import { sendEnvelopeWithRetry, sendExpectReplyWithRetry } from "../src/chat-outbound-deliver.js";

const RELAY =
  "/ip4/47.93.11.212/tcp/4001/p2p/12D3KooWLNR4WYWHBswe8ux5zWsy6cuGywnYPJbdbaAbbpmJMjbo";

function makeDeps(id: ReturnType<typeof generateIdentity>): RelayClientCycleDeps {
  return {
    mesh: {
      peerId: "12D3KooWClient",
      getRelayAdvertisedMultiaddrs: () => [],
      tagRelayForPersistentReachability: vi.fn(async () => undefined),
    } as never,
    profile: {
      owner: { ownerId: "envoy:owner:x" },
      device: {
        publicKeyPem: id.publicKeyPem,
        privateKeyPem: id.privateKeyPem,
      },
      deviceCertificate: { capabilities: ["mesh.discovery"] },
    } as never,
    bootstrapPeers: [RELAY],
    inboundGuard: {
      inspect: (input: unknown) => ({ action: "allow" as const, envelope: input as never }),
    } as never,
    discoverySeedStore: { upsertMany: vi.fn(async () => undefined) } as never,
  } as unknown as RelayClientCycleDeps;
}

function mockLookupReply(id: ReturnType<typeof generateIdentity>) {
  vi.mocked(sendExpectReplyWithRetry).mockImplementation(async (opts) => ({
    version: "0.1",
    messageId: "reply",
    createdAt: new Date().toISOString(),
    senderPeerId: "relay",
    senderPublicKey: id.publicKeyPem,
    senderRole: "system",
    recipientRole: "system",
    intent: "relay.lookup.response",
    signature: "sig",
    payload: {
      queryId: (opts.envelope.payload as { queryId: string }).queryId,
      peers: [],
      relayHints: [],
      truncated: false,
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
    },
  }));
}

describe("relay control-plane send policy", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("sends relay.checkin and relay.lookup with maxAttempts=1 (the 30s cycle is the retry)", async () => {
    const id = generateIdentity();
    mockLookupReply(id);
    await runRelayClientCycle(makeDeps(id));

    expect(sendEnvelopeWithRetry).toHaveBeenCalledWith(
      expect.objectContaining({ transportPeerId: RELAY, maxAttempts: 1 }),
    );
    expect(sendExpectReplyWithRetry).toHaveBeenCalledWith(
      expect.objectContaining({ transportPeerId: RELAY, maxAttempts: 1, timeoutMs: 30_000 }),
    );
  });

  it("queryRelayLookupWithDeps also sends with maxAttempts=1", async () => {
    const id = generateIdentity();
    mockLookupReply(id);
    const responses = await queryRelayLookupWithDeps(makeDeps(id), [RELAY], {
      capability: "mesh.discovery",
    });

    expect(responses).toHaveLength(1);
    expect(sendExpectReplyWithRetry).toHaveBeenCalledWith(
      expect.objectContaining({ maxAttempts: 1 }),
    );
  });

  it("skips a relay whose previous control send is still running past its timeout", async () => {
    vi.useFakeTimers();
    try {
      const id = generateIdentity();
      mockLookupReply(id);
      const deps = makeDeps(id);

      let resolveSend: (() => void) | undefined;
      vi.mocked(sendEnvelopeWithRetry).mockImplementation(
        () =>
          new Promise<{ delivered: boolean }>((resolve) => {
            resolveSend = () => resolve({ delivered: true });
          }),
      );

      // Cycle 1: checkin send starts but never settles; the 30s outer
      // timeout fires and the cycle moves on while the send ghost-runs.
      const cycle1 = runRelayClientCycle(deps);
      await vi.advanceTimersByTimeAsync(0);
      expect(sendEnvelopeWithRetry).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(31_000);
      await cycle1;
      // The lookup to the same relay was skipped by the in-flight guard
      // instead of queueing behind the ghost send's outbound lock.
      expect(sendExpectReplyWithRetry).not.toHaveBeenCalled();

      // Cycle 2: the relay still has a send in flight — no new send is queued.
      await runRelayClientCycle(deps);
      expect(sendEnvelopeWithRetry).toHaveBeenCalledTimes(1);
      expect(sendExpectReplyWithRetry).not.toHaveBeenCalled();

      // Once the ghost send actually settles, the next cycle sends again.
      resolveSend!();
      await vi.advanceTimersByTimeAsync(0);
      const cycle3 = runRelayClientCycle(deps);
      await vi.advanceTimersByTimeAsync(0);
      expect(sendEnvelopeWithRetry).toHaveBeenCalledTimes(2);
      resolveSend!();
      await cycle3;
      expect(sendExpectReplyWithRetry).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});

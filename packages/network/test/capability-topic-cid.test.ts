import { describe, expect, it } from "vitest";
import {
  CAPABILITY_RECORD_NAMESPACE,
  CAPABILITY_TOPIC_NAMESPACE,
  cidForCapabilityTopic,
  cidForSignedCapabilityRecord,
} from "../src/capability-topic-cid.js";

const PEER_A = "12D3KooWPHxYJMNDeDKRqHShpDsTTEUgKQnC2LGEwnAYRKQK7vVT";
const PEER_B = "12D3KooWRnhwzqPUpY6GJ3P9TNfSuUBHxoMbb66rGDaBwkxv4gfT";

describe("cidForSignedCapabilityRecord", () => {
  it("is deterministic for the same (topic, peerId)", async () => {
    const a = await cidForSignedCapabilityRecord("envoymesh.cap.test", PEER_A);
    const b = await cidForSignedCapabilityRecord("envoymesh.cap.test", PEER_A);
    expect(a.toString()).toBe(b.toString());
  });

  it("differs from the topic provider CID (records never overwrite provider entries)", async () => {
    const topicCid = await cidForCapabilityTopic("envoymesh.cap.test");
    const recordCid = await cidForSignedCapabilityRecord("envoymesh.cap.test", PEER_A);
    expect(recordCid.toString()).not.toBe(topicCid.toString());
  });

  it("differs across peerIds (each provider's record is its own DHT key)", async () => {
    const a = await cidForSignedCapabilityRecord("envoymesh.cap.test", PEER_A);
    const b = await cidForSignedCapabilityRecord("envoymesh.cap.test", PEER_B);
    expect(a.toString()).not.toBe(b.toString());
  });

  it("differs across topics for the same peerId", async () => {
    const a = await cidForSignedCapabilityRecord("envoymesh.cap.one", PEER_A);
    const b = await cidForSignedCapabilityRecord("envoymesh.cap.two", PEER_A);
    expect(a.toString()).not.toBe(b.toString());
  });

  it("rejects empty topic or peerId", async () => {
    await expect(cidForSignedCapabilityRecord("  ", PEER_A)).rejects.toThrow(/non-empty/);
    await expect(cidForSignedCapabilityRecord("envoymesh.cap.test", "")).rejects.toThrow(/non-empty/);
  });

  it("uses a distinct namespace from the provider CID", () => {
    expect(CAPABILITY_RECORD_NAMESPACE).not.toBe(CAPABILITY_TOPIC_NAMESPACE);
  });
});

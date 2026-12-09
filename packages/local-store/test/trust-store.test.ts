import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createLocalTrustStore } from "../src/index.js";

describe("createLocalTrustStore", () => {
  const dirs: string[] = [];

  afterEach(async () => {
    await Promise.all(
      dirs.splice(0).map((d) => rm(d, { recursive: true, force: true, maxRetries: 5 })),
    );
  });

  it("keeps a setTrustRecord visible to listTrustRecords (basic)", async () => {
    const dir = await mkdtemp(join(tmpdir(), "envoymesh-trust-"));
    dirs.push(dir);
    const store = createLocalTrustStore(dir);
    await store.setTrustRecord({
      peerOwnerId: "envoy:owner:sam",
      level: "direct",
      displayName: "Sam",
    });
    const listed = await store.listTrustRecords();
    expect(listed).toHaveLength(1);
    expect(listed[0]?.displayName).toBe("Sam");
  });

  it("does not let a concurrent cold read wipe a just-written record (cache stampede)", async () => {
    const dir = await mkdtemp(join(tmpdir(), "envoymesh-trust-race-"));
    dirs.push(dir);
    const store = createLocalTrustStore(dir);

    // Kick a cold list (cache miss → disk read of missing file) without
    // awaiting it, then write. The slow empty read must not overwrite the
    // in-memory snapshot the write just published.
    const coldList = store.listTrustRecords();
    await store.setTrustRecord({
      peerOwnerId: "envoy:owner:alex",
      level: "direct",
      displayName: "Alex",
    });
    await coldList;
    const listed = await store.listTrustRecords();
    expect(listed.map((r) => r.peerOwnerId)).toEqual(["envoy:owner:alex"]);
  });
});

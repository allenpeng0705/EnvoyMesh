import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDiscoverySeedStore } from "../src/discovery-seed-store.js";

let profileDir: string;

beforeEach(async () => {
  profileDir = await mkdtemp(join(tmpdir(), "envoymesh-discovery-seeds-"));
});

afterEach(async () => {
  await rm(profileDir, { recursive: true, force: true });
});

describe("discovery seed store", () => {
  it("upserts and deduplicates seed addresses", async () => {
    const store = createDiscoverySeedStore(profileDir);
    const t0 = new Date(Date.now() - 10 * 60_000).toISOString();
    const t1 = new Date(Date.now() - 5 * 60_000).toISOString();
    const t2 = new Date(Date.now() - 7 * 60_000).toISOString();
    await store.upsertSuccess(" /ip4/1.1.1.1/tcp/4001/p2p/peer-a ", "manual-bootstrap", t0);
    await store.upsertSuccess("/ip4/1.1.1.1/tcp/4001/p2p/peer-a", "bootstrap-probe", t1);
    await store.upsertSuccess("/ip4/2.2.2.2/tcp/4001/p2p/peer-b", "peer.discovery", t2);

    const records = await store.listSeedRecords();
    expect(records).toHaveLength(2);
    expect(records[0]).toMatchObject({
      addr: "/ip4/1.1.1.1/tcp/4001/p2p/peer-a",
      source: "bootstrap-probe",
      lastSuccessAt: t1,
    });
    expect(records[1].addr).toBe("/ip4/2.2.2.2/tcp/4001/p2p/peer-b");
  });

  it("coalesces repeated seed touches within 15 minutes", async () => {
    const store = createDiscoverySeedStore(profileDir);
    const path = join(profileDir, "discovery-seeds.json");
    const t0 = new Date(Date.now() - 10 * 60_000).toISOString();
    await store.upsertSuccess(
      "/ip4/1.1.1.1/tcp/4001/p2p/peer-a",
      "peer.discovery",
      t0,
    );
    const before = await readFile(path, "utf8");
    await store.upsertSuccess(
      "/ip4/1.1.1.1/tcp/4001/p2p/peer-a",
      "peer.discovery",
      new Date(Date.now() - 5 * 60_000).toISOString(),
    );
    const after = await readFile(path, "utf8");
    expect(after).toBe(before);
    expect(JSON.parse(after).records[0].lastSuccessAt).toBe(t0);
  });

  it("ignores empty addresses in batch upsert", async () => {
    const store = createDiscoverySeedStore(profileDir);
    await store.upsertMany(["", "   ", "/ip4/3.3.3.3/tcp/4001/p2p/peer-c"], "peer.discovery");
    const addrs = await store.listSeedAddrs();
    expect(addrs).toEqual(["/ip4/3.3.3.3/tcp/4001/p2p/peer-c"]);
  });

  it("batch upsertMany persists every address in one update", async () => {
    const store = createDiscoverySeedStore(profileDir);
    await store.upsertMany(
      [
        "/ip4/10.0.0.1/tcp/4001/p2p/p-1",
        "/ip4/10.0.0.2/tcp/4001/p2p/p-2",
        "/ip4/10.0.0.3/tcp/4001/p2p/p-3",
      ],
      "peer.discovery",
    );
    const addrs = await store.listSeedAddrs();
    expect(addrs).toHaveLength(3);
    expect(new Set(addrs).size).toBe(3);
  });

  it("recovers from corrupt discovery-seeds.json and writes a backup", async () => {
    await writeFile(
      join(profileDir, "discovery-seeds.json"),
      '{"version":"0.1","records":[{"addr":"/ip4/x","source":"manual-bootstrap","lastSuccessAt":"2026-04-01T00:00:00.000Z"}]}\n]\n}',
      "utf8",
    );
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const store = createDiscoverySeedStore(profileDir);
    await store.upsertSuccess("/ip4/9.9.9.9/tcp/4001/p2p/peer-recover", "peer.discovery");

    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
    expect(await store.listSeedAddrs()).toEqual(["/ip4/9.9.9.9/tcp/4001/p2p/peer-recover"]);
    const raw = JSON.parse(await readFile(join(profileDir, "discovery-seeds.json"), "utf8"));
    expect(raw.records.some((r: { addr: string }) => r.addr === "/ip4/9.9.9.9/tcp/4001/p2p/peer-recover")).toBe(true);

    const files = await readdir(profileDir);
    expect(files.some((f) => f.startsWith("discovery-seeds.json.corrupt.") && f.endsWith(".bak"))).toBe(true);
  });

  it("serializes concurrent upserts so every distinct addr is persisted", async () => {
    const store = createDiscoverySeedStore(profileDir);
    await Promise.all(
      Array.from({ length: 24 }, (_, i) =>
        store.upsertSuccess(
          `/ip4/10.0.${Math.floor(i / 16)}.${i % 256}/tcp/4001/p2p/p-${i}`,
          "peer.discovery",
          new Date(Date.now() - (24 - i) * 60_000).toISOString(),
        ),
      ),
    );
    const addrs = await store.listSeedAddrs();
    expect(addrs).toHaveLength(24);
    expect(new Set(addrs).size).toBe(24);
  });

  it("drops seeds not refreshed within 7 days", async () => {
    const stale = new Date(Date.now() - 8 * 24 * 60 * 60_000).toISOString();
    const fresh = new Date(Date.now() - 60_000).toISOString();
    await writeFile(
      join(profileDir, "discovery-seeds.json"),
      JSON.stringify({
        version: "0.1",
        records: [
          { addr: "/ip4/5.5.5.5/tcp/4001/p2p/stale", source: "relay-peers", lastSuccessAt: stale },
          { addr: "/ip4/6.6.6.6/tcp/4001/p2p/fresh", source: "relay-peers", lastSuccessAt: fresh },
        ],
      }),
      "utf8",
    );

    const store = createDiscoverySeedStore(profileDir);
    expect(await store.listSeedAddrs()).toEqual(["/ip4/6.6.6.6/tcp/4001/p2p/fresh"]);
  });

  it("re-seeing a stale addr via upsertMany revives it with a fresh timestamp", async () => {
    const stale = new Date(Date.now() - 8 * 24 * 60 * 60_000).toISOString();
    await writeFile(
      join(profileDir, "discovery-seeds.json"),
      JSON.stringify({
        version: "0.1",
        records: [{ addr: "/ip4/7.7.7.7/tcp/4001/p2p/revived", source: "relay-peers", lastSuccessAt: stale }],
      }),
      "utf8",
    );

    const store = createDiscoverySeedStore(profileDir);
    await store.upsertMany(["/ip4/7.7.7.7/tcp/4001/p2p/revived"], "relay-peers");
    const records = await store.listSeedRecords();
    expect(records).toHaveLength(1);
    expect(Date.now() - Date.parse(records[0]!.lastSuccessAt)).toBeLessThan(60_000);
  });

  it("upsertSuccess stamps lastDialSuccessAt; upsertMany only refreshes last seen", async () => {
    const store = createDiscoverySeedStore(profileDir);
    await store.upsertMany(["/ip4/8.8.8.8/tcp/4001/p2p/seen"], "capability-topic");
    let records = await store.listSeedRecords();
    expect(records[0]!.lastDialSuccessAt).toBeUndefined();

    // Different source so the 15-minute touch-coalesce does not skip the write.
    await store.upsertSuccess("/ip4/8.8.8.8/tcp/4001/p2p/seen", "bootstrap-probe");
    records = await store.listSeedRecords();
    expect(records[0]!.lastDialSuccessAt).toBeDefined();
  });
});

/**
 * The Coding heartbeat/schedule ticker's lifecycle.
 *
 * Why this test exists: the ticker was armed in the constructor's store-init
 * `.then` and **never cleared** — `stopNode` had no matching teardown, so the
 * 60s interval kept firing `tickCodingHeartbeats`/`tickCodingSchedules` on a
 * stopped node, and any future re-arm would have compounded a second interval
 * on top. The assertions mirror `memory-prune-timer.test.ts`:
 *
 *   1. the armed interval is **unref'd** housekeeping,
 *   2. `_stopCodingTicker()` `clearInterval`s the exact handle (idempotent),
 *   3. the re-arm guard refuses a second interval, and
 *   4. the callback never fires scheduled work while the node is not
 *      "running" — the constructor arms before `startNode`.
 */

import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createLocalPeerDirectoryStore, createLocalTrustStore } from "@envoymesh/local-store";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NodeServiceImpl } from "../src/node-service-impl.js";
import type { CodingScheduleStore } from "../src/coding-schedule-store.js";

const TICK_INTERVAL_MS = 60_000;
const dirs: string[] = [];

afterEach(async () => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  await Promise.all(
    dirs.splice(0).map((d) => rm(d, { recursive: true, force: true }).catch(() => undefined)),
  );
});

const field = (svc: NodeServiceImpl, name: string): unknown =>
  (svc as unknown as Record<string, unknown>)[name];

/** A kernel with a profile dir, so the coding stores (and ticker) arm. */
async function kernelWithProfile(): Promise<NodeServiceImpl> {
  const dir = await mkdtemp(join(tmpdir(), "coding-ticker-"));
  dirs.push(dir);
  return new NodeServiceImpl(
    undefined,
    createLocalTrustStore(dir),
    createLocalPeerDirectoryStore(dir),
    undefined, // no human profile store
    dir, // profile directory — the ticker guards on this existing
    undefined, // no NodeProfile
  );
}

/** Wait for the constructor's async store-init to arm the ticker. */
async function awaitConstructorArm(svc: NodeServiceImpl): Promise<void> {
  await vi.waitFor(() => {
    expect(field(svc, "_codingHeartbeatTimer")).toBeTruthy();
  });
}

const arm = (svc: NodeServiceImpl): void =>
  (svc as unknown as { _startCodingTicker(): void })._startCodingTicker.call(svc);
const stop = (svc: NodeServiceImpl): void =>
  (svc as unknown as { _stopCodingTicker(): void })._stopCodingTicker.call(svc);

describe("the Coding heartbeat/schedule ticker", () => {
  it("arms unref'd, and the re-arm guard keeps the same handle", async () => {
    const svc = await kernelWithProfile();
    await awaitConstructorArm(svc);

    const timer = field(svc, "_codingHeartbeatTimer") as
      | (ReturnType<typeof setInterval> & { hasRef?: () => boolean })
      | null;
    // `hasRef() === false` is the direct proof of `unref()` — a ref'd
    // interval keeps Node's event loop alive by itself.
    expect(timer?.hasRef?.(), "the ticker must be unref'd").toBe(false);

    arm(svc); // what `startNode()` does while the constructor's timer is armed
    expect(
      field(svc, "_codingHeartbeatTimer"),
      "the guard refuses a second arm (same handle, no new interval)",
    ).toBe(timer);

    stop(svc);
  });

  it("stop clears the exact handle it armed, and is idempotent", async () => {
    const svc = await kernelWithProfile();
    await awaitConstructorArm(svc);
    const timer = field(svc, "_codingHeartbeatTimer") as ReturnType<typeof setInterval>;

    const clearSpy = vi.spyOn(globalThis, "clearInterval");
    stop(svc);

    expect(clearSpy, "the armed handle is actually cleared").toHaveBeenCalledWith(timer);
    expect(field(svc, "_codingHeartbeatTimer")).toBeNull();

    clearSpy.mockClear();
    stop(svc);
    expect(clearSpy, "a second stop is a no-op").not.toHaveBeenCalled();
  });

  it("re-arms at most one interval across a stop/start cycle", async () => {
    const setSpy = vi.spyOn(globalThis, "setInterval");
    const svc = await kernelWithProfile();
    await awaitConstructorArm(svc);
    const tickerArms = (): number =>
      setSpy.mock.calls.filter((c) => c[1] === TICK_INTERVAL_MS).length;

    expect(tickerArms(), "the constructor arms one interval").toBe(1);
    arm(svc); // `startNode()` while already armed
    expect(tickerArms(), "the guard refuses a second arm").toBe(1);

    stop(svc); // `stopNode()`
    arm(svc); // the next `startNode()`
    expect(tickerArms(), "a stop/start cycle re-arms exactly once more").toBe(2);
    expect(field(svc, "_codingHeartbeatTimer"), "and leaves one live handle").not.toBeNull();

    stop(svc);
  });

  it("never ticks while the node is not running", async () => {
    const svc = await kernelWithProfile();
    await awaitConstructorArm(svc);
    // Replace the constructor-armed real interval with a fake one.
    stop(svc);
    vi.useFakeTimers();

    const heartbeatTick = vi.spyOn(svc, "tickCodingHeartbeats").mockResolvedValue(undefined);
    const scheduleTick = vi.spyOn(svc, "tickCodingSchedules").mockResolvedValue(undefined);

    expect(field(svc, "_nodeStatus"), "a fresh kernel is not running").not.toBe("running");
    arm(svc);
    await vi.advanceTimersByTimeAsync(TICK_INTERVAL_MS * 2);
    expect(heartbeatTick, "no ticks before the node runs").not.toHaveBeenCalled();
    expect(scheduleTick, "no ticks before the node runs").not.toHaveBeenCalled();

    (svc as unknown as { _nodeStatus: string })._nodeStatus = "running";
    await vi.advanceTimersByTimeAsync(TICK_INTERVAL_MS);
    expect(heartbeatTick, "ticks once the node is running").toHaveBeenCalledTimes(1);
    expect(scheduleTick, "ticks once the node is running").toHaveBeenCalledTimes(1);

    stop(svc);
  });

  it("a forced run while already firing is recorded as a skip, not an error", async () => {
    const svc = await kernelWithProfile();
    await awaitConstructorArm(svc);
    stop(svc);

    const row = await svc.createCodingSchedule({
      name: "busy",
      cron: "* * * * *",
      prompt: "hi",
      cwd: "/tmp/proj",
      harness: "pi",
      enabled: true,
    });
    // Simulate a previous run still in flight.
    (svc as unknown as { _codingScheduleFiring: Set<string> })._codingScheduleFiring.add(row.id);

    const fired = await svc.runCodingScheduleNow(row.id);
    expect(fired.lastSkip).toBe("already_firing");
    expect(fired.lastSkipAt).toBeTruthy();
    expect(fired.lastError, "a skip must not clobber lastError").toBeUndefined();
  });

  it("retries store init after a transient failure instead of disabling scheduling", async () => {
    const svc = await kernelWithProfile();
    await awaitConstructorArm(svc);
    stop(svc);

    const store = field(svc, "_codingScheduleStore") as CodingScheduleStore;
    const init = vi
      .spyOn(store, "init")
      .mockRejectedValueOnce(new Error("transient_fs_busy"));
    // Drop the constructor's successful init so the next ensure re-runs init.
    (svc as unknown as { _codingScheduleReady: Promise<void> | null })._codingScheduleReady = null;

    await expect(svc.listCodingSchedules()).rejects.toThrow("transient_fs_busy");
    // The failed init is not cached — the next call re-runs init and recovers.
    await expect(svc.listCodingSchedules()).resolves.toEqual([]);
    expect(init).toHaveBeenCalledTimes(2);
  });

  it("a fire resolves even when a store write fails mid-flight", async () => {
    const svc = await kernelWithProfile();
    await awaitConstructorArm(svc);
    stop(svc);

    const row = await svc.createCodingSchedule({
      name: "doomed",
      cron: "* * * * *",
      prompt: "hi",
      cwd: "/tmp/proj",
      harness: "pi",
      enabled: true,
    });
    const store = field(svc, "_codingScheduleStore") as CodingScheduleStore;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    // The first store touch inside the fire (the skip path) blows up — the
    // never-reject wrapper must catch, warn, and resolve: ticker-fired calls
    // are `void`-ed, so a rejection is unhandled. It must NOT re-record the
    // fire — that would consume a run and mislabel the skip as an error.
    vi.spyOn(store, "recordSkip").mockRejectedValue(new Error("disk_full"));
    (svc as unknown as { _codingScheduleFiring: Set<string> })._codingScheduleFiring.add(row.id);

    const fired = await svc.runCodingScheduleNow(row.id);
    expect(fired.id).toBe(row.id);
    expect(fired.runCount, "a failed skip-record must not consume a run").toBe(0);
    expect(fired.lastError, "and must not mislabel the skip as an error").toBeUndefined();
    expect(warn, "the wrapper logs the unexpected failure").toHaveBeenCalledWith(
      expect.stringContaining(`[coding-schedule] fire id=${row.id}`),
    );
  });
});

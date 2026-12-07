/**
 * Coverage for `EnvoyMesh.eagerConnectToRelays`.
 *
 * Includes the abort-on-timeout regression: previously the per-relay
 * timeout was a `Promise.race` loser — the abandoned `node.dial()` kept
 * running up to the full libp2p dial timeout, holding a dial-queue slot
 * that priority peer dials had to wait behind. The dial is now cancelled
 * via AbortSignal, which these tests assert directly.
 */
import { describe, expect, it, vi } from "vitest";
import { EnvoyMesh } from "../src/index.js";

const CN_ADDR =
  "/ip4/47.93.11.212/tcp/4001/p2p/12D3KooWLNR4WYWHBswe8ux5zWsy6cuGywnYPJbdbaAbbpmJMjbo";
const US_ADDR =
  "/ip4/47.251.91.97/tcp/4001/p2p/12D3KooWAWiVSpsCjpjauz83ijLugxwScRJi89N4PA1VQ1Czsncb";

type DialFn = (addr: unknown, opts?: { signal?: AbortSignal }) => Promise<unknown>;

function makeMeshWithDial(dial: DialFn): EnvoyMesh {
  const mesh = new EnvoyMesh({ enableRelay: true, enableP2pDebug: false });
  (mesh as unknown as { node: unknown }).node = { dial };
  return mesh;
}

describe("eagerConnectToRelays", () => {
  it("fails with mesh-not-started before start()", async () => {
    const mesh = new EnvoyMesh({ enableRelay: true, enableP2pDebug: false });
    await expect(mesh.eagerConnectToRelays([CN_ADDR])).resolves.toEqual({
      attempted: 0,
      connected: 0,
      failed: 0,
      failures: ["mesh-not-started"],
    });
  });

  it("connects to every relay and passes an AbortSignal with each dial", async () => {
    const dial = vi.fn<DialFn>(async () => ({ id: "conn" }));
    const mesh = makeMeshWithDial(dial);

    const result = await mesh.eagerConnectToRelays([CN_ADDR, US_ADDR]);

    expect(result).toEqual({ attempted: 2, connected: 2, failed: 0, failures: [] });
    expect(dial).toHaveBeenCalledTimes(2);
    const dialedAddrs = dial.mock.calls.map((c) => String(c[0]));
    expect(dialedAddrs).toEqual([CN_ADDR, US_ADDR]);
    for (const call of dial.mock.calls) {
      expect(call[1]?.signal).toBeInstanceOf(AbortSignal);
    }
  });

  it("reports per-relay failures without aborting the rest", async () => {
    const dial = vi.fn<DialFn>(async (addr) => {
      if (String(addr) === US_ADDR) {
        throw new Error("connection refused");
      }
      return { id: "conn" };
    });
    const mesh = makeMeshWithDial(dial);

    const result = await mesh.eagerConnectToRelays([CN_ADDR, US_ADDR]);

    expect(result.attempted).toBe(2);
    expect(result.connected).toBe(1);
    expect(result.failed).toBe(1);
    expect(result.failures).toEqual([`${US_ADDR}: connection refused`]);
  });

  it("times out a hung dial, aborts the underlying dial, and normalizes the error", async () => {
    const seenSignals: Array<AbortSignal | undefined> = [];
    const dial = vi.fn<DialFn>(
      (_addr, opts) =>
        new Promise((_resolve, reject) => {
          seenSignals.push(opts?.signal);
          opts?.signal?.addEventListener("abort", () => reject(new Error("dial aborted by signal")));
        }),
    );
    const mesh = makeMeshWithDial(dial);

    const result = await mesh.eagerConnectToRelays([CN_ADDR], { timeoutMs: 50 });

    expect(result.connected).toBe(0);
    expect(result.failed).toBe(1);
    expect(result.failures).toEqual([`${CN_ADDR}: relay-dial-timeout`]);
    // The leak fix: the underlying dial was actually cancelled, not abandoned.
    expect(seenSignals).toHaveLength(1);
    expect(seenSignals[0]?.aborted).toBe(true);
  });

  it("handles an empty relay list", async () => {
    const mesh = makeMeshWithDial(vi.fn<DialFn>(async () => ({ id: "conn" })));
    await expect(mesh.eagerConnectToRelays([])).resolves.toEqual({
      attempted: 0,
      connected: 0,
      failed: 0,
      failures: [],
    });
  });
});

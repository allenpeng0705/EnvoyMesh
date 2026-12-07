/**
 * Phase 64D — reclaim concurrency guard: a double-clicked reclaim must not
 * start a second reconcile loop racing on a fresh recovery epoch.
 */
import { describe, expect, it } from "vitest";
import { chainReclaimAssignerViaRuntime } from "../src/node-service-chain-ownership.js";

describe("chainReclaimAssignerViaRuntime — concurrency guard", () => {
  it("rejects a second reclaim while reconcile is already running", async () => {
    const side = { reconcileRunning: new Set<string>(["chain_busy"]) };
    const host = {
      _chainOrchestrationContext: () => ({ getChainSideState: () => side }),
    };
    const result = await chainReclaimAssignerViaRuntime(host, {
      chainId: "chain_busy",
    });
    expect(result).toEqual({
      ok: false,
      chainId: "chain_busy",
      reason: "reclaim_in_progress",
    });
  });

  it("passes the guard when no reconcile is running (normal not_delegated path)", async () => {
    const side = {
      reconcileRunning: new Set<string>(),
      remoteOwnership: new Map(),
    };
    const host = {
      _chainOrchestrationContext: () => ({ getChainSideState: () => side }),
      _mesh: undefined,
      _reachableMesh: () => undefined,
      _delegatedChainStore: { listActive: () => [], get: () => undefined },
    };
    const result = await chainReclaimAssignerViaRuntime(host, {
      chainId: "chain_unknown",
    });
    expect(result).toEqual({
      ok: false,
      chainId: "chain_unknown",
      reason: "not_delegated",
    });
  });
});

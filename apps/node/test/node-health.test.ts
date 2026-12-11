import { describe, expect, it } from "vitest";
import { createInitialNodeHealthState, evaluateNodeHealth } from "../src/node-health.js";

const now = Date.parse("2026-05-12T12:00:00.000Z");
const startedAtMs = now - 120_000;

describe("node health", () => {
  it("reports healthy node state without repair actions", () => {
    const result = evaluateNodeHealth({
      now: () => now,
      startedAtMs,
      meshStarted: true,
      listenAddrs: ["/ip4/127.0.0.1/tcp/4001/p2p/node-a"],
      relayPeerCount: 1,
      eventLoopLagMs: 5,
      rssBytes: 256 * 1024 * 1024,
      recentFatalErrors: [],
      previous: createInitialNodeHealthState(),
    });

    expect(result.snapshot.status).toBe("healthy");
    expect(result.snapshot.actions).toEqual(["none"]);
    expect(result.snapshot.uptimeMs).toBe(120_000);
    expect(result.state.counters.healthChecks).toBe(1);
  });

  it("requests libp2p restart when mesh is stopped", () => {
    const result = evaluateNodeHealth({
      now: () => now,
      startedAtMs,
      meshStarted: false,
      listenAddrs: [],
      relayPeerCount: 0,
      recentFatalErrors: [],
      previous: createInitialNodeHealthState(),
    });

    expect(result.snapshot.status).toBe("unhealthy");
    expect(result.snapshot.actions).toContain("restart-libp2p");
    expect(result.state.counters.restartRequested).toBe(1);
  });

  it("requests libp2p restart when listeners are missing", () => {
    const result = evaluateNodeHealth({
      now: () => now,
      startedAtMs,
      meshStarted: true,
      listenAddrs: [],
      relayPeerCount: 0,
      recentFatalErrors: [],
      previous: createInitialNodeHealthState(),
    });

    expect(result.snapshot.status).toBe("unhealthy");
    expect(result.snapshot.actions).toContain("restart-libp2p");
  });

  it("degrades without libp2p restart when event-loop lag is too high", () => {
    const result = evaluateNodeHealth({
      now: () => now,
      startedAtMs,
      meshStarted: true,
      listenAddrs: ["/ip4/127.0.0.1/tcp/4001/p2p/node-a"],
      relayPeerCount: 0,
      eventLoopLagMs: 2_500,
      recentFatalErrors: [],
      previous: createInitialNodeHealthState(),
      exitOnSustainedLag: false,
    });

    expect(result.snapshot.status).toBe("degraded");
    expect(result.snapshot.actions).not.toContain("restart-libp2p");
    expect(result.snapshot.actions).toEqual(["none"]);
    expect(result.snapshot.reasons.some((r) => r.includes("event loop lag"))).toBe(true);
    expect(result.state.consecutiveHighLag).toBe(1);
  });

  it("exits for supervisor on sustained lag when guardian enabled", () => {
    const previous = {
      ...createInitialNodeHealthState(),
      consecutiveHighLag: 2,
    };
    const result = evaluateNodeHealth({
      now: () => now,
      startedAtMs,
      meshStarted: true,
      listenAddrs: ["/ip4/127.0.0.1/tcp/4001/p2p/node-a"],
      relayPeerCount: 0,
      eventLoopLagMs: 2_500,
      recentFatalErrors: [],
      previous,
      exitOnSustainedLag: true,
    });

    expect(result.snapshot.status).toBe("critical");
    expect(result.snapshot.actions).toContain("exit-for-supervisor");
    expect(result.state.consecutiveHighLag).toBe(3);
  });

  it("exits for supervisor when memory is too high", () => {
    const result = evaluateNodeHealth({
      now: () => now,
      startedAtMs,
      meshStarted: true,
      listenAddrs: ["/ip4/127.0.0.1/tcp/4001/p2p/node-a"],
      relayPeerCount: 0,
      rssBytes: 2_500 * 1024 * 1024,
      maxRssBytesOverride: 1, // set threshold to 1 byte so 2.5 GB triggers critical
      recentFatalErrors: [],
      previous: createInitialNodeHealthState(),
    });

    expect(result.snapshot.status).toBe("critical");
    expect(result.snapshot.actions).toContain("exit-for-supervisor");
    expect(result.state.counters.exitRequested).toBe(1);
  });

  it("exits for supervisor after repeated fatal errors", () => {
    const result = evaluateNodeHealth({
      now: () => now,
      startedAtMs,
      meshStarted: true,
      listenAddrs: ["/ip4/127.0.0.1/tcp/4001/p2p/node-a"],
      relayPeerCount: 0,
      recentFatalErrors: [
        { at: now - 1_000, message: "uncaughtException: one" },
        { at: now - 2_000, message: "unhandledRejection: two" },
        { at: now - 3_000, message: "uncaughtException: three" },
      ],
      previous: createInitialNodeHealthState(),
    });

    expect(result.snapshot.status).toBe("critical");
    expect(result.snapshot.actions).toContain("exit-for-supervisor");
    expect(result.snapshot.recentFatalErrorCount).toBe(3);
  });

  it("escalates repeated restart requests to supervisor exit", () => {
    const previous = {
      ...createInitialNodeHealthState(),
      consecutiveRestartRequests: 2,
    };
    const result = evaluateNodeHealth({
      now: () => now,
      startedAtMs,
      meshStarted: true,
      listenAddrs: [],
      relayPeerCount: 0,
      recentFatalErrors: [],
      previous,
    });

    expect(result.snapshot.status).toBe("critical");
    expect(result.snapshot.actions).toContain("restart-libp2p");
    expect(result.snapshot.actions).toContain("exit-for-supervisor");
  });

  it("keeps relay clients up after repeated libp2p restart requests", () => {
    const previous = {
      ...createInitialNodeHealthState(),
      consecutiveRestartRequests: 2,
    };
    const result = evaluateNodeHealth({
      now: () => now,
      startedAtMs,
      meshStarted: true,
      listenAddrs: [],
      relayPeerCount: 0,
      recentFatalErrors: [],
      previous,
      relayClientOnly: true,
    });

    expect(result.snapshot.status).toBe("unhealthy");
    expect(result.snapshot.actions).toContain("restart-libp2p");
    expect(result.snapshot.actions).not.toContain("exit-for-supervisor");
  });

  it("does not restart libp2p when mesh start is deferred for first-run setup", () => {
    const result = evaluateNodeHealth({
      now: () => now,
      startedAtMs,
      meshStarted: false,
      listenAddrs: [],
      relayPeerCount: 0,
      recentFatalErrors: [],
      previous: createInitialNodeHealthState(),
      meshStartDeferred: true,
    });

    // The CLI registers a deferred mesh start that fires after the UI
    // completes first-run setup. Restarting from this codepath races the
    // deferred start and either no-ops or starts a mesh with empty options.
    expect(result.snapshot.status).toBe("degraded");
    expect(result.snapshot.actions).not.toContain("restart-libp2p");
    expect(result.snapshot.actions).toEqual(["none"]);
    expect(result.snapshot.reasons.some((r) => r.includes("deferred"))).toBe(true);
  });

  it("keeps the restart counter at zero across deferred cycles", () => {
    // First few ticks are deferred — counter must not accumulate, otherwise
    // once setup finally completes and mesh genuinely goes unhealthy,
    // exit-for-supervisor fires prematurely.
    let state = createInitialNodeHealthState();
    for (let i = 0; i < 5; i++) {
      const result = evaluateNodeHealth({
        now: () => now,
        startedAtMs,
        meshStarted: false,
        listenAddrs: [],
        relayPeerCount: 0,
        recentFatalErrors: [],
        previous: state,
        meshStartDeferred: true,
      });
      state = result.state;
    }
    expect(state.consecutiveRestartRequests).toBe(0);
    expect(state.counters.restartRequested).toBe(0);
  });
  it("ignores fatal errors outside the 5-minute window", () => {
    // Multi-hour uptime must not accumulate ancient fatals into an exit.
    const result = evaluateNodeHealth({
      now: () => now,
      startedAtMs,
      meshStarted: true,
      listenAddrs: ["/ip4/127.0.0.1/tcp/4001/p2p/node-a"],
      relayPeerCount: 1,
      recentFatalErrors: [
        { at: now - 6 * 60_000, message: "unhandledRejection: stale-1" },
        { at: now - 7 * 60_000, message: "unhandledRejection: stale-2" },
        { at: now - 8 * 60_000, message: "unhandledRejection: stale-3" },
        { at: now - 30_000, message: "unhandledRejection: recent-only" },
      ],
      previous: createInitialNodeHealthState(),
    });
    expect(result.snapshot.recentFatalErrorCount).toBe(1);
    expect(result.snapshot.actions).not.toContain("exit-for-supervisor");
    expect(result.snapshot.status).not.toBe("critical");
  });

  it("does not exit on a single brief lag spike (dial storm)", () => {
    // dialQueue storms showed lag≈0 most samples; when lag does spike once,
    // one tick must not kill the node.
    const result = evaluateNodeHealth({
      now: () => now,
      startedAtMs,
      meshStarted: true,
      listenAddrs: ["/ip4/127.0.0.1/tcp/4001/p2p/node-a"],
      relayPeerCount: 1,
      recentFatalErrors: [],
      previous: createInitialNodeHealthState(),
      eventLoopLagMs: 5_000,
      exitOnSustainedLag: true,
    });
    expect(result.snapshot.actions).not.toContain("exit-for-supervisor");
    expect(result.state.consecutiveHighLag).toBe(1);
  });
});

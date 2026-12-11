import { describe, expect, it } from "vitest";
import {
  isSoftExtAgentInstallError,
  shouldRecordAsNodeFatal,
} from "../src/node-fatal-policy.js";
import {
  createInitialNodeHealthState,
  evaluateNodeHealth,
} from "../src/node-health.js";

describe("node-fatal-policy (7×24 soft filter)", () => {
  it("treats missing Claude agent SDK as a soft install gap", () => {
    expect(
      isSoftExtAgentInstallError(
        "@anthropic-ai/claude-agent-sdk is not installed",
      ),
    ).toBe(true);
    expect(
      isSoftExtAgentInstallError(
        "claudecode backend: @anthropic-ai/claude-agent-sdk is not installed",
      ),
    ).toBe(true);
    expect(
      shouldRecordAsNodeFatal(
        new Error(
          "claudecode backend: @anthropic-ai/claude-agent-sdk is not installed",
        ),
      ),
    ).toBe(false);
  });

  it("still records real crashes as fatal", () => {
    expect(isSoftExtAgentInstallError("uncaughtException: boom")).toBe(false);
    expect(shouldRecordAsNodeFatal(new Error("ECONNRESET"))).toBe(true);
    expect(shouldRecordAsNodeFatal("TypeError: Cannot read properties")).toBe(
      true,
    );
  });

  it("does not exit for supervisor when soft gaps are filtered out of the budget", () => {
    // Regression: before the soft filter, three Claude SDK rejections in
    // 5 minutes → exit(2) → Tauri respawn → Social reconnect loop.
    const now = Date.now();
    const soft = [
      {
        at: now - 1_000,
        message:
          "unhandledRejection: claudecode backend: @anthropic-ai/claude-agent-sdk is not installed",
      },
      {
        at: now - 2_000,
        message:
          "unhandledRejection: @anthropic-ai/claude-agent-sdk is not installed",
      },
      {
        at: now - 3_000,
        message:
          "uncaughtException: claudecode backend: @anthropic-ai/claude-agent-sdk is not installed",
      },
    ];
    const recorded = soft.filter((e) =>
      shouldRecordAsNodeFatal(e.message.replace(/^[^:]+:\s*/, "")),
    );
    expect(recorded).toEqual([]);

    const result = evaluateNodeHealth({
      now: () => now,
      startedAtMs: now - 60_000,
      meshStarted: true,
      listenAddrs: ["/ip4/127.0.0.1/tcp/4001/p2p/node-a"],
      relayPeerCount: 1,
      recentFatalErrors: recorded,
      previous: createInitialNodeHealthState(),
    });
    expect(result.snapshot.actions).not.toContain("exit-for-supervisor");
    expect(result.snapshot.status).toBe("healthy");
  });

  it("still exits when three real fatals land in the window", () => {
    const now = Date.now();
    const fatals = [
      { at: now - 1_000, message: "unhandledRejection: boom-1" },
      { at: now - 2_000, message: "uncaughtException: boom-2" },
      { at: now - 3_000, message: "unhandledRejection: boom-3" },
    ];
    expect(fatals.every((e) => shouldRecordAsNodeFatal(e.message))).toBe(true);

    const result = evaluateNodeHealth({
      now: () => now,
      startedAtMs: now - 60_000,
      meshStarted: true,
      listenAddrs: ["/ip4/127.0.0.1/tcp/4001/p2p/node-a"],
      relayPeerCount: 1,
      recentFatalErrors: fatals,
      previous: createInitialNodeHealthState(),
    });
    expect(result.snapshot.actions).toContain("exit-for-supervisor");
    expect(result.snapshot.status).toBe("critical");
  });
});

import { describe, expect, it } from "vitest";
import { ClaudeCodeBackend } from "../src/claudecode-backend.js";

async function flushMicrotasks(): Promise<void> {
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
}

describe("ClaudeCodeBackend lazy SDK load (7×24)", () => {
  it("construct + probe + start never emit unhandledRejection", async () => {
    const rejections: unknown[] = [];
    const onUnhandled = (reason: unknown) => {
      rejections.push(reason);
    };
    process.on("unhandledRejection", onUnhandled);
    try {
      // Use the concrete class — factory returns ExtAgentBackend where
      // probe/start are optional / absent on the interface.
      const backend = new ClaudeCodeBackend({
        authReady: async () => true,
      });
      // Constructor must not start a floating rejected import.
      await flushMicrotasks();
      expect(rejections).toEqual([]);

      const ok = await backend.probe();
      expect(typeof ok).toBe("boolean");
      await flushMicrotasks();
      expect(rejections).toEqual([]);

      await expect(backend.start()).resolves.toBeUndefined();
      await flushMicrotasks();
      expect(rejections).toEqual([]);

      // When SDK is absent, ask() must reject as a normal Error (handled).
      // When SDK is present in the workspace, skip the live round-trip.
      if (!ok) {
        await expect(backend.ask("hello", "session-test")).rejects.toThrow(
          /claude-agent-sdk|claudecode/,
        );
        await flushMicrotasks();
        expect(rejections).toEqual([]);
      }
    } finally {
      process.off("unhandledRejection", onUnhandled);
    }
  });

  it("probe promise is safe if not awaited immediately", async () => {
    const rejections: unknown[] = [];
    const onUnhandled = (reason: unknown) => {
      rejections.push(reason);
    };
    process.on("unhandledRejection", onUnhandled);
    try {
      const backend = new ClaudeCodeBackend({
        authReady: async () => true,
      });
      const p = backend.probe();
      await flushMicrotasks();
      await p;
      await flushMicrotasks();
      expect(rejections).toEqual([]);
    } finally {
      process.off("unhandledRejection", onUnhandled);
    }
  });

  it("ask() with queryFn override surfaces errors without unhandledRejection", async () => {
    const rejections: unknown[] = [];
    const onUnhandled = (reason: unknown) => {
      rejections.push(reason);
    };
    process.on("unhandledRejection", onUnhandled);
    try {
      const backend = new ClaudeCodeBackend({
        authReady: async () => true,
        queryFn: () => {
          throw new Error("claudecode backend: @anthropic-ai/claude-agent-sdk is not installed");
        },
      });
      await expect(backend.ask("hi", "s1")).rejects.toThrow(/claude-agent-sdk/);
      await flushMicrotasks();
      expect(rejections).toEqual([]);
    } finally {
      process.off("unhandledRejection", onUnhandled);
    }
  });

  it("repeated probe/start under missing SDK stays soft (no rejection storm)", async () => {
    // Mimics Social UI probing Ext Agent repeatedly over hours — must not
    // emit unhandledRejection that would burn the node's fatal budget.
    const rejections: unknown[] = [];
    const onUnhandled = (reason: unknown) => {
      rejections.push(reason);
    };
    process.on("unhandledRejection", onUnhandled);
    try {
      const backend = new ClaudeCodeBackend({
        authReady: async () => true,
      });
      for (let i = 0; i < 5; i++) {
        await backend.probe();
        await backend.start();
        await flushMicrotasks();
      }
      expect(rejections).toEqual([]);
    } finally {
      process.off("unhandledRejection", onUnhandled);
    }
  });
});

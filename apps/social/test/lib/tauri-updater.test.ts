/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DesktopUpdateHandle } from "../../src/lib/tauri-updater.js";

const calls: string[] = [];
const relaunch = vi.fn();
const check = vi.fn();
let updater: typeof import("../../src/lib/tauri-updater.js");
let policy: typeof import("../../src/lib/ws-reconnect-policy.js");
let shell: typeof import("../../src/lib/tauri-shell.js");

vi.mock("@tauri-apps/plugin-process", () => ({ relaunch: () => relaunch() }));
vi.mock("@tauri-apps/plugin-updater", () => ({ check: (options: unknown) => check(options) }));

function updateHandle(overrides: Partial<DesktopUpdateHandle> = {}): DesktopUpdateHandle {
  return {
    version: "9.9.9",
    download: async () => {
      calls.push("download");
    },
    install: async () => {
      calls.push("install");
    },
    ...overrides,
  };
}

function splashShown(): boolean {
  return policy.shouldShowFullConnectingSplash({ isConnected: false, hadConnected: true, offlineMs: 60_000 });
}

beforeEach(async () => {
  // A successful install leaves this module waiting for the relaunch.
  vi.resetModules();
  updater = await import("../../src/lib/tauri-updater.js");
  policy = await import("../../src/lib/ws-reconnect-policy.js");
  shell = await import("../../src/lib/tauri-shell.js");
  calls.length = 0;
  check.mockReset();
  relaunch.mockReset().mockImplementation(async () => {
    calls.push("relaunch");
  });
  (window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = {
    invoke: async (command: string) => {
      calls.push(command);
    },
  };
});

afterEach(() => {
  delete (window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
});

describe("checkDesktopUpdate", () => {
  it("gives up on a check that hangs", async () => {
    check.mockResolvedValue(null);
    expect(await updater.checkDesktopUpdate()).toEqual({ status: "up-to-date" });
    expect(check).toHaveBeenCalledWith({ timeout: 30_000 });
  });

  it("reports a release with no package for this computer", async () => {
    check.mockRejectedValue(
      'None of the fallback platforms `["darwin-x86_64-app", "darwin-x86_64"]` were found in the response `platforms` object',
    );
    expect(await updater.checkDesktopUpdate()).toEqual({ status: "no-package" });
  });

  it("reports updates as unavailable when the build has no endpoint", async () => {
    check.mockRejectedValue("Updater does not have any endpoints set.");
    expect(await updater.checkDesktopUpdate()).toEqual({ status: "unavailable" });
  });

  it("reuses a finished download when the install is retried", async () => {
    const update = {
      version: "9.9.9",
      download: vi.fn(async () => undefined),
      install: vi.fn(async () => {
        throw new Error("no permission");
      }),
      close: vi.fn(async () => undefined),
    };
    check.mockResolvedValueOnce(update).mockResolvedValueOnce(null);
    const result = await updater.checkDesktopUpdate();
    if (result.status !== "available") throw new Error(result.status);
    await updater.installDesktopUpdate(result.update);
    await updater.installDesktopUpdate(result.update);
    expect(update.download).toHaveBeenCalledTimes(1);
    expect(update.install).toHaveBeenCalledTimes(2);

    await updater.checkDesktopUpdate();
    expect(update.close).toHaveBeenCalledTimes(1);
  });
});

describe("installDesktopUpdate", () => {
  it("stops the node only after the download finishes", async () => {
    expect(await updater.installDesktopUpdate(updateHandle())).toEqual({ ok: true });
    expect(calls).toEqual(["download", "stop_node_process", "install", "relaunch"]);
  });

  it("leaves the node running when the download fails", async () => {
    const result = await updater.installDesktopUpdate(
      updateHandle({
        download: async () => {
          throw new Error("offline");
        },
      }),
    );
    expect(result).toEqual({ ok: false, reason: "offline" });
    expect(calls).toEqual([]);
    expect(splashShown()).toBe(true);
  });

  it("keeps the window up and the node stopped while installing", async () => {
    const result = await updater.installDesktopUpdate(
      updateHandle({
        install: async () => {
          expect(splashShown()).toBe(false);
          expect(
            policy.tauriRecoveryDueInMs({
              tauriShell: true,
              isConnected: false,
              hadConnected: true,
              offlineSince: 0,
              alreadyAttempted: false,
            }),
          ).toBeNull();
          expect((await shell.restartTauriNodeProcess()).ok).toBe(false);
          expect((await updater.installDesktopUpdate(updateHandle())).ok).toBe(false);
        },
      }),
    );
    expect(result).toEqual({ ok: true });
    expect(calls).toEqual(["download", "stop_node_process", "relaunch"]);
  });

  it("starts the node again when the install fails", async () => {
    const result = await updater.installDesktopUpdate(
      updateHandle({
        install: async () => {
          throw new Error("no permission");
        },
      }),
    );
    expect(result).toEqual({ ok: false, reason: "no permission" });
    expect(calls).toEqual(["download", "stop_node_process", "restart_node_process"]);
    expect(splashShown()).toBe(true);
  });

  it("does not install when the node cannot be stopped", async () => {
    (window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = {
      invoke: async (command: string) => {
        calls.push(command);
        if (command === "stop_node_process") throw new Error("busy");
      },
    };
    expect(await updater.installDesktopUpdate(updateHandle())).toEqual({ ok: false, reason: "busy" });
    expect(calls).toEqual(["download", "stop_node_process", "restart_node_process"]);
  });
});

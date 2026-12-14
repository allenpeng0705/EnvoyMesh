/**
 * Phase 71C — Strata engine lifecycle tests (download / start / stop /
 * uninstall / cancel). Hermetic: temp profile roots, fake `strata` shell
 * CLIs, and a real HTTP server on an overridden Strata port (18793, so this
 * file never races the runtime tests on 18792) for readiness + borrowed
 * probes. Exec tests use sh scripts and are unix-only.
 */
import { createServer, type Server } from "node:http";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import type { EnvoyLocalStrataConfig, ModelProviderConfig } from "@envoymesh/api";
import type { EnvoyLocalPlatform } from "../src/envoy-local-platform.js";
import { detectEnvoyLocalHardware } from "../src/envoy-local-hw.js";
import {
  getEnvoyLocalStrataCatalogFamily,
  resolveEnvoyLocalStrataLaunchSpec,
} from "../src/envoy-local-strata-catalog.js";

const TEST_PORT = 18793;
const MAC_ARM: EnvoyLocalPlatform = { os: "darwin", arch: "arm64", accel: "metal" };

function expectedLaunchSpec(catalogId: string) {
  const base = getEnvoyLocalStrataCatalogFamily(catalogId);
  if (!base) throw new Error(`missing catalog ${catalogId}`);
  const hw = detectEnvoyLocalHardware(MAC_ARM);
  const spec = resolveEnvoyLocalStrataLaunchSpec(catalogId, base.family, hw);
  if (!spec) throw new Error(`no quant for ${catalogId}`);
  return spec;
}
const itUnix = it.skipIf(process.platform === "win32");

// Must be set before the modules under test load: the port is a module
// constant in @envoymesh/node-core (read once at import time).
const portPrev = process.env.ENVOYMESH_ENVOY_LOCAL_STRATA_PORT;
process.env.ENVOYMESH_ENVOY_LOCAL_STRATA_PORT = String(TEST_PORT);

type EngineModule = typeof import("../src/envoy-local-strata-engine.js");
type RuntimeModule = typeof import("../src/envoy-local-strata-runtime.js");

let engine: EngineModule;
let runtime: RuntimeModule;
let engineRootFor: (typeof import("../src/engine-root.js"))["engineRootFor"];

beforeAll(async () => {
  vi.resetModules();
  engine = await import("../src/envoy-local-strata-engine.js");
  runtime = await import("../src/envoy-local-strata-runtime.js");
  ({ engineRootFor } = await import("../src/engine-root.js"));
});

type RuntimeState = ReturnType<RuntimeModule["createEnvoyLocalStrataRuntimeState"]>;
type RuntimeDeps = Parameters<EngineModule["stopEnvoyLocalStrataViaRuntime"]>[1];

describe("envoy-local-strata-engine", () => {
  let profileDir: string;
  let markDir: string;
  let state: RuntimeState;
  let cfg: EnvoyLocalStrataConfig;
  let mp: ModelProviderConfig | undefined;
  let deps: RuntimeDeps;
  let server: Server | null = null;
  let audit: Array<{ type: string; outcome: string; summary: string }>;
  const temps: string[] = [];

  beforeEach(async () => {
    profileDir = await mkdtemp(join(tmpdir(), "strata-eng-"));
    markDir = await mkdtemp(join(tmpdir(), "strata-mark-"));
    temps.push(profileDir, markDir);
    process.env.STRATA_MARK_DIR = markDir;
    state = runtime.createEnvoyLocalStrataRuntimeState();
    state.platform = MAC_ARM;
    cfg = { enabled: true, downloadRegion: "global" };
    mp = undefined;
    audit = [];
    deps = {
      getProfileDir: () => profileDir,
      loadEnvoyLocalStrataConfig: async () => cfg,
      saveEnvoyLocalStrataConfig: async (patch) => {
        cfg = { ...cfg, ...patch };
      },
      loadModelProviders: async () => mp,
      appendAudit: (event) => {
        audit.push({
          type: event.type,
          outcome: event.outcome,
          summary: event.summary,
        });
      },
    };
  });

  afterEach(async () => {
    state.abort?.abort();
    if (state.launchPromise) {
      // Never let a stuck job eat the hook budget — cancel above should
      // settle it, but a failing test must not cascade into the next one.
      await Promise.race([
        state.launchPromise,
        new Promise((r) => setTimeout(r, 10_000)),
      ]);
    }
    if (server) {
      await new Promise<void>((resolvePromise) =>
        server!.close(() => resolvePromise()),
      );
      server = null;
    }
    delete process.env.STRATA_MARK_DIR;
    for (const dir of temps.splice(0)) {
      await rm(dir, { recursive: true, force: true });
    }
  });

  afterAll(() => {
    if (portPrev === undefined) {
      delete process.env.ENVOYMESH_ENVOY_LOCAL_STRATA_PORT;
    } else {
      process.env.ENVOYMESH_ENVOY_LOCAL_STRATA_PORT = portPrev;
    }
  });

  /**
   * Fake CLI dispatcher: `--version` raw, `models remove`, `--plan`,
   * `--stop`, then falls through to the per-test launch script. Marker
   * files under $STRATA_MARK_DIR record which branches ran.
   */
  function fakeCliBody(launchScript: string, planBytes = 1_048_576): string {
    return `
if [ "$1" = "--version" ]; then echo "strata 0.1.77"; exit 0; fi
if [ "$1" = "models" ]; then touch "$STRATA_MARK_DIR/removed"; echo '{"schema_version":1,"ok":true}'; exit 0; fi
for a in "$@"; do
  case "$a" in
    --plan) echo '{"schema_version":1,"ok":true,"data":{"downloadBytes":${planBytes}}}'; exit 0 ;;
    --stop) touch "$STRATA_MARK_DIR/stopped"; echo '{"schema_version":1,"ok":true}'; exit 0 ;;
  esac
done
echo "$@" > "$STRATA_MARK_DIR/launch-args"
${launchScript}
`;
  }

  const LAUNCH_OK = `
echo '{"schema_version":1,"downloadedBytes":524288,"totalBytes":1048576}'
echo '{"schema_version":1,"ok":true}'
exit 0
`;

  // Background sleep + TERM trap so a cancel actually closes the pipe fast
  // (a foreground `sleep` keeps stdout open after sh dies, delaying close).
  const LAUNCH_SLOW = `
echo '{"schema_version":1,"fraction":0.25}'
sleep 30 &
SLEEP_PID=$!
trap 'kill $SLEEP_PID 2>/dev/null' TERM INT
wait $SLEEP_PID
echo '{"schema_version":1,"ok":true}'
exit 0
`;

  async function plantFakeCli(body: string): Promise<void> {
    const installDir = runtime.envoyLocalStrataInstallDir(
      engineRootFor(profileDir).dir,
    );
    await mkdir(installDir, { recursive: true });
    await writeFile(join(installDir, "strata"), `#!/bin/sh\n${body}\n`, {
      mode: 0o755,
    });
  }

  /** Serve OpenAI-parity /v1/models on the overridden Strata port. */
  async function startEngineServer(models: unknown[] = [{ id: "inkling-2-mini" }]): Promise<void> {
    server = createServer((req, res) => {
      if (req.url === "/v1/models") {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ object: "list", data: models }));
        return;
      }
      res.writeHead(404);
      res.end();
    });
    await new Promise<void>((resolvePromise, reject) => {
      server!.once("error", reject);
      server!.listen(TEST_PORT, "127.0.0.1", () => resolvePromise());
    });
  }

  async function waitFor(cond: () => boolean, timeoutMs = 5_000): Promise<void> {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      if (cond()) return;
      if (Date.now() > deadline) throw new Error("waitFor timed out");
      await new Promise((r) => setTimeout(r, 50));
    }
  }

  describe("buildStrataLaunchArgs + parseStrataPlanBytes", () => {
    it("builds the launch argv with the pinned key and never --new-key", () => {
      const args = engine.buildStrataLaunchArgs({
        family: "coder",
        model: "IQ1_M",
        dataDir: "/data",
        port: TEST_PORT,
        apiKey: "k".repeat(48),
      });
      expect(args).toEqual([
        "launch",
        "--family", "coder",
        "--model", "IQ1_M",
        "--data-dir", "/data",
        "--port", String(TEST_PORT),
        "--access", "local",
        "--vision", "off",
        "--api-key", "k".repeat(48),
        "--yes",
      ]);
      expect(args).not.toContain("--new-key");
    });

    it("builds plan and stop argv shapes", () => {
      const plan = engine.buildStrataLaunchArgs({
        family: "hy4-flash",
        model: "SQ-64",
        dataDir: "/data",
        port: TEST_PORT,
        apiKey: "k",
        plan: true,
      });
      expect(plan).toEqual([
        "launch",
        "--family",
        "hy4-flash",
        "--model",
        "SQ-64",
        "--data-dir",
        "/data",
        "--plan",
      ]);
      const stop = engine.buildStrataLaunchArgs({
        family: "unused",
        dataDir: "/data",
        port: TEST_PORT,
        apiKey: "k",
        stop: true,
      });
      expect(stop).toEqual(["launch", "--stop", "--data-dir", "/data"]);
    });

    it("parses planned sizes from the common spellings", () => {
      expect(engine.parseStrataPlanBytes({ downloadBytes: 1024 })).toBe(1024);
      expect(engine.parseStrataPlanBytes({ download_bytes: 2048 })).toBe(2048);
      expect(engine.parseStrataPlanBytes({ totalBytes: 4096 })).toBe(4096);
      expect(engine.parseStrataPlanBytes({ sizeBytes: 8192 })).toBe(8192);
    });

    it("parses GB spellings (upstream plan.gb / catalog download_gb shape)", () => {
      expect(engine.parseStrataPlanBytes({ gb: 26.5 })).toBe(Math.ceil(26.5e9));
      expect(engine.parseStrataPlanBytes({ download_gb: 12 })).toBe(12e9);
      expect(engine.parseStrataPlanBytes({ plan: { gb: 5.4 } })).toBe(Math.ceil(5.4e9));
      // Byte spellings still win when both are present.
      expect(
        engine.parseStrataPlanBytes({ bytes: 1024, gb: 26.5 }),
      ).toBe(1024);
      // A byte count hiding under a gb key must not be squared — the bound
      // (2 TB) is far above any real model but far below 43e9.
      expect(engine.parseStrataPlanBytes({ gb: 43_839_840_000 })).toBeUndefined();
    });

    it("parses the real v0.2.29 plan shape (plan.download.gb / plan.model.model_gb)", () => {
      // Verified upstream shape: {"ok":true,"plan":{…,"download":{"gb":…},
      // "model":{"model_gb":…}}} — the adapter surfaces it as data.plan.
      const plan = {
        profile: "launch-qwen",
        model: { title: "Qwen", family: "F", model: "M", model_gb: 15.2 },
        download: { gb: 7.5, parts: [], text: "7.5 GB would be downloaded." },
      };
      // The download remainder wins over the full-model size…
      expect(engine.parseStrataPlanBytes({ plan })).toBe(Math.ceil(7.5e9));
      // …but an indeterminate download (null) falls back to the model size.
      expect(
        engine.parseStrataPlanBytes({
          plan: { ...plan, download: { ...plan.download, gb: null } },
        }),
      ).toBe(Math.ceil(15.2e9));
      // A definitive "nothing to fetch" (gb 0 — pack already on disk) skips
      // the gate instead of falling through to the full-model size.
      expect(
        engine.parseStrataPlanBytes({
          plan: { ...plan, download: { ...plan.download, gb: 0 } },
        }),
      ).toBeUndefined();
    });

    it("skips the gate when the plan shape is unknown", () => {
      expect(engine.parseStrataPlanBytes({ somethingElse: 1 })).toBeUndefined();
      expect(engine.parseStrataPlanBytes(null)).toBeUndefined();
      expect(engine.parseStrataPlanBytes({ bytes: -5 })).toBeUndefined();
      expect(engine.parseStrataPlanBytes({ bytes: Number.NaN })).toBeUndefined();
      expect(engine.parseStrataPlanBytes({ gb: -1 })).toBeUndefined();
      expect(engine.parseStrataPlanBytes({ gb: Number.NaN })).toBeUndefined();
    });
  });

  describe("downloadEnvoyLocalStrataModelViaRuntime", () => {
    itUnix("downloads, serves, and persists the selection + pinned key", async () => {
      await plantFakeCli(fakeCliBody(LAUNCH_OK));
      await startEngineServer();

      const first = await engine.downloadEnvoyLocalStrataModelViaRuntime(
        state, deps, { familyId: "inkling-2-mini" },
      );
      expect(first.operationInProgress).toBe(true);
      await state.launchPromise;

      const status = await runtime.getEnvoyLocalStrataStatusViaRuntime(state, deps);
      expect(status.phase).toBe("ready");
      expect(status.running).toBe(true);
      expect(status.borrowed).toBe(false);
      expect(status.sleeping).toBe(false);
      expect(status.lastError).toBeNull();
      expect(cfg.enabled).toBe(true);
      expect(cfg.activeFamilyId).toBe("inkling-2-mini");
      expect(cfg.apiKey).toMatch(/^[0-9a-f]{48}$/);

      // The CLI saw the pinned key, never a rotation flag.
      const ink = expectedLaunchSpec("inkling-2-mini");
      expect(cfg.activeModelId).toBe(ink.model);

      const launchArgs = await readFile(join(markDir, "launch-args"), "utf8");
      expect(launchArgs).toContain(`--api-key ${cfg.apiKey}`);
      expect(launchArgs).toContain(`--family ${ink.family}`);
      expect(launchArgs).toContain(`--model ${ink.model}`);
      expect(launchArgs).not.toContain("--new-key");
    });

    itUnix("streams progress into status and cancels cleanly", async () => {
      await plantFakeCli(fakeCliBody(LAUNCH_SLOW));
      const first = await engine.downloadEnvoyLocalStrataModelViaRuntime(
        state, deps, { familyId: "inkling-2-mini" },
      );
      expect(first.operationInProgress).toBe(true);

      await waitFor(() => state.download?.fraction === 0.25);
      const mid = await runtime.getEnvoyLocalStrataStatusViaRuntime(state, deps);
      expect(mid.phase).toBe("downloading-model");
      expect(mid.download?.label).toContain("Inkling 2 Mini");

      await engine.cancelEnvoyLocalStrataDownloadViaRuntime(state, deps);
      await state.launchPromise;

      expect(state.lastError).toBeNull();
      expect(state.phase).toBe("idle");
      const status = await runtime.getEnvoyLocalStrataStatusViaRuntime(state, deps);
      expect(status.phase).toBe("idle");
      expect(status.operationInProgress).toBe(false);
      expect(status.download).toBeNull();
      // The opt-in persists through a cancel (same rule as install).
      expect(cfg.enabled).toBe(true);
    });

    itUnix("a second download while in flight is a no-op", async () => {
      await plantFakeCli(fakeCliBody(LAUNCH_SLOW));
      await engine.downloadEnvoyLocalStrataModelViaRuntime(
        state, deps, { familyId: "inkling-2-mini" },
      );
      const inFlight = state.launchPromise;
      expect(inFlight).not.toBeNull();

      const second = await engine.downloadEnvoyLocalStrataModelViaRuntime(
        state, deps, { familyId: "inkling-2-mini" },
      );
      expect(second.operationInProgress).toBe(true);
      expect(state.launchPromise).toBe(inFlight);

      await engine.cancelEnvoyLocalStrataDownloadViaRuntime(state, deps);
      await inFlight;
    });

    itUnix("refuses the download when the disk cannot hold the pack", async () => {
      await plantFakeCli(fakeCliBody(LAUNCH_OK, 10 ** 15));
      await engine.downloadEnvoyLocalStrataModelViaRuntime(
        state, deps, { familyId: "inkling-2-mini" },
      );
      await state.launchPromise;

      expect(state.lastError?.kind).toBe("disk-insufficient");
      expect(state.lastError?.params?.requiredBytes).toBeGreaterThan(0);
      const status = await runtime.getEnvoyLocalStrataStatusViaRuntime(state, deps);
      expect(status.phase).toBe("error");
      // The launch never happened — no args were logged.
      expect(existsSync(join(markDir, "launch-args"))).toBe(false);
    });

    itUnix("surfaces an upstream CLI error with its code", async () => {
      await plantFakeCli(
        fakeCliBody(
          `echo '{"schema_version":1,"ok":false,"error":{"code":"model-not-found","message":"no such model"}}'\nexit 0`,
        ),
      );
      await engine.downloadEnvoyLocalStrataModelViaRuntime(
        state, deps, { familyId: "inkling-2-mini" },
      );
      await state.launchPromise;

      expect(state.lastError?.kind).toBe("cli-error");
      expect(state.lastError?.params?.code).toBe("model-not-found");
      expect(state.weStartedEngine).toBe(false);
    });

    itUnix("maps 'no engine for this computer' to platform-unsupported", async () => {
      await plantFakeCli(
        fakeCliBody(
          `echo '{"schema_version":1,"ok":false,"error":{"code":"no-engine","message":"no engine for this computer"}}'\nexit 0`,
        ),
      );
      // The plan call succeeds; the launch itself reports no engine.
      await engine.downloadEnvoyLocalStrataModelViaRuntime(
        state, deps, { familyId: "inkling-2-mini" },
      );
      await state.launchPromise;

      expect(state.lastError?.kind).toBe("platform-unsupported");
      expect(state.lastError?.params?.code).toBe("no-engine");
    });

    itUnix("fails with cli-not-installed when the CLI is gone", async () => {
      await engine.downloadEnvoyLocalStrataModelViaRuntime(
        state, deps, { familyId: "inkling-2-mini" },
      );
      await state.launchPromise;
      expect(state.lastError?.kind).toBe("cli-not-installed");
    });

    it("throws on an unknown family id", async () => {
      await expect(
        engine.downloadEnvoyLocalStrataModelViaRuntime(
          state, deps, { familyId: "not-a-family" },
        ),
      ).rejects.toThrow(/unknown Strata family/);
    });
  });

  describe("startEnvoyLocalStrataViaRuntime", () => {
    it("throws when no active family was ever selected", async () => {
      cfg = {};
      await expect(
        engine.startEnvoyLocalStrataViaRuntime(state, deps),
      ).rejects.toThrow(/no active Strata family/);
    });

    it("throws when the persisted family is not in the catalog", async () => {
      cfg = { enabled: true, activeFamilyId: "ghost" };
      await expect(
        engine.startEnvoyLocalStrataViaRuntime(state, deps),
      ).rejects.toThrow(/unknown Strata family in config/);
    });

    itUnix("relaunches the persisted family", async () => {
      await plantFakeCli(fakeCliBody(LAUNCH_OK));
      await startEngineServer();
      cfg = { enabled: true, activeFamilyId: "qwen3.8-flash-next", apiKey: "a".repeat(48) };

      await engine.startEnvoyLocalStrataViaRuntime(state, deps);
      await state.launchPromise;

      expect(state.weStartedEngine).toBe(true);
      expect(state.lastError).toBeNull();
      // The pre-existing key was reused, not regenerated.
      expect(cfg.apiKey).toBe("a".repeat(48));
      const qwen = expectedLaunchSpec("qwen3.8-flash-next");
      const launchArgs = await readFile(join(markDir, "launch-args"), "utf8");
      expect(launchArgs).toContain(`--family ${qwen.family}`);
      expect(launchArgs).toContain(`--model ${qwen.model}`);
    });
  });

  describe("stopEnvoyLocalStrataViaRuntime", () => {
    itUnix("stops an engine we started", async () => {
      await plantFakeCli(fakeCliBody(LAUNCH_OK));
      state.weStartedEngine = true;

      const status = await engine.stopEnvoyLocalStrataViaRuntime(state, deps);
      expect(state.weStartedEngine).toBe(false);
      expect(state.lastError).toBeNull();
      expect(status.phase).toBe("idle");
      expect(existsSync(join(markDir, "stopped"))).toBe(true);
    });

    it("refuses to stop a borrowed engine", async () => {
      await startEngineServer();
      // No pinned key yet: an engine answering on our port is foreign —
      // adoption (71F) only happens when it accepts OUR pinned key.
      cfg = { enabled: true };

      const status = await engine.stopEnvoyLocalStrataViaRuntime(state, deps);
      expect(status.running).toBe(true);
      expect(status.borrowed).toBe(true);
      expect(state.lastError?.kind).toBe("engine-busy");
      expect(state.lastError?.params?.reason).toBe("borrowed");
      // No stop was attempted (no CLI is even planted).
      expect(existsSync(join(markDir, "stopped"))).toBe(false);
    });

    it("succeeds silently when no CLI is installed", async () => {
      const status = await engine.stopEnvoyLocalStrataViaRuntime(state, deps);
      expect(state.lastError).toBeNull();
      expect(status.phase).toBe("idle");
    });
  });

  describe("uninstallEnvoyLocalStrataModelViaRuntime", () => {
    itUnix("removes the pack and clears the selection", async () => {
      await plantFakeCli(fakeCliBody(LAUNCH_OK));
      cfg = { enabled: true, activeFamilyId: "inkling-2-mini", apiKey: "c".repeat(48) };

      await engine.uninstallEnvoyLocalStrataModelViaRuntime(
        state, deps, { familyId: "inkling-2-mini" },
      );

      expect(existsSync(join(markDir, "removed"))).toBe(true);
      expect(cfg.activeFamilyId).toBeUndefined();
      expect(state.lastError).toBeNull();
    });

    itUnix("keeps the selection when removing a different family", async () => {
      await plantFakeCli(fakeCliBody(LAUNCH_OK));
      cfg = { enabled: true, activeFamilyId: "hy4-flash", apiKey: "c".repeat(48) };

      await engine.uninstallEnvoyLocalStrataModelViaRuntime(
        state, deps, { familyId: "inkling-2-mini" },
      );

      expect(cfg.activeFamilyId).toBe("hy4-flash");
    });

    it("is a no-op when no CLI is installed", async () => {
      const status = await engine.uninstallEnvoyLocalStrataModelViaRuntime(
        state, deps, { familyId: "inkling-2-mini" },
      );
      expect(state.lastError).toBeNull();
      expect(status.cliInstalled).toBe(false);
    });

    it("throws on an unknown family id", async () => {
      await expect(
        engine.uninstallEnvoyLocalStrataModelViaRuntime(
          state, deps, { familyId: "not-a-family" },
        ),
      ).rejects.toThrow(/unknown Strata family/);
    });
  });

  describe("setEnvoyLocalStrataActiveModelViaRuntime", () => {
    it("persists the selection without launching anything", async () => {
      const status = await engine.setEnvoyLocalStrataActiveModelViaRuntime(
        state, deps, { familyId: "qwen3.8-flash-next-coder", modelId: "IQ1_M" },
      );
      expect(cfg.activeFamilyId).toBe("qwen3.8-flash-next-coder");
      expect(cfg.activeModelId).toBe("IQ1_M");
      expect(state.launchPromise).toBeNull();
      expect(status.activeFamilyId).toBe("qwen3.8-flash-next-coder");
    });

    it("clears a stale variant when switching back to the base family", async () => {
      cfg = { enabled: true, activeFamilyId: "qwen3.8-flash-next-coder", activeModelId: "IQ1_M" };
      await engine.setEnvoyLocalStrataActiveModelViaRuntime(
        state, deps, { familyId: "qwen3.8-flash-next" },
      );
      expect(cfg.activeFamilyId).toBe("qwen3.8-flash-next");
      expect(cfg.activeModelId).toBeUndefined();
    });

    it("throws on an unknown family id", async () => {
      await expect(
        engine.setEnvoyLocalStrataActiveModelViaRuntime(
          state, deps, { familyId: "not-a-family" },
        ),
      ).rejects.toThrow(/unknown Strata family/);
    });
  });

  describe("packReady lifecycle (71D)", () => {
    itUnix("is set after a successful download+serve", async () => {
      await plantFakeCli(fakeCliBody(LAUNCH_OK));
      await startEngineServer();
      await engine.downloadEnvoyLocalStrataModelViaRuntime(
        state, deps, { familyId: "inkling-2-mini" },
      );
      await state.launchPromise;
      expect(cfg.packReady).toBe(true);
    });

    it("clears when the selection changes (pack truth unknown)", async () => {
      cfg = { enabled: true, activeFamilyId: "inkling-2-mini", packReady: true };
      await engine.setEnvoyLocalStrataActiveModelViaRuntime(
        state, deps, { familyId: "hy4-flash" },
      );
      expect(cfg.packReady).toBeUndefined();
    });

    itUnix("clears when the active pack is removed", async () => {
      await plantFakeCli(fakeCliBody(LAUNCH_OK));
      cfg = { enabled: true, activeFamilyId: "inkling-2-mini", packReady: true, apiKey: "c".repeat(48) };
      await engine.uninstallEnvoyLocalStrataModelViaRuntime(
        state, deps, { familyId: "inkling-2-mini" },
      );
      expect(cfg.packReady).toBeUndefined();
    });

    itUnix("survives removing a DIFFERENT family", async () => {
      await plantFakeCli(fakeCliBody(LAUNCH_OK));
      cfg = { enabled: true, activeFamilyId: "hy4-flash", packReady: true, apiKey: "c".repeat(48) };
      await engine.uninstallEnvoyLocalStrataModelViaRuntime(
        state, deps, { familyId: "inkling-2-mini" },
      );
      expect(cfg.packReady).toBe(true);
    });
  });

  describe("maybeStartEnvoyLocalStrataOnBootViaRuntime (71D)", () => {
    it("is a no-op without packReady (boot never downloads)", async () => {
      cfg = { enabled: true, activeFamilyId: "inkling-2-mini" };
      await engine.maybeStartEnvoyLocalStrataOnBootViaRuntime(state, deps);
      expect(state.launchPromise).toBeNull();
    });

    it("is a no-op when disabled", async () => {
      cfg = { enabled: false, activeFamilyId: "inkling-2-mini", packReady: true };
      await engine.maybeStartEnvoyLocalStrataOnBootViaRuntime(state, deps);
      expect(state.launchPromise).toBeNull();
    });

    it("swallows an unknown persisted family instead of crashing boot", async () => {
      cfg = { enabled: true, activeFamilyId: "ghost", packReady: true };
      await expect(
        engine.maybeStartEnvoyLocalStrataOnBootViaRuntime(state, deps),
      ).resolves.toBeUndefined();
      expect(state.launchPromise).toBeNull();
    });

    itUnix("starts the engine when the pack is ready", async () => {
      await plantFakeCli(fakeCliBody(LAUNCH_OK));
      await startEngineServer();
      cfg = {
        enabled: true,
        activeFamilyId: "inkling-2-mini",
        packReady: true,
        apiKey: "d".repeat(48),
      };
      await engine.maybeStartEnvoyLocalStrataOnBootViaRuntime(state, deps);
      await state.launchPromise;
      expect(state.weStartedEngine).toBe(true);
    });
  });

  describe("haltEnvoyLocalStrataChildViaRuntime (71D)", () => {
    itUnix("stops an engine this process started", async () => {
      await plantFakeCli(fakeCliBody(LAUNCH_OK));
      state.weStartedEngine = true;
      await engine.haltEnvoyLocalStrataChildViaRuntime(state, deps);
      expect(state.weStartedEngine).toBe(false);
      expect(existsSync(join(markDir, "stopped"))).toBe(true);
    });

    it("never stops a borrowed engine", async () => {
      state.weStartedEngine = false;
      await engine.haltEnvoyLocalStrataChildViaRuntime(state, deps);
      expect(existsSync(join(markDir, "stopped"))).toBe(false);
    });
  });

  describe("registerEnvoyLocalStrataProviderViaRuntime (71D)", () => {
    function registerDeps() {
      return {
        ...deps,
        saveModelProviders: async (next: ModelProviderConfig) => {
          mp = next;
        },
      };
    }

    it("throws when the engine is stopped", async () => {
      await expect(
        engine.registerEnvoyLocalStrataProviderViaRuntime(state, registerDeps()),
      ).rejects.toThrow(/not running/);
      expect(mp).toBeUndefined();
    });

    it("points Settings AI at the serving engine (preset, endpoint, key, model)", async () => {
      await startEngineServer([{ id: "Inkling-2-Mini" }]);
      cfg = { enabled: true, activeFamilyId: "inkling-2-mini", apiKey: "e".repeat(48) };

      const status = await engine.registerEnvoyLocalStrataProviderViaRuntime(
        state, registerDeps(),
      );

      expect(mp).toEqual({
        mode: "openai-compatible",
        presetId: "envoy-local-strata",
        endpoint: `http://127.0.0.1:${TEST_PORT}/v1`,
        modelName: "Inkling-2-Mini",
        apiKey: "e".repeat(48),
        requireApprovalForCloud: false,
      });
      // …and the status tick now reports the selection as registered.
      expect(status.providerSelected).toBe(true);
    });

    it("falls back to the persisted selection while the engine is asleep", async () => {
      await startEngineServer([]);
      cfg = { enabled: true, activeFamilyId: "qwen3.8-flash-next-coder", activeModelId: "IQ1_M", apiKey: "e".repeat(48) };

      await engine.registerEnvoyLocalStrataProviderViaRuntime(state, registerDeps());
      expect(mp?.modelName).toBe("IQ1_M");
    });

    it("falls back to the family name when no variant is selected", async () => {
      await startEngineServer([]);
      cfg = { enabled: true, activeFamilyId: "hy4-flash", apiKey: "e".repeat(48) };

      await engine.registerEnvoyLocalStrataProviderViaRuntime(state, registerDeps());
      expect(mp?.modelName).toBe("hy4-flash");
    });

    it("throws when no key is pinned yet", async () => {
      await startEngineServer();
      cfg = { enabled: true, activeFamilyId: "inkling-2-mini" };
      await expect(
        engine.registerEnvoyLocalStrataProviderViaRuntime(state, registerDeps()),
      ).rejects.toThrow(/no pinned API key/);
    });

    it("status reports providerSelected=false for another provider", async () => {
      mp = { mode: "openai-compatible", presetId: "openai", modelName: "gpt-4o-mini", endpoint: "https://api.openai.com/v1", apiKey: "k" };
      const status = await runtime.getEnvoyLocalStrataStatusViaRuntime(state, deps);
      expect(status.providerSelected).toBe(false);
    });
  });

  describe("audit trail (71F)", () => {
    itUnix("records a completed download with the family label", async () => {
      await plantFakeCli(fakeCliBody(LAUNCH_OK));
      await startEngineServer();
      await engine.downloadEnvoyLocalStrataModelViaRuntime(
        state, deps, { familyId: "inkling-2-mini" },
      );
      await state.launchPromise;
      const entry = audit.find((a) => a.type === "envoy_local.strata.download");
      expect(entry?.outcome).toBe("record");
      expect(entry?.summary).toContain("Inkling 2 Mini");
    });

    itUnix("records a failed download with the error kind", async () => {
      await plantFakeCli(
        fakeCliBody(
          `echo '{"schema_version":1,"ok":false,"error":{"code":"model-not-found","message":"no such model"}}'\nexit 0`,
        ),
      );
      await engine.downloadEnvoyLocalStrataModelViaRuntime(
        state, deps, { familyId: "inkling-2-mini" },
      );
      await state.launchPromise;
      const entry = audit.find((a) => a.type === "envoy_local.strata.error");
      expect(entry?.summary).toContain("kind=cli-error");
    });

    itUnix("records a successful stop", async () => {
      await plantFakeCli(fakeCliBody(LAUNCH_OK));
      state.weStartedEngine = true;
      await engine.stopEnvoyLocalStrataViaRuntime(state, deps);
      const entry = audit.find((a) => a.type === "envoy_local.strata.stop");
      expect(entry?.outcome).toBe("record");
    });

    it("records the borrowed stop refusal as a deny", async () => {
      await startEngineServer();
      state.weStartedEngine = false;
      await engine.stopEnvoyLocalStrataViaRuntime(state, deps);
      const entry = audit.find((a) => a.type === "envoy_local.strata.stop");
      expect(entry?.outcome).toBe("deny");
      expect(entry?.summary).toContain("borrowed");
    });

    it("records a pack removal", async () => {
      await plantFakeCli(fakeCliBody(LAUNCH_OK));
      await engine.uninstallEnvoyLocalStrataModelViaRuntime(
        state, deps, { familyId: "inkling-2-mini" },
      );
      const entry = audit.find((a) => a.type === "envoy_local.strata.uninstall");
      expect(entry?.summary).toContain("Inkling 2 Mini");
    });

    it("records the provider registration without the API key", async () => {
      await startEngineServer([{ id: "Inkling-2-Mini" }]);
      cfg = { enabled: true, activeFamilyId: "inkling-2-mini", apiKey: "e".repeat(48) };
      let mpSaved: ModelProviderConfig | undefined;
      await engine.registerEnvoyLocalStrataProviderViaRuntime(state, {
        ...deps,
        saveModelProviders: async (next) => {
          mpSaved = next;
        },
      });
      expect(mpSaved).toBeTruthy();
      const entry = audit.find((a) => a.type === "envoy_local.strata.register");
      expect(entry?.summary).toContain("model=Inkling-2-Mini");
      // No key material in the audit trail, ever.
      expect(entry?.summary).not.toContain("e".repeat(48));
    });

    it("never breaks the engine action when audit throws", async () => {
      await plantFakeCli(fakeCliBody(LAUNCH_OK));
      const throwingDeps = {
        ...deps,
        appendAudit: () => {
          throw new Error("audit store exploded");
        },
      };
      state.weStartedEngine = true;
      const status = await engine.stopEnvoyLocalStrataViaRuntime(state, throwingDeps);
      expect(status.lastError).toBeNull();
      expect(state.weStartedEngine).toBe(false);
    });
  });

  describe("borrowed engine edges (71F)", () => {
    /** /v1/models that requires Bearer <key> (401 otherwise). */
    async function startKeyedEngineServer(key: string): Promise<void> {
      server = createServer((req, res) => {
        if (req.url === "/v1/models") {
          if (req.headers.authorization !== `Bearer ${key}`) {
            res.writeHead(401);
            res.end();
            return;
          }
          res.writeHead(200, { "content-type": "application/json" });
          res.end(JSON.stringify({ object: "list", data: [{ id: "inkling-2-mini" }] }));
          return;
        }
        res.writeHead(404);
        res.end();
      });
      await new Promise<void>((resolvePromise, reject) => {
        server!.once("error", reject);
        server!.listen(TEST_PORT, "127.0.0.1", () => resolvePromise());
      });
    }

    itUnix("adopts an engine that accepts our pinned key (stop stays possible)", async () => {
      await plantFakeCli(fakeCliBody(LAUNCH_OK));
      const key = "f".repeat(48);
      cfg = { enabled: true, activeFamilyId: "inkling-2-mini", apiKey: key };
      await startKeyedEngineServer(key);
      // Fresh process state — THIS process did not start the engine.
      expect(state.weStartedEngine).toBe(false);
      const status = await runtime.getEnvoyLocalStrataStatusViaRuntime(state, deps);
      expect(status.running).toBe(true);
      expect(status.borrowed).toBe(false);
      // …and stop proceeds instead of being refused as borrowed.
      await engine.stopEnvoyLocalStrataViaRuntime(state, deps);
      expect(existsSync(join(markDir, "stopped"))).toBe(true);
    });

    it("treats an engine that rejects our key as borrowed (never stopped)", async () => {
      cfg = { enabled: true, apiKey: "our-key" };
      await startKeyedEngineServer("different-key");
      const status = await runtime.getEnvoyLocalStrataStatusViaRuntime(state, deps);
      expect(status.running).toBe(true);
      expect(status.borrowed).toBe(true);
      await engine.stopEnvoyLocalStrataViaRuntime(state, deps);
      expect(state.lastError?.kind).toBe("engine-busy");
      expect(state.lastError?.params?.reason).toBe("borrowed");
      expect(existsSync(join(markDir, "stopped"))).toBe(false);
    });

    it("does not adopt an unauthenticated engine while we have no key yet", async () => {
      cfg = { enabled: true };
      await startEngineServer(); // answers 200 to everyone
      const status = await runtime.getEnvoyLocalStrataStatusViaRuntime(state, deps);
      expect(status.borrowed).toBe(true);
      expect(state.weStartedEngine).toBe(false);
    });
  });
});

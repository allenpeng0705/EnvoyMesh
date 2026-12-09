/**
 * Phase 71A — Strata runtime status + catalog RPC tests.
 * Hermetic: each test gets a fresh temp profile (engine-root markers stay
 * inside the temp tree). Exec-based CLI probes use fake shell scripts.
 */
import { createServer, type Server } from "node:http";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { AddressInfo } from "node:net";
import {
  createEnvoyLocalStrataRuntimeState,
  envoyLocalStrataDataDir,
  envoyLocalStrataInstallDir,
  getEnvoyLocalStrataStatusViaRuntime,
  listEnvoyLocalStrataCatalogViaRuntime,
  type EnvoyLocalStrataRuntimeDeps,
  type EnvoyLocalStrataRuntimeState,
} from "../src/envoy-local-strata-runtime.js";
import { engineRootFor } from "../src/engine-root.js";
import type { EnvoyLocalStrataConfig } from "@envoymesh/api";
import type { EnvoyLocalPlatform } from "../src/envoy-local-platform.js";

const MAC_ARM: EnvoyLocalPlatform = { os: "darwin", arch: "arm64", accel: "metal" };
const MAC_INTEL: EnvoyLocalPlatform = { os: "darwin", arch: "x64", accel: "metal" };

const itUnix = it.skipIf(process.platform === "win32");

describe("envoy-local-strata-runtime", () => {
  let profileDir: string;
  let state: EnvoyLocalStrataRuntimeState;
  let cfg: EnvoyLocalStrataConfig;
  let deps: EnvoyLocalStrataRuntimeDeps;
  let server: Server | null = null;
  const temps: string[] = [];
  const regionPrev = process.env.ENVOYMESH_ENVOY_LOCAL_DOWNLOAD_REGION;

  beforeEach(async () => {
    profileDir = await mkdtemp(join(tmpdir(), "strata-rt-"));
    temps.push(profileDir);
    state = createEnvoyLocalStrataRuntimeState();
    state.platform = MAC_ARM;
    cfg = {};
    deps = {
      getProfileDir: () => profileDir,
      loadEnvoyLocalStrataConfig: async () => cfg,
      saveEnvoyLocalStrataConfig: async (patch) => {
        cfg = { ...cfg, ...patch };
      },
    };
  });

  afterEach(async () => {
    if (server) {
      await new Promise<void>((resolvePromise) =>
        server!.close(() => resolvePromise()),
      );
      server = null;
    }
    if (regionPrev === undefined) {
      delete process.env.ENVOYMESH_ENVOY_LOCAL_DOWNLOAD_REGION;
    } else {
      process.env.ENVOYMESH_ENVOY_LOCAL_DOWNLOAD_REGION = regionPrev;
    }
    for (const dir of temps.splice(0)) {
      await rm(dir, { recursive: true, force: true });
    }
  });

  /** Plant a fake strata CLI at the resolved install dir; returns its path. */
  async function plantFakeCli(body: string): Promise<string> {
    const installDir = envoyLocalStrataInstallDir(engineRootFor(profileDir).dir);
    await mkdir(installDir, { recursive: true });
    const cliPath = join(installDir, "strata");
    await writeFile(cliPath, `#!/bin/sh\n${body}\n`, { mode: 0o755 });
    return cliPath;
  }

  /** Serve OpenAI-parity /v1/models on the real Strata port. */
  async function startBorrowedEngine(opts?: {
    models?: unknown[];
    requireAuth?: boolean;
  }): Promise<void> {
    const models = opts?.models ?? [{ id: "inkling-2-mini" }];
    server = createServer((req, res) => {
      if (req.url === "/v1/models") {
        if (opts?.requireAuth && req.headers.authorization !== "Bearer good-key") {
          res.writeHead(401, { "content-type": "application/json" });
          res.end('{"error":"unauthorized"}');
          return;
        }
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ object: "list", data: models }));
        return;
      }
      res.writeHead(404);
      res.end();
    });
    await new Promise<void>((resolvePromise, reject) => {
      server!.once("error", reject);
      server!.listen(18792, "127.0.0.1", () => resolvePromise());
    });
  }

  describe("getEnvoyLocalStrataStatusViaRuntime", () => {
    it("reports a disabled, uninstalled default state", async () => {
      const status = await getEnvoyLocalStrataStatusViaRuntime(state, deps);
      expect(status.enabled).toBe(false);
      expect(status.phase).toBe("disabled");
      expect(status.platformSupported).toBe(true);
      expect(status.cliInstalled).toBe(false);
      expect(status.cliVersion).toBeUndefined();
      expect(status.running).toBe(false);
      expect(status.sleeping).toBe(false);
      expect(status.borrowed).toBe(false);
      expect(status.port).toBe(18792);
      expect(status.endpoint).toBe("http://127.0.0.1:18792/v1");
      expect(status.activeFamilyId).toBeUndefined();
      expect(status.activeModelId).toBeUndefined();
      expect(status.dataDir).toBeUndefined();
      expect(status.lastError).toBeNull();
      expect(status.download).toBeNull();
      expect(status.operationInProgress).toBe(false);
      expect(typeof status.hardwareSummary).toBe("string");
      expect(status.hardwareSummary!.length).toBeGreaterThan(0);
      expect(status.downloadRegionPreference).toBe("auto");
    });

    it("enabled config flips phase to idle and passes selections through", async () => {
      cfg = {
        enabled: true,
        activeFamilyId: "qwen3.8-flash-next",
        activeModelId: "Coder",
        downloadRegion: "cn",
      };
      const status = await getEnvoyLocalStrataStatusViaRuntime(state, deps);
      expect(status.enabled).toBe(true);
      expect(status.phase).toBe("idle");
      expect(status.activeFamilyId).toBe("qwen3.8-flash-next");
      expect(status.activeModelId).toBe("Coder");
      expect(status.downloadRegionPreference).toBe("cn");
      expect(status.downloadRegion).toBe("cn");
    });

    it("env region override wins over the Settings preference", async () => {
      cfg = { enabled: true, downloadRegion: "cn" };
      process.env.ENVOYMESH_ENVOY_LOCAL_DOWNLOAD_REGION = "global";
      const status = await getEnvoyLocalStrataStatusViaRuntime(state, deps);
      expect(status.downloadRegionPreference).toBe("cn");
      expect(status.downloadRegion).toBe("global");
    });

    it("surfaces the recorded error kind (never prose)", async () => {
      cfg = { enabled: true };
      state.lastError = {
        kind: "platform-unsupported",
        params: { os: "darwin", arch: "x64" },
        at: new Date().toISOString(),
      };
      const status = await getEnvoyLocalStrataStatusViaRuntime(state, deps);
      expect(status.phase).toBe("error");
      expect(status.lastError?.kind).toBe("platform-unsupported");
      expect(status.lastError?.params).toEqual({ os: "darwin", arch: "x64" });
    });

    it("an in-flight operation keeps its own phase", async () => {
      state.operationInProgress = true;
      state.phase = "installing-cli";
      const status = await getEnvoyLocalStrataStatusViaRuntime(state, deps);
      expect(status.phase).toBe("installing-cli");
      expect(status.operationInProgress).toBe(true);
    });

    it("marks unsupported platforms even when files are present", async () => {
      state.platform = MAC_INTEL;
      await plantFakeCli('echo "strata 0.1.77"');
      const status = await getEnvoyLocalStrataStatusViaRuntime(state, deps);
      expect(status.platformSupported).toBe(false);
      expect(status.cliInstalled).toBe(false);
      expect(status.cliVersion).toBeUndefined();
    });

    itUnix("detects an installed CLI and probes its version once", async () => {
      cfg = { enabled: true };
      const cliPath = await plantFakeCli('echo "strata 0.1.77"');
      const first = await getEnvoyLocalStrataStatusViaRuntime(state, deps);
      expect(first.cliInstalled).toBe(true);
      expect(first.cliVersion).toBe("0.1.77");
      expect(first.dataDir).toBe(
        envoyLocalStrataDataDir(engineRootFor(profileDir).dir),
      );

      // Replace the CLI with a failing one: the cached version must win
      // (probing spawns a process — once per path, not per status call).
      await writeFile(cliPath, "#!/bin/sh\nexit 1\n", { mode: 0o755 });
      const second = await getEnvoyLocalStrataStatusViaRuntime(state, deps);
      expect(second.cliVersion).toBe("0.1.77");
    });

    itUnix("drops the cached version when the CLI disappears", async () => {
      await plantFakeCli('echo "strata 0.1.77"');
      const first = await getEnvoyLocalStrataStatusViaRuntime(state, deps);
      expect(first.cliVersion).toBe("0.1.77");
      const installDir = envoyLocalStrataInstallDir(engineRootFor(profileDir).dir);
      await rm(join(installDir, "strata"), { force: true });
      const second = await getEnvoyLocalStrataStatusViaRuntime(state, deps);
      expect(second.cliInstalled).toBe(false);
      expect(second.cliVersion).toBeUndefined();
    });

    it("probes a borrowed engine on our port without owning it", async () => {
      cfg = { enabled: true };
      await startBorrowedEngine();
      const status = await getEnvoyLocalStrataStatusViaRuntime(state, deps);
      expect((server!.address() as AddressInfo).port).toBe(18792);
      expect(status.running).toBe(true);
      expect(status.borrowed).toBe(true);
      expect(status.phase).toBe("ready");
    });

    it("an engine we started is not borrowed", async () => {
      cfg = { enabled: true };
      state.weStartedEngine = true;
      await startBorrowedEngine();
      const status = await getEnvoyLocalStrataStatusViaRuntime(state, deps);
      expect(status.running).toBe(true);
      expect(status.borrowed).toBe(false);
    });

    it("an engine with no models loaded is sleeping", async () => {
      cfg = { enabled: true };
      state.weStartedEngine = true;
      await startBorrowedEngine({ models: [] });
      const status = await getEnvoyLocalStrataStatusViaRuntime(state, deps);
      expect(status.running).toBe(true);
      expect(status.sleeping).toBe(true);
      expect(status.phase).toBe("sleeping");
    });

    it("a 401 still counts as running (another product's key — borrowed)", async () => {
      cfg = { enabled: true, apiKey: "wrong-key" };
      await startBorrowedEngine({ requireAuth: true });
      const status = await getEnvoyLocalStrataStatusViaRuntime(state, deps);
      expect(status.running).toBe(true);
      expect(status.borrowed).toBe(true);
    });

    it("the pinned key authenticates the probe against our own engine", async () => {
      cfg = { enabled: true, apiKey: "good-key" };
      state.weStartedEngine = true;
      await startBorrowedEngine({ requireAuth: true });
      const status = await getEnvoyLocalStrataStatusViaRuntime(state, deps);
      expect(status.running).toBe(true);
      expect(status.borrowed).toBe(false);
      expect(status.phase).toBe("ready");
    });

    it("running but disabled still reports disabled phase", async () => {
      cfg = {};
      await startBorrowedEngine();
      const status = await getEnvoyLocalStrataStatusViaRuntime(state, deps);
      expect(status.running).toBe(true);
      expect(status.phase).toBe("disabled");
    });
  });

  describe("listEnvoyLocalStrataCatalogViaRuntime", () => {
    it("returns all families with a valid fit and a hardware summary", async () => {
      const result = await listEnvoyLocalStrataCatalogViaRuntime(state);
      expect(result.families).toHaveLength(5);
      for (const entry of result.families) {
        expect(["fits", "tight", "does-not-fit"]).toContain(entry.fit);
        expect(entry.id.length).toBeGreaterThan(0);
      }
      expect(typeof result.hardwareSummary).toBe("string");
    });
  });
});

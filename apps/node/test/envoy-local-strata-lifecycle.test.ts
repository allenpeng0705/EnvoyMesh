/**
 * Phase 71F — full uninstall + engine update-check parsing.
 */
import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  checkEnvoyLocalStrataUpdateViaRuntime,
  parseStrataUpdateCheck,
  uninstallEnvoyLocalStrataViaRuntime,
} from "../src/envoy-local-strata-lifecycle.js";
import {
  createEnvoyLocalStrataRuntimeState,
  envoyLocalStrataDataDir,
  envoyLocalStrataInstallDir,
  type EnvoyLocalStrataRuntimeDeps,
} from "../src/envoy-local-strata-runtime.js";
import { engineRootFor } from "../src/engine-root.js";
import type { EnvoyLocalStrataConfig, ModelProviderConfig } from "@envoymesh/api";

describe("parseStrataUpdateCheck", () => {
  it("marks available when engine.status is available", () => {
    const info = parseStrataUpdateCheck({
      engine: {
        status: "available",
        installed: { version: "1.0.0" },
        offered: { version: "1.1.0" },
      },
    });
    expect(info).toEqual({
      updateAvailable: true,
      installedVersion: "1.0.0",
      offeredVersion: "1.1.0",
      status: "available",
    });
  });

  it("marks install (first engine) as updateAvailable", () => {
    const info = parseStrataUpdateCheck({
      engine: { status: "install", offered: { version: "2.0.0" } },
    });
    expect(info.updateAvailable).toBe(true);
    expect(info.offeredVersion).toBe("2.0.0");
  });

  it("marks current as not available", () => {
    const info = parseStrataUpdateCheck({
      engine: {
        status: "current",
        installed: { version: "1.0.0" },
        offered: { version: "1.0.0" },
      },
    });
    expect(info.updateAvailable).toBe(false);
    expect(info.status).toBe("current");
  });

  it("tolerates empty / malformed data", () => {
    expect(parseStrataUpdateCheck(undefined).updateAvailable).toBe(false);
    expect(parseStrataUpdateCheck({}).updateAvailable).toBe(false);
  });
});

describe.skipIf(process.platform === "win32")("uninstallEnvoyLocalStrataViaRuntime", () => {
  let profileDir: string;
  let cfg: EnvoyLocalStrataConfig;
  let modelProviders: ModelProviderConfig | undefined;
  let deps: EnvoyLocalStrataRuntimeDeps & {
    saveModelProviders: (mp: ModelProviderConfig) => Promise<void>;
  };
  const temps: string[] = [];

  beforeEach(async () => {
    profileDir = await mkdtemp(join(tmpdir(), "strata-life-"));
    temps.push(profileDir);
    cfg = { enabled: true, cliVersion: "0.1.77", packReady: true };
    modelProviders = {
      mode: "openai-compatible",
      presetId: "envoy-local-strata",
      endpoint: "http://127.0.0.1:18792/v1",
      modelName: "qwen",
      apiKey: "deadbeef",
    };
    deps = {
      getProfileDir: () => profileDir,
      loadEnvoyLocalStrataConfig: async () => cfg,
      saveEnvoyLocalStrataConfig: async (patch) => {
        cfg = { ...cfg, ...patch };
      },
      loadModelProviders: async () => modelProviders,
      saveModelProviders: async (mp) => {
        modelProviders = mp;
      },
    };
  });

  afterEach(async () => {
    for (const dir of temps.splice(0)) {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("removes CLI install dir and clears provider; keeps models by default", async () => {
    const engineRoot = engineRootFor(profileDir).dir;
    const installDir = envoyLocalStrataInstallDir(engineRoot);
    const dataDir = envoyLocalStrataDataDir(engineRoot);
    await mkdir(installDir, { recursive: true });
    await writeFile(join(installDir, "strata"), "#!/bin/sh\necho ok\n", {
      mode: 0o755,
    });
    await mkdir(dataDir, { recursive: true });
    await writeFile(join(dataDir, "keep-me.txt"), "pack");

    const state = createEnvoyLocalStrataRuntimeState();
    state.platform = { os: "darwin", arch: "arm64", accel: "metal" };

    const status = await uninstallEnvoyLocalStrataViaRuntime(state, deps, {
      deleteModels: false,
    });

    expect(status.cliInstalled).toBe(false);
    expect(existsSync(installDir)).toBe(false);
    expect(existsSync(join(dataDir, "keep-me.txt"))).toBe(true);
    expect(modelProviders?.mode).toBe("disabled");
    expect(cfg.enabled).toBe(false);
  });

  it("wipes model data when deleteModels is true", async () => {
    const engineRoot = engineRootFor(profileDir).dir;
    const installDir = envoyLocalStrataInstallDir(engineRoot);
    const dataDir = envoyLocalStrataDataDir(engineRoot);
    await mkdir(installDir, { recursive: true });
    await writeFile(join(installDir, "strata"), "x");
    await mkdir(dataDir, { recursive: true });
    await writeFile(join(dataDir, "pack.bin"), "x");

    const state = createEnvoyLocalStrataRuntimeState();
    state.platform = { os: "darwin", arch: "arm64", accel: "metal" };

    await uninstallEnvoyLocalStrataViaRuntime(state, deps, {
      deleteModels: true,
    });

    expect(existsSync(dataDir)).toBe(false);
  });
});

describe("checkEnvoyLocalStrataUpdateViaRuntime without CLI", () => {
  it("reports cli-not-installed without spawning", async () => {
    const profileDir = await mkdtemp(join(tmpdir(), "strata-check-"));
    try {
      const state = createEnvoyLocalStrataRuntimeState();
      const deps: EnvoyLocalStrataRuntimeDeps = {
        getProfileDir: () => profileDir,
        loadEnvoyLocalStrataConfig: async () => ({}),
        saveEnvoyLocalStrataConfig: async () => {},
      };
      const info = await checkEnvoyLocalStrataUpdateViaRuntime(state, deps);
      expect(info).toEqual({
        updateAvailable: false,
        status: "cli-not-installed",
      });
      expect(state.updateInfo).toEqual(info);
    } finally {
      await rm(profileDir, { recursive: true, force: true });
    }
  });
});

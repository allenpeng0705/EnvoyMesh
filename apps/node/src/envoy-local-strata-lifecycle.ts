/**
 * Strata lifecycle extras (Phase 71F closeout): full CLI uninstall and the
 * engine-only update lane (`strata update --no-control`). Kept out of
 * envoy-local-strata-engine.ts to stay under the module-size ratchet.
 */
import { rm } from "node:fs/promises";
import type {
  EnvoyLocalStrataStatus,
  EnvoyLocalStrataUpdateInfo,
  UninstallEnvoyLocalStrataParams,
} from "@envoymesh/api";
import { engineRootFor } from "./engine-root.js";
import { resolveStrataCliPath, runStrataCli } from "./envoy-local-strata-cli.js";
import {
  stopEnvoyLocalStrataViaRuntime,
  type EnvoyLocalStrataRegisterDeps,
} from "./envoy-local-strata-engine.js";
import {
  auditStrata,
  envoyLocalStrataDataDir,
  envoyLocalStrataInstallDir,
  getEnvoyLocalStrataStatusViaRuntime,
  type EnvoyLocalStrataRuntimeDeps,
  type EnvoyLocalStrataRuntimeState,
} from "./envoy-local-strata-runtime.js";

function versionFromUnknown(value: unknown): string | undefined {
  if (!value || typeof value !== "object") return undefined;
  const v = (value as { version?: unknown }).version;
  return typeof v === "string" && v.trim() ? v.trim() : undefined;
}

/**
 * Parse `strata update --check --no-control --output json`.
 * Upstream puts `engine` / `feed` / `control` at the envelope top level
 * (adapter surfaces them as `data`).
 */
export function parseStrataUpdateCheck(
  data: unknown,
): EnvoyLocalStrataUpdateInfo {
  const root =
    data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  const engine =
    root.engine && typeof root.engine === "object"
      ? (root.engine as Record<string, unknown>)
      : {};
  const status =
    typeof engine.status === "string" ? engine.status.trim() : undefined;
  const installedVersion = versionFromUnknown(engine.installed);
  const offeredVersion = versionFromUnknown(engine.offered);
  const updateAvailable =
    status === "available" || status === "install";
  return {
    updateAvailable,
    ...(installedVersion ? { installedVersion } : {}),
    ...(offeredVersion ? { offeredVersion } : {}),
    ...(status ? { status } : {}),
  };
}

export async function checkEnvoyLocalStrataUpdateViaRuntime(
  state: EnvoyLocalStrataRuntimeState,
  deps: EnvoyLocalStrataRuntimeDeps,
): Promise<EnvoyLocalStrataUpdateInfo> {
  const engineRoot = engineRootFor(deps.getProfileDir()).dir;
  const cliPath = resolveStrataCliPath(envoyLocalStrataInstallDir(engineRoot));
  if (!cliPath) {
    const info: EnvoyLocalStrataUpdateInfo = {
      updateAvailable: false,
      status: "cli-not-installed",
    };
    state.updateInfo = info;
    return info;
  }
  const result = await runStrataCli(
    cliPath,
    ["update", "--check", "--no-control"],
    { timeoutMs: 120_000 },
  );
  if (!result.ok) {
    const info: EnvoyLocalStrataUpdateInfo = {
      updateAvailable: false,
      status: "check-failed",
    };
    state.updateInfo = info;
    state.lastError = {
      kind: result.kind === "cli-error" ? "cli-error" : "unknown",
      ...(result.kind === "cli-error"
        ? { params: { code: result.code, message: result.message } }
        : {
            params: {
              message: "message" in result ? result.message : "update check failed",
            },
          }),
      at: new Date().toISOString(),
    };
    return info;
  }
  const info = parseStrataUpdateCheck(result.data);
  state.updateInfo = info;
  state.lastError = null;
  return info;
}

export async function updateEnvoyLocalStrataViaRuntime(
  state: EnvoyLocalStrataRuntimeState,
  deps: EnvoyLocalStrataRuntimeDeps,
): Promise<EnvoyLocalStrataStatus> {
  if (state.operationInProgress) {
    return getEnvoyLocalStrataStatusViaRuntime(state, deps);
  }
  const engineRoot = engineRootFor(deps.getProfileDir()).dir;
  const cliPath = resolveStrataCliPath(envoyLocalStrataInstallDir(engineRoot));
  if (!cliPath) {
    state.lastError = {
      kind: "cli-not-installed",
      at: new Date().toISOString(),
    };
    return getEnvoyLocalStrataStatusViaRuntime(state, deps);
  }

  state.operationInProgress = true;
  state.phase = "starting";
  state.download = {
    phase: "starting",
    label: "Updating Strata engine",
  };
  state.lastError = null;
  try {
    // Non-interactive: allow stopping a serving model so the update can
    // switch engines (upstream exits 7 without --stop-model).
    const result = await runStrataCli(
      cliPath,
      ["update", "--no-control", "--yes", "--stop-model"],
      { timeoutMs: 1_800_000 },
    );
    if (!result.ok) {
      state.lastError = {
        kind: result.kind === "cli-error" ? "cli-error" : "unknown",
        ...(result.kind === "cli-error"
          ? { params: { code: result.code, message: result.message } }
          : {
              params: {
                message:
                  "message" in result ? result.message : "engine update failed",
              },
            }),
        at: new Date().toISOString(),
      };
      state.phase = "error";
      auditStrata(
        deps,
        "envoy_local.strata.error",
        "engine update failed",
      );
      return getEnvoyLocalStrataStatusViaRuntime(state, deps);
    }
    // Re-probe so the card reflects the new installed version.
    const info = parseStrataUpdateCheck(result.data);
    state.updateInfo = {
      ...info,
      updateAvailable: false,
      status: info.status === "available" ? "current" : info.status ?? "current",
    };
    state.weStartedEngine = false;
    state.phase = "idle";
    auditStrata(
      deps,
      "envoy_local.strata.update",
      `engine updated${info.offeredVersion ? ` → ${info.offeredVersion}` : ""}`,
    );
    return getEnvoyLocalStrataStatusViaRuntime(state, deps);
  } finally {
    state.operationInProgress = false;
    state.download = null;
  }
}

/**
 * Full uninstall: stop (when we own the process) → clear provider if selected
 * → remove CLI install dir → optionally wipe model data → disable config.
 */
export async function uninstallEnvoyLocalStrataViaRuntime(
  state: EnvoyLocalStrataRuntimeState,
  deps: EnvoyLocalStrataRegisterDeps,
  params: UninstallEnvoyLocalStrataParams = {},
): Promise<EnvoyLocalStrataStatus> {
  if (state.operationInProgress) {
    return getEnvoyLocalStrataStatusViaRuntime(state, deps);
  }
  const status = await getEnvoyLocalStrataStatusViaRuntime(state, deps);
  if (status.borrowed && status.running) {
    state.lastError = {
      kind: "engine-busy",
      params: { reason: "borrowed" },
      at: new Date().toISOString(),
    };
    return getEnvoyLocalStrataStatusViaRuntime(state, deps);
  }
  if (state.weStartedEngine || status.running) {
    await stopEnvoyLocalStrataViaRuntime(state, deps);
  }

  if (status.providerSelected) {
    await deps.saveModelProviders({ mode: "disabled" });
  }

  const engineRoot = engineRootFor(deps.getProfileDir()).dir;
  const installDir = envoyLocalStrataInstallDir(engineRoot);
  const dataDir = envoyLocalStrataDataDir(engineRoot);
  await rm(installDir, { recursive: true, force: true });
  if (params.deleteModels === true) {
    await rm(dataDir, { recursive: true, force: true });
  }
  // Wipe cached archives so a later Install re-fetches (CDN may have moved).
  await rm(`${engineRoot}/archives`, { recursive: true, force: true }).catch(
    () => undefined,
  );

  await deps.saveEnvoyLocalStrataConfig({
    enabled: false,
    activeFamilyId: undefined,
    activeModelId: undefined,
    apiKey: undefined,
    cliVersion: undefined,
    packReady: undefined,
  } as Parameters<EnvoyLocalStrataRuntimeDeps["saveEnvoyLocalStrataConfig"]>[0]);

  state.cliVersion = undefined;
  state.cliVersionProbedFor = undefined;
  state.weStartedEngine = false;
  state.updateInfo = null;
  state.lastError = null;
  state.phase = "disabled";
  auditStrata(
    deps,
    "envoy_local.strata.uninstall",
    params.deleteModels
      ? "CLI + model packs removed"
      : "CLI removed (model packs kept)",
  );
  return getEnvoyLocalStrataStatusViaRuntime(state, deps);
}

/**
 * Envoy Local Strata runtime (Phase 71).
 * 71A scope: status + catalog. Install (71B) and launch/stop (71C) build on
 * the paths, config read, and probes owned here.
 *
 * Lifecycle policy: an engine answering on our port that we did not start is
 * BORROWED — probe it, never kill it. `strata` CLI orchestration always uses
 * the absolute install path with argv arrays (see envoy-local-strata-cli.ts).
 */
import { join } from "node:path";
import {
  inferModelProviderPreset,
  normalizeEnvoyLocalStrataConfig,
  type EnvoyLocalStrataConfig,
  type EnvoyLocalStrataDownloadProgress,
  type EnvoyLocalStrataError,
  type EnvoyLocalStrataPhase,
  type EnvoyLocalStrataStatus,
  type EnvoyLocalStrataUpdateInfo,
  type ListEnvoyLocalStrataCatalogResult,
  type ModelProviderConfig,
} from "@envoymesh/api";
import { createAuditEvent, type AuditEvent } from "@envoymesh/local-store";
import {
  ENVOY_LOCAL_STRATA_PORT,
  envoyLocalStrataOpenAiBaseUrl,
} from "@envoymesh/node-core";
import { engineRootFor } from "./engine-root.js";
import {
  detectEnvoyLocalPlatform,
  type EnvoyLocalPlatform,
} from "./envoy-local-platform.js";
import { detectEnvoyLocalHardware } from "./envoy-local-hw.js";
import { resolveEnvoyLocalDownloadRegion } from "./envoy-local-mirrors.js";
import { envoyLocalStrataPlatformKey } from "./envoy-local-strata-manifest.js";
import {
  resolveStrataCliPath,
  strataCliVersion,
} from "./envoy-local-strata-cli.js";
import { listEnvoyLocalStrataCatalogWithFit } from "./envoy-local-strata-catalog.js";

export interface EnvoyLocalStrataRuntimeDeps {
  getProfileDir: () => string;
  loadEnvoyLocalStrataConfig: () => Promise<EnvoyLocalStrataConfig | undefined>;
  saveEnvoyLocalStrataConfig: (patch: EnvoyLocalStrataConfig) => Promise<void>;
  /** 71D — Settings → AI provider config (for the providerSelected flag). */
  loadModelProviders?: () => Promise<ModelProviderConfig | undefined>;
  /** 71F — audit trail for engine lifecycle events (fire-and-forget). */
  appendAudit?: (event: AuditEvent) => Promise<void> | void;
}

/**
 * 71F audit hook — summaries only: never the API key, never payloads,
 * never raw CLI output. Best-effort: audit failure must not break the
 * engine action it describes.
 */
export function auditStrata(
  deps: EnvoyLocalStrataRuntimeDeps,
  type:
    | "envoy_local.strata.install"
    | "envoy_local.strata.download"
    | "envoy_local.strata.start"
    | "envoy_local.strata.stop"
    | "envoy_local.strata.register"
    | "envoy_local.strata.uninstall"
    | "envoy_local.strata.update"
    | "envoy_local.strata.error",
  summary: string,
  outcome: "record" | "deny" = "record",
): void {
  if (!deps.appendAudit) return;
  try {
    const result = deps.appendAudit(
      createAuditEvent({
        type,
        direction: "local",
        outcome,
        summary: summary.slice(0, 300),
      }),
    );
    // An async audit-store failure must never surface as an unhandled
    // rejection — audit is observability, not part of the action.
    if (result instanceof Promise) result.catch(() => undefined);
  } catch {
    /* audit must never break the engine action */
  }
}

export interface EnvoyLocalStrataRuntimeState {
  platform?: EnvoyLocalPlatform;
  lastError: EnvoyLocalStrataError | null;
  /** Cached CLI version — probing spawns a process, so do it once per path. */
  cliVersion?: string;
  cliVersionProbedFor?: string;
  /** True when THIS node process started the engine (71C); else borrowed. */
  weStartedEngine: boolean;
  /** 71B/71C set this while install/download/launch is in flight. */
  operationInProgress: boolean;
  phase: EnvoyLocalStrataPhase;
  /** Live install/download progress for status polling. */
  download: EnvoyLocalStrataDownloadProgress | null;
  /** Aborts the in-flight install/download (user cancel). */
  abort: AbortController | null;
  /** Detached install job — tests await it; status polls the flags. */
  installPromise: Promise<void> | null;
  /** Detached 71C launch/download job. */
  launchPromise: Promise<void> | null;
  /** Last engine-lane update probe (`checkEnvoyLocalStrataUpdate`). */
  updateInfo: EnvoyLocalStrataUpdateInfo | null;
}

export function createEnvoyLocalStrataRuntimeState(): EnvoyLocalStrataRuntimeState {
  return {
    lastError: null,
    weStartedEngine: false,
    operationInProgress: false,
    phase: "idle",
    download: null,
    abort: null,
    installPromise: null,
    launchPromise: null,
    updateInfo: null,
  };
}

/** Absolute strata-control install dir under the shared engine root. */
export function envoyLocalStrataInstallDir(engineRoot: string): string {
  return join(engineRoot, "strata");
}

/** Absolute model-pack data dir (passed to `strata launch --data-dir`). */
export function envoyLocalStrataDataDir(engineRoot: string): string {
  return join(engineRoot, "strata-data");
}

interface StrataProbe {
  running: boolean;
  /** Models currently loaded — empty list means the engine is asleep. */
  modelCount?: number;
  /**
   * True when the server answered 200 to a probe that carried our pinned
   * key — the engine is OURS (same install, same data dir, same key), even
   * when this node process did not start it (it outlived a restart).
   */
  keyAccepted?: boolean;
}

/**
 * Something answers on the Strata port (ours or borrowed). We pin an API key
 * on launch, so the probe sends it when known; a 401 still means "running"
 * (another product's engine with a different key — borrowed).
 */
async function probeStrataModels(
  endpoint: string,
  apiKey?: string,
): Promise<StrataProbe> {
  try {
    const res = await fetch(`${endpoint.replace(/\/$/, "")}/models`, {
      ...(apiKey ? { headers: { authorization: `Bearer ${apiKey}` } } : {}),
      signal: AbortSignal.timeout(2_500),
    });
    if (!res.ok) {
      return { running: res.status === 401 || res.status === 403 };
    }
    const body = (await res.json().catch(() => undefined)) as
      | { data?: unknown[] }
      | undefined;
    return {
      running: true,
      ...(apiKey ? { keyAccepted: true } : {}),
      ...(Array.isArray(body?.data) ? { modelCount: body.data.length } : {}),
    };
  } catch {
    return { running: false };
  }
}

export async function getEnvoyLocalStrataStatusViaRuntime(
  state: EnvoyLocalStrataRuntimeState,
  deps: EnvoyLocalStrataRuntimeDeps,
): Promise<EnvoyLocalStrataStatus> {
  const cfg = normalizeEnvoyLocalStrataConfig(
    await deps.loadEnvoyLocalStrataConfig(),
  );
  const platform = state.platform ?? detectEnvoyLocalPlatform();
  const platformSupported = envoyLocalStrataPlatformKey(platform) !== undefined;
  const engineRoot = engineRootFor(deps.getProfileDir()).dir;
  const installDir = envoyLocalStrataInstallDir(engineRoot);
  const endpoint = envoyLocalStrataOpenAiBaseUrl(ENVOY_LOCAL_STRATA_PORT);

  const cliPath = platformSupported
    ? resolveStrataCliPath(installDir)
    : undefined;
  const cliInstalled = cliPath !== undefined;
  if (cliPath && state.cliVersionProbedFor !== cliPath) {
    state.cliVersion = await strataCliVersion(cliPath);
    state.cliVersionProbedFor = cliPath;
  }
  if (!cliPath) {
    state.cliVersion = undefined;
    state.cliVersionProbedFor = undefined;
  }

  const probe = await probeStrataModels(endpoint, cfg.apiKey);
  const running = probe.running;
  // Adopt an engine that accepts our pinned key even when THIS process did
  // not start it — the engine outlived a node restart, and it serves our
  // data dir with our key, so lifecycle actions (stop/halt) stay legitimate.
  // An engine that rejects the key belongs to another product: borrowed.
  if (running && probe.keyAccepted && !state.weStartedEngine) {
    state.weStartedEngine = true;
  }
  const borrowed = running && !state.weStartedEngine;
  const sleeping = running && probe.modelCount === 0;

  let phase: EnvoyLocalStrataPhase;
  if (state.operationInProgress) {
    phase = state.phase;
  } else if (!cfg.enabled) {
    phase = "disabled";
  } else if (running) {
    phase = sleeping ? "sleeping" : "ready";
  } else if (state.lastError) {
    phase = "error";
  } else {
    phase = "idle";
  }

  const hardware = detectEnvoyLocalHardware(platform);
  const downloadRegion = resolveEnvoyLocalDownloadRegion({
    preference: cfg.downloadRegion,
  });

  let providerSelected: boolean | undefined;
  if (deps.loadModelProviders) {
    try {
      const mp = await deps.loadModelProviders();
      providerSelected = inferModelProviderPreset(mp).id === "envoy-local-strata";
    } catch {
      providerSelected = undefined;
    }
  }

  return {
    enabled: cfg.enabled,
    platformSupported,
    cliInstalled,
    ...(state.cliVersion ? { cliVersion: state.cliVersion } : {}),
    running,
    sleeping,
    borrowed,
    phase,
    port: ENVOY_LOCAL_STRATA_PORT,
    endpoint,
    ...(cfg.activeFamilyId ? { activeFamilyId: cfg.activeFamilyId } : {}),
    ...(cfg.activeModelId ? { activeModelId: cfg.activeModelId } : {}),
    ...(cliInstalled ? { dataDir: envoyLocalStrataDataDir(engineRoot) } : {}),
    lastError: state.lastError,
    download: state.download,
    operationInProgress: state.operationInProgress,
    hardwareSummary: hardware.summary,
    downloadRegion,
    downloadRegionPreference: cfg.downloadRegion ?? "auto",
    ...(providerSelected !== undefined ? { providerSelected } : {}),
    ...(state.updateInfo ? { updateAvailable: state.updateInfo } : {}),
  };
}

export async function listEnvoyLocalStrataCatalogViaRuntime(
  state: EnvoyLocalStrataRuntimeState,
): Promise<ListEnvoyLocalStrataCatalogResult> {
  const platform = state.platform ?? detectEnvoyLocalPlatform();
  const hardware = detectEnvoyLocalHardware(platform);
  return {
    families: listEnvoyLocalStrataCatalogWithFit(hardware),
    hardwareSummary: hardware.summary,
  };
}

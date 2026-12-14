/**
 * Phase 71 — Envoy Local Strata (downloadable Strata engine) wire types.
 * The strata-control CLI and model packs are never packaged; they live under
 * the shared runtime root after an explicit user install.
 *
 * Error reporting contract: the node emits an enumerated `kind` plus optional
 * machine-readable `params` — never prose. Social maps kinds to localized,
 * end-user-first copy via `friendlyStrataError` (display.ts).
 */

/** Coarse lifecycle for the Strata engine (UI badges + progress). */
export type EnvoyLocalStrataPhase =
  | "idle"
  /** strata-control archive download / verify / unpack in flight. */
  | "installing-cli"
  /** Model pack download in flight (via `strata launch`). */
  | "downloading-model"
  /** Launch command accepted; waiting for the HTTP server to answer. */
  | "starting"
  /** Server answers and a model is loaded. */
  | "ready"
  /** Server answers but the model was idle-unloaded (reloads on demand). */
  | "sleeping"
  | "error"
  | "disabled";

/**
 * Enumerated error kinds — the ONLY error surface the node may emit.
 * Keep this list complete: the UI localizes by kind and falls back to
 * a generic message for anything unrecognized.
 */
export type EnvoyLocalStrataErrorKind =
  /** strata binary missing at the expected install path. */
  | "cli-not-installed"
  /** This OS/arch has no strata-control build (Intel Mac, Windows ARM, …). */
  | "platform-unsupported"
  /** Download failed or the archive is unusable (params.stage: cli | model). */
  | "download-failed"
  /** Downloaded archive digest differs from the pinned manifest. */
  | "checksum-mismatch"
  /** Not enough free disk for the planned download. */
  | "disk-insufficient"
  /** Engine busy (GPU reload) — Strata answered 503 + Retry-After. */
  | "engine-busy"
  /** Remote host unreachable / connection failed. */
  | "network-unreachable"
  /** strata CLI reported a structured error (params.code / params.message). */
  | "cli-error"
  /** CLI or HTTP probe exceeded its deadline. */
  | "timeout"
  | "unknown";

export interface EnvoyLocalStrataError {
  kind: EnvoyLocalStrataErrorKind;
  /** Machine-readable extras, e.g. { code, message, retryAfterSeconds, requiredBytes, freeBytes }. */
  params?: Record<string, string | number | boolean>;
  /** ISO 8601 timestamp of when the error was recorded. */
  at: string;
}

export interface EnvoyLocalStrataDownloadProgress {
  phase: EnvoyLocalStrataPhase;
  /** 0–1 when known. */
  fraction?: number;
  bytesReceived?: number;
  bytesTotal?: number;
  label?: string;
}

export interface EnvoyLocalStrataStatus {
  /** User opt-in: Strata engine should be usable when ready. */
  enabled: boolean;
  /** True when this OS/arch has a pinned strata-control build. */
  platformSupported: boolean;
  /** strata binary exists at the install path. */
  cliInstalled: boolean;
  /** Reported by `strata --version` when the CLI is installed. */
  cliVersion?: string;
  /** HTTP server answers on the Strata port. */
  running: boolean;
  /** Server alive but model idle-unloaded (reloads on next request). */
  sleeping: boolean;
  /**
   * True when something answers on the port but this node did not start it
   * (borrowed engine — probes only, never killed by us).
   */
  borrowed: boolean;
  phase: EnvoyLocalStrataPhase;
  port: number;
  /** OpenAI-compatible base URL, e.g. http://127.0.0.1:18792/v1 */
  endpoint: string;
  activeFamilyId?: string;
  activeModelId?: string;
  /** Absolute path of the strata data dir (model packs live here). */
  dataDir?: string;
  lastError?: EnvoyLocalStrataError | null;
  download?: EnvoyLocalStrataDownloadProgress | null;
  /** True while install / download / launch holds an in-process operation. */
  operationInProgress?: boolean;
  /** Detected machine summary for model sizing (e.g. "Metal · 36 GB unified"). */
  hardwareSummary?: string;
  /**
   * Effective download region for CLI archive + model packs:
   * `cn` uses GitHub proxies / ModelScope, `global` goes direct.
   */
  downloadRegion?: "cn" | "global";
  /** Settings preference (`auto` = locale / timezone heuristics). */
  downloadRegionPreference?: "auto" | "cn" | "global";
  /**
   * True when Settings → AI currently points at the `envoy-local-strata`
   * provider preset (manually selected via "Use Strata now"). Serving while
   * false = the "Not registered" state — registerEnvoyLocalStrataProvider
   * restores it, never automatically.
   */
  providerSelected?: boolean;
  /**
   * Result of the last `checkEnvoyLocalStrataUpdate` (engine lane only —
   * Control stays on our CDN / pin path, never upstream self-update).
   */
  updateAvailable?: EnvoyLocalStrataUpdateInfo | null;
}

/** Engine-lane update probe (`strata update --check --no-control`). */
export interface EnvoyLocalStrataUpdateInfo {
  /** True when the signed feed offers a newer (or first) engine for this PC. */
  updateAvailable: boolean;
  /** Currently installed engine version, when known. */
  installedVersion?: string;
  /** Version the feed offers for this PC, when known. */
  offeredVersion?: string;
  /** Human status from upstream (`current`, `available`, `none-for-this-pc`, …). */
  status?: string;
}

/** Persisted under node-config.json (`envoyLocalStrata`). */
export interface EnvoyLocalStrataConfig {
  /** Opt-in: install/start the Strata engine when asked or on node boot. */
  enabled?: boolean;
  /** Catalog family id selected for serving. */
  activeFamilyId?: string;
  /** Model id within the family (e.g. the Coder variant). */
  activeModelId?: string;
  /**
   * API key pinned after first launch (`--api-key`). Generated once per
   * install; never rotated unless the user asks.
   */
  apiKey?: string;
  /** Installed strata-control version (informational, for update checks). */
  cliVersion?: string;
  /**
   * True after a download+serve of the active family completed at least once
   * — the boot-start guard (boot must never trigger a model download).
   * Cleared when the selection changes or the active pack is removed.
   */
  packReady?: boolean;
  /**
   * CLI + model download mirrors: `auto` (default), `cn`, or `global`.
   */
  downloadRegion?: "auto" | "cn" | "global";
}

export function normalizeEnvoyLocalStrataConfig(
  value: EnvoyLocalStrataConfig | undefined,
): Required<Pick<EnvoyLocalStrataConfig, "enabled">> & EnvoyLocalStrataConfig {
  const downloadRegion =
    value?.downloadRegion === "cn" || value?.downloadRegion === "global"
      ? value.downloadRegion
      : value?.downloadRegion === "auto"
        ? "auto"
        : undefined;
  return {
    enabled: value?.enabled === true,
    ...(value?.activeFamilyId?.trim()
      ? { activeFamilyId: value.activeFamilyId.trim() }
      : {}),
    ...(value?.activeModelId?.trim()
      ? { activeModelId: value.activeModelId.trim() }
      : {}),
    ...(value?.apiKey?.trim() ? { apiKey: value.apiKey.trim() } : {}),
    ...(value?.cliVersion?.trim() ? { cliVersion: value.cliVersion.trim() } : {}),
    ...(value?.packReady === true ? { packReady: true } : {}),
    ...(downloadRegion ? { downloadRegion } : {}),
  };
}

/** Catalog entry — one servable family (or family variant) from the design. */
export interface EnvoyLocalStrataCatalogFamily {
  id: string;
  /** Strata CLI `--family` id (`qwen`, `coder`, `inkling-2-mini`, …). */
  family: string;
  /** Strata CLI `--model` quant id for this machine (materialized catalog rows). */
  model?: string;
  label: string;
  /** Short description for Settings. */
  description: string;
  /** Approximate on-disk pack size (bytes) — disk pre-flight + UI. */
  approxBytes: number;
  /**
   * Minimum effective memory (unified RAM / VRAM) for a comfortable fit.
   * Below this the entry shows as "tight" or "does not fit".
   */
  minEffectiveMemoryBytes: number;
  /** Tags for search / badges (size tier, coder, …). */
  tags: string[];
}

/** Fit classification for one catalog family on the detected hardware. */
export type EnvoyLocalStrataFit = "fits" | "tight" | "does-not-fit";

export interface EnvoyLocalStrataCatalogEntry extends EnvoyLocalStrataCatalogFamily {
  fit: EnvoyLocalStrataFit;
}

export interface ListEnvoyLocalStrataCatalogResult {
  families: EnvoyLocalStrataCatalogEntry[];
  /** Detected machine summary, e.g. "Metal · 36 GB unified". */
  hardwareSummary?: string;
}

export interface DownloadEnvoyLocalStrataModelParams {
  /** Catalog family id (see listEnvoyLocalStrataCatalog). */
  familyId: string;
}

export interface SetEnvoyLocalStrataActiveModelParams {
  familyId: string;
  /** Optional variant within the family (e.g. "Coder"). */
  modelId?: string;
}

export interface UninstallEnvoyLocalStrataModelParams {
  familyId: string;
}

/** Full uninstall of the Strata CLI (+ optional model packs). */
export interface UninstallEnvoyLocalStrataParams {
  /**
   * When true, also delete `<engineRoot>/strata-data` (model packs).
   * When false, keep weights so a later Install can reuse them.
   */
  deleteModels?: boolean;
}

export interface SetEnvoyLocalStrataDownloadRegionParams {
  /** `auto` = locale/timezone heuristics; `cn`/`global` force the mirror lane. */
  region: "auto" | "cn" | "global";
}

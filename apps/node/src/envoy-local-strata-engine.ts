/**
 * Strata model lifecycle (Phase 71C) — download / start / stop / uninstall
 * via the strata-control CLI. Every engine action goes through
 * `strata launch … --yes --no-tui --output json` with argv arrays; downloads
 * stream (runStrataCliStreaming) so multi-GB packs never hit a buffer cap.
 *
 * Key policy: one API key per install — generated once, persisted in
 * node-config, pinned with `--api-key` on every launch (never `--new-key`,
 * which would rotate it and strand the other products on this machine).
 */
import { randomBytes } from "node:crypto";
import { readdir, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import type {
  DownloadEnvoyLocalStrataModelParams,
  EnvoyLocalStrataErrorKind,
  EnvoyLocalStrataStatus,
  SetEnvoyLocalStrataActiveModelParams,
  UninstallEnvoyLocalStrataModelParams,
} from "@envoymesh/api";
import { ENVOY_LOCAL_STRATA_PORT } from "@envoymesh/node-core";
import { engineRootFor } from "./engine-root.js";
import { resolveEnvoyLocalDownloadRegion } from "./envoy-local-mirrors.js";
import {
  runStrataCli,
  runStrataCliStreaming,
  resolveStrataCliPath,
  type StrataCliResult,
} from "./envoy-local-strata-cli.js";
import {
  getEnvoyLocalStrataCatalogFamily,
  resolveEnvoyLocalStrataLaunchSpec,
  type EnvoyLocalStrataLaunchSpec,
} from "./envoy-local-strata-catalog.js";
import { envoyLocalStrataPlatformKey } from "./envoy-local-strata-manifest.js";
import { detectEnvoyLocalHardware } from "./envoy-local-hw.js";
import { detectEnvoyLocalPlatform } from "./envoy-local-platform.js";
import {
  auditStrata,
  envoyLocalStrataDataDir,
  envoyLocalStrataInstallDir,
  getEnvoyLocalStrataStatusViaRuntime,
  type EnvoyLocalStrataRuntimeDeps,
  type EnvoyLocalStrataRuntimeState,
} from "./envoy-local-strata-runtime.js";

/** Readiness poll deadline after a successful launch (cold loads are slow). */
const READY_DEADLINE_MS = 600_000;
/** Disk pre-flight headroom over the planned download size. */
const DISK_HEADROOM_FACTOR = 1.15;

class StrataEngineError extends Error {
  constructor(
    readonly kind: EnvoyLocalStrataErrorKind,
    message: string,
    readonly params?: Record<string, string | number | boolean>,
  ) {
    super(message);
  }
}

/** Launch argv shared by download/start (never a shell). */
export function buildStrataLaunchArgs(opts: {
  family: string;
  model?: string;
  dataDir: string;
  port: number;
  apiKey: string;
  plan?: boolean;
  stop?: boolean;
}): string[] {
  const args = ["launch"];
  if (opts.stop) {
    args.push("--stop", "--data-dir", opts.dataDir);
    return args;
  }
  args.push("--family", opts.family);
  if (opts.model) args.push("--model", opts.model);
  args.push("--data-dir", opts.dataDir);
  if (opts.plan) {
    args.push("--plan");
    return args;
  }
  args.push(
    "--port",
    String(opts.port),
    "--access",
    "local",
    "--vision",
    "off",
    "--api-key",
    opts.apiKey,
    "--yes",
  );
  return args;
}

/**
 * Best-effort planned-download size from `strata launch --plan` output.
 * Verified against upstream v0.2.29 (`strata_cli/launch/runner.py` `plan()`):
 * the envelope carries the plan at the TOP LEVEL (`{"ok":true,"plan":{…}}`
 * — surfaced as `data.plan` by the CLI adapter) with the download size at
 * `plan.download.gb` (float GB, null when indeterminate) and the full model
 * size at `plan.model.model_gb`. GB values are bounded well above any real
 * model so a byte count under a `gb` key is ignored rather than squared;
 * byte spellings win when both are present. Unknown shapes skip the gate.
 */
export function parseStrataPlanBytes(data: unknown): number | undefined {
  if (!data || typeof data !== "object") return undefined;
  const record = data as Record<string, unknown>;
  for (const candidate of planSizeRecords(record)) {
    const byteKeys = [
      "downloadBytes",
      "download_bytes",
      "sizeBytes",
      "size_bytes",
      "totalBytes",
      "total_bytes",
      "bytes",
    ];
    const fromBytes = pickPlanNumber(candidate, byteKeys);
    if (fromBytes !== undefined) return fromBytes;
    const gbKeys = [
      "downloadGb",
      "download_gb",
      "sizeGb",
      "size_gb",
      "totalGb",
      "total_gb",
      "gb",
      "modelGb",
      "model_gb",
    ];
    const fromGb = pickPlanNumber(candidate, gbKeys, 2_000);
    if (fromGb !== undefined) return Math.ceil(fromGb * 1e9);
    // A definitive zero on a download-size key means "nothing to fetch"
    // (upstream's plan.download.gb === 0 when the pack is on disk) — skip
    // the gate rather than fall through to the full-model size. A model_gb
    // of 0 is nonsense, not a definitive zero, so it stays excluded.
    if (
      hasPlanZero(candidate, byteKeys) ||
      hasPlanZero(candidate, gbKeys.slice(0, -2))
    ) {
      return undefined;
    }
  }
  return undefined;
}

/**
 * Search order: the record itself, a nested `plan` object, then the real
 * v0.2.29 carriers `plan.download` (bytes to fetch now — accounts for parts
 * already on disk, so it wins over the full-model size) and `plan.model`.
 */
function planSizeRecords(record: Record<string, unknown>): Record<string, unknown>[] {
  const records: Record<string, unknown>[] = [record];
  const plan = record.plan;
  if (plan && typeof plan === "object") {
    const planRecord = plan as Record<string, unknown>;
    records.push(planRecord);
    const download = planRecord.download;
    if (download && typeof download === "object") {
      records.push(download as Record<string, unknown>);
    }
    const model = planRecord.model;
    if (model && typeof model === "object") {
      records.push(model as Record<string, unknown>);
    }
  }
  const download = record.download;
  if (download && typeof download === "object") {
    records.push(download as Record<string, unknown>);
  }
  return records;
}

function pickPlanNumber(
  record: Record<string, unknown>,
  keys: string[],
  maxExclusive?: number,
): number | undefined {
  for (const key of keys) {
    const value = record[key];
    if (
      typeof value === "number" &&
      Number.isFinite(value) &&
      value > 0 &&
      (maxExclusive === undefined || value < maxExclusive)
    ) {
      return value;
    }
  }
  return undefined;
}

/** True when any key holds exactly 0 — a definitive "nothing to download". */
function hasPlanZero(record: Record<string, unknown>, keys: string[]): boolean {
  return keys.some((key) => record[key] === 0);
}

/**
 * Free bytes on the volume holding `dir`. The data dir may not exist before
 * the first launch, so walk up to the nearest existing ancestor; undefined
 * when no probe succeeds (the gate then skips rather than blocks).
 */
async function probeFreeBytes(dir: string): Promise<number | undefined> {
  let candidate = dir;
  for (let depth = 0; depth < 10; depth++) {
    try {
      const { statfs } = await import("node:fs/promises");
      const s = await statfs(candidate);
      const free = Number(s.bfree) * Number(s.bsize);
      return Number.isFinite(free) ? free : undefined;
    } catch {
      const parent = dirname(candidate);
      if (parent === candidate) return undefined;
      candidate = parent;
    }
  }
  return undefined;
}

/** Persisted key, generating + saving on first use. */
async function ensureStrataApiKey(
  deps: EnvoyLocalStrataRuntimeDeps,
): Promise<string> {
  const cfg = await deps.loadEnvoyLocalStrataConfig();
  const existing = cfg?.apiKey?.trim();
  if (existing) return existing;
  const generated = randomBytes(24).toString("hex");
  await deps.saveEnvoyLocalStrataConfig({ apiKey: generated });
  return generated;
}

function mapCliFailure(result: Exclude<StrataCliResult, { ok: true }>): StrataEngineError {
  if (result.kind === "cli-error") {
    // "no engine for this computer" — no build can serve this machine.
    if (result.code === "no-engine") {
      return new StrataEngineError("platform-unsupported", result.message, {
        code: result.code,
      });
    }
    return new StrataEngineError("cli-error", result.message, {
      code: result.code,
      message: result.message.slice(0, 300),
    });
  }
  if (result.kind === "timeout") {
    return new StrataEngineError("timeout", result.message);
  }
  if (result.kind === "aborted") {
    return new StrataEngineError("unknown", "aborted");
  }
  return new StrataEngineError("unknown", `${result.kind}: ${"message" in result ? result.message : result.raw}`.slice(0, 300));
}

/**
 * Wait for the engine to answer `/v1/models` with our key. A 503 +
 * Retry-After means the GPU is busy reloading — wait and keep polling
 * (mapped to engine-busy only when the deadline expires).
 */
async function waitForEngineReady(params: {
  endpoint: string;
  apiKey: string;
  deadlineMs: number;
  signal?: AbortSignal;
}): Promise<void> {
  const deadline = Date.now() + params.deadlineMs;
  let lastBusyRetryAfter = 0;
  for (;;) {
    if (params.signal?.aborted) {
      throw new StrataEngineError("unknown", "aborted");
    }
    try {
      const res = await fetch(`${params.endpoint}/models`, {
        headers: { authorization: `Bearer ${params.apiKey}` },
        signal: AbortSignal.timeout(3_000),
      });
      if (res.ok) return;
      if (res.status === 503) {
        const retryAfter = Number(res.headers.get("retry-after") ?? "0");
        lastBusyRetryAfter = Number.isFinite(retryAfter) ? retryAfter : 0;
        await new Promise((r) =>
          setTimeout(r, Math.min(Math.max(lastBusyRetryAfter, 1), 30) * 1000),
        );
      } else {
        await new Promise((r) => setTimeout(r, 1_000));
      }
    } catch {
      await new Promise((r) => setTimeout(r, 1_000));
    }
    if (Date.now() > deadline) {
      if (lastBusyRetryAfter > 0) {
        throw new StrataEngineError("engine-busy", "engine busy past deadline", {
          retryAfterSeconds: lastBusyRetryAfter,
        });
      }
      throw new StrataEngineError("timeout", "engine did not become ready", {
        deadlineMs: params.deadlineMs,
      });
    }
  }
}

interface LaunchContext {
  cliPath: string;
  dataDir: string;
  apiKey: string;
  port: number;
}

async function resolveLaunchContext(
  state: EnvoyLocalStrataRuntimeState,
  deps: EnvoyLocalStrataRuntimeDeps,
): Promise<LaunchContext> {
  const platform = state.platform ?? detectEnvoyLocalPlatform();
  if (!envoyLocalStrataPlatformKey(platform)) {
    throw new StrataEngineError("platform-unsupported", "no build for platform", {
      os: platform.os,
      arch: platform.arch,
    });
  }
  const engineRoot = engineRootFor(deps.getProfileDir()).dir;
  const cliPath = resolveStrataCliPath(envoyLocalStrataInstallDir(engineRoot));
  if (!cliPath) {
    throw new StrataEngineError("cli-not-installed", "strata CLI missing");
  }
  const apiKey = await ensureStrataApiKey(deps);
  return {
    cliPath,
    dataDir: envoyLocalStrataDataDir(engineRoot),
    apiKey,
    port: ENVOY_LOCAL_STRATA_PORT,
  };
}

function launchSpecForCatalogId(
  catalogId: string,
  platform = detectEnvoyLocalPlatform(),
): EnvoyLocalStrataLaunchSpec {
  const base = getEnvoyLocalStrataCatalogFamily(catalogId);
  if (!base) {
    throw new Error(`unknown Strata family: ${catalogId}`);
  }
  const hardware = detectEnvoyLocalHardware(platform);
  const spec = resolveEnvoyLocalStrataLaunchSpec(
    catalogId,
    base.family,
    hardware,
  );
  if (!spec) {
    throw new Error(`no Strata quant for family: ${catalogId}`);
  }
  return spec;
}

/** Persisted Strata `--model` wins after install; else hardware tier pick. */
function launchSpecForActivePack(
  catalogId: string,
  activeModelId: string | undefined,
  platform = detectEnvoyLocalPlatform(),
): EnvoyLocalStrataLaunchSpec {
  const spec = launchSpecForCatalogId(catalogId, platform);
  const quant = activeModelId?.trim();
  return quant ? { ...spec, model: quant } : spec;
}

/** Disk pre-flight: planned size × headroom must fit (gate skips when plan is unknown). */
async function checkDiskForPlan(
  ctx: LaunchContext,
  launch: Pick<EnvoyLocalStrataLaunchSpec, "family" | "model">,
): Promise<void> {
  const planResult = await runStrataCli(
    ctx.cliPath,
    buildStrataLaunchArgs({
      family: launch.family,
      model: launch.model,
      dataDir: ctx.dataDir,
      port: ctx.port,
      apiKey: ctx.apiKey,
      plan: true,
    }),
    { timeoutMs: 60_000 },
  );
  if (!planResult.ok) {
    // A CLI-level "cannot plan" is authoritative; a missing plan shape is not.
    if (planResult.kind === "cli-error") throw mapCliFailure(planResult);
    return;
  }
  const planBytes = parseStrataPlanBytes(planResult.data);
  if (!planBytes) return;
  const requiredBytes = Math.ceil(planBytes * DISK_HEADROOM_FACTOR);
  const freeBytes = await probeFreeBytes(ctx.dataDir);
  if (freeBytes !== undefined && freeBytes < requiredBytes) {
    throw new StrataEngineError("disk-insufficient", "not enough free disk", {
      requiredBytes,
      freeBytes,
      planBytes,
    });
  }
}

/**
 * Progress envelopes → status.download (field shapes are best-effort). The
 * counters may live under `data` or at the envelope top level — accept both.
 */
function progressFromEnvelope(
  state: EnvoyLocalStrataRuntimeState,
  envelope: { data?: unknown },
): void {
  const record = (
    envelope.data && typeof envelope.data === "object" ? envelope.data : envelope
  ) as Record<string, unknown>;
  const received =
    (record.downloadedBytes ?? record.downloaded_bytes ?? record.bytesReceived) as
      | number
      | undefined;
  const total =
    (record.totalBytes ?? record.total_bytes ?? record.bytesTotal) as
      | number
      | undefined;
  const fraction =
    typeof record.fraction === "number"
      ? record.fraction
      : received !== undefined && total
        ? received / total
        : undefined;
  state.download = {
    phase: state.download?.phase ?? "downloading-model",
    ...(state.download?.label ? { label: state.download.label } : {}),
    ...(fraction !== undefined && Number.isFinite(fraction)
      ? { fraction: Math.min(Math.max(fraction, 0), 1) }
      : {}),
    ...(typeof received === "number" ? { bytesReceived: received } : {}),
    ...(typeof total === "number" ? { bytesTotal: total } : {}),
  };
}

const DOWNLOAD_PROGRESS_POLL_MS = 2_000;

/**
 * Recursive byte total of `dir`; 0 when unreadable. Files vanishing
 * mid-download are fine — next tick picks them up. Pure node:fs (mac+win).
 */
async function dirSizeBytes(dir: string): Promise<number> {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return 0;
  }
  let total = 0;
  for (const entry of entries) {
    try {
      if (entry.isDirectory()) {
        total += await dirSizeBytes(join(dir, entry.name));
      } else if (entry.isFile()) {
        total += (await stat(join(dir, entry.name))).size;
      }
    } catch {
      // a part file rotated out from under us — the next tick recounts
    }
  }
  return total;
}

/**
 * Download progress the CLI never prints: upstream quiets the runner's emit
 * in `--output json` mode (verified: `_printer(machine)` drops every event),
 * so the bar is driven by the data dir's size against the catalog estimate.
 * Fraction is capped below 1 — completion is the terminal envelope, not the
 * byte count (the pack can land slightly larger than the estimate). Returns
 * the stop function.
 */
function startDownloadDirPoll(
  state: EnvoyLocalStrataRuntimeState,
  dataDir: string,
  approxBytes: number,
): () => void {
  let stopped = false;
  const timer = setInterval(() => {
    void (async () => {
      if (stopped) return;
      const size = await dirSizeBytes(dataDir);
      if (stopped || !state.download || approxBytes <= 0) return;
      state.download = {
        ...state.download,
        fraction: Math.min(0.99, size / approxBytes),
      };
    })();
  }, DOWNLOAD_PROGRESS_POLL_MS);
  timer.unref?.();
  return () => {
    stopped = true;
    clearInterval(timer);
  };
}

async function runLaunch(
  state: EnvoyLocalStrataRuntimeState,
  deps: EnvoyLocalStrataRuntimeDeps,
  catalogId: string,
  signal: AbortSignal,
  opts?: { preferPersistedQuant?: boolean },
): Promise<void> {
  const base = getEnvoyLocalStrataCatalogFamily(catalogId);
  if (!base) {
    throw new Error(`unknown Strata family: ${catalogId}`);
  }
  const platform = state.platform ?? detectEnvoyLocalPlatform();
  const cfgBefore = await deps.loadEnvoyLocalStrataConfig();
  const launch =
    opts?.preferPersistedQuant === true
      ? launchSpecForActivePack(
          catalogId,
          cfgBefore?.activeModelId,
          platform,
        )
      : launchSpecForCatalogId(catalogId, platform);

  // Clicking Download IS the opt-in (same rule as install): persist enabled
  // up front so a later cancel lands on "idle", not a masked "disabled".
  await deps.saveEnvoyLocalStrataConfig({ enabled: true });
  const ctx = await resolveLaunchContext(state, deps);
  await checkDiskForPlan(ctx, launch);

  const cfg = await deps.loadEnvoyLocalStrataConfig();
  const region = resolveEnvoyLocalDownloadRegion({
    preference: cfg?.downloadRegion,
  });
  const env =
    region === "cn" ? { STRATA_SOURCE: "modelscope" } : undefined;

  state.phase = "downloading-model";
  state.download = {
    phase: "downloading-model",
    label: `Downloading ${base.label}`,
  };
  const stopDirPoll = startDownloadDirPoll(state, ctx.dataDir, launch.approxBytes);
  let result: StrataCliResult;
  try {
    result = await runStrataCliStreaming(
      ctx.cliPath,
      buildStrataLaunchArgs({
        family: launch.family,
        model: launch.model,
        dataDir: ctx.dataDir,
        port: ctx.port,
        apiKey: ctx.apiKey,
      }),
      {
        signal,
        env,
        onEnvelope: (envelope) => progressFromEnvelope(state, envelope),
      },
    );
  } finally {
    stopDirPoll();
  }
  if (!result.ok) {
    if (result.kind === "aborted") {
      throw new StrataEngineError("unknown", "aborted");
    }
    throw mapCliFailure(result);
  }

  await deps.saveEnvoyLocalStrataConfig({
    enabled: true,
    activeFamilyId: catalogId,
    activeModelId: launch.model,
    // The pack survived a full download+serve — boot start is allowed.
    packReady: true,
  });

  state.phase = "starting";
  state.download = { phase: "starting", label: `Starting ${base.label}` };
  await waitForEngineReady({
    endpoint: `http://127.0.0.1:${ctx.port}/v1`,
    apiKey: ctx.apiKey,
    deadlineMs: READY_DEADLINE_MS,
    signal,
  });
  state.weStartedEngine = true;
}

function makeEngineJob(
  state: EnvoyLocalStrataRuntimeState,
  deps: EnvoyLocalStrataRuntimeDeps,
  action: "download" | "start",
  detail: string,
  work: (signal: AbortSignal) => Promise<void>,
): void {
  state.operationInProgress = true;
  state.lastError = null;
  state.abort = new AbortController();
  const signal = state.abort.signal;
  state.launchPromise = work(signal)
    .then(() => {
      if (!signal.aborted) {
        auditStrata(
          deps,
          action === "download"
            ? "envoy_local.strata.download"
            : "envoy_local.strata.start",
          `${action} completed: ${detail}`,
        );
      }
    })
    .catch((err) => {
      if (signal.aborted) {
        state.lastError = null;
        state.phase = "idle";
        return;
      }
      const typed =
        err instanceof StrataEngineError
          ? err
          : new StrataEngineError(
              "unknown",
              (err instanceof Error ? err.message : String(err)).slice(0, 300),
            );
      state.lastError = {
        kind: typed.kind,
        ...(typed.params ? { params: typed.params } : {}),
        at: new Date().toISOString(),
      };
      state.phase = "error";
      auditStrata(
        deps,
        "envoy_local.strata.error",
        `${action} failed (${detail}): kind=${typed.kind}`,
      );
    })
    .finally(() => {
      state.operationInProgress = false;
      state.download = null;
      state.abort = null;
      state.launchPromise = null;
      if (
        state.phase === "downloading-model" ||
        state.phase === "starting"
      ) {
        state.phase = state.lastError
          ? "error"
          : state.weStartedEngine
            ? "ready"
            : "idle";
      }
    });
}

/** True when a launch/download can start (no other op in flight). */
function canStartEngineOp(state: EnvoyLocalStrataRuntimeState): boolean {
  return !state.operationInProgress && !state.installPromise;
}

export async function downloadEnvoyLocalStrataModelViaRuntime(
  state: EnvoyLocalStrataRuntimeState,
  deps: EnvoyLocalStrataRuntimeDeps,
  params: DownloadEnvoyLocalStrataModelParams,
): Promise<EnvoyLocalStrataStatus> {
  const family = getEnvoyLocalStrataCatalogFamily(params.familyId);
  if (!family) {
    throw new Error(`unknown Strata family: ${params.familyId}`);
  }
  if (!canStartEngineOp(state)) {
    return getEnvoyLocalStrataStatusViaRuntime(state, deps);
  }
  makeEngineJob(state, deps, "download", family.label, (signal) =>
    runLaunch(state, deps, params.familyId, signal),
  );
  return getEnvoyLocalStrataStatusViaRuntime(state, deps);
}

export async function startEnvoyLocalStrataViaRuntime(
  state: EnvoyLocalStrataRuntimeState,
  deps: EnvoyLocalStrataRuntimeDeps,
): Promise<EnvoyLocalStrataStatus> {
  if (!canStartEngineOp(state)) {
    return getEnvoyLocalStrataStatusViaRuntime(state, deps);
  }
  const cfg = await deps.loadEnvoyLocalStrataConfig();
  const familyId = cfg?.activeFamilyId?.trim();
  if (!familyId) {
    throw new Error("no active Strata family selected — download one first");
  }
  const family = getEnvoyLocalStrataCatalogFamily(familyId);
  if (!family) {
    throw new Error(`unknown Strata family in config: ${familyId}`);
  }
  makeEngineJob(state, deps, "start", family.label, (signal) =>
    runLaunch(state, deps, familyId, signal, { preferPersistedQuant: true }),
  );
  return getEnvoyLocalStrataStatusViaRuntime(state, deps);
}

export async function stopEnvoyLocalStrataViaRuntime(
  state: EnvoyLocalStrataRuntimeState,
  deps: EnvoyLocalStrataRuntimeDeps,
): Promise<EnvoyLocalStrataStatus> {
  const statusBefore = await getEnvoyLocalStrataStatusViaRuntime(state, deps);
  if (statusBefore.running && !state.weStartedEngine) {
    // Borrowed engine — probe only, never stop another product's server.
    state.lastError = {
      kind: "engine-busy",
      params: { reason: "borrowed" },
      at: new Date().toISOString(),
    };
    auditStrata(
      deps,
      "envoy_local.strata.stop",
      "stop refused: borrowed engine (managed outside EnvoyMesh)",
      "deny",
    );
    return statusBefore;
  }
  let ctx: LaunchContext;
  try {
    ctx = await resolveLaunchContext(state, deps);
  } catch (err) {
    if (
      err instanceof StrataEngineError &&
      (err.kind === "cli-not-installed" || err.kind === "platform-unsupported")
    ) {
      // Nothing of ours can be running — treat stop as satisfied.
      state.weStartedEngine = false;
      state.lastError = null;
      state.phase = "idle";
      return getEnvoyLocalStrataStatusViaRuntime(state, deps);
    }
    throw err;
  }
  const result = await runStrataCli(
    ctx.cliPath,
    buildStrataLaunchArgs({
      family: "unused",
      dataDir: ctx.dataDir,
      port: ctx.port,
      apiKey: ctx.apiKey,
      stop: true,
    }),
    { timeoutMs: 60_000 },
  );
  if (!result.ok) {
    const typed = mapCliFailure(result);
    state.lastError = {
      kind: typed.kind,
      ...(typed.params ? { params: typed.params } : {}),
      at: new Date().toISOString(),
    };
    return getEnvoyLocalStrataStatusViaRuntime(state, deps);
  }
  state.weStartedEngine = false;
  state.lastError = null;
  state.phase = "idle";
  auditStrata(deps, "envoy_local.strata.stop", "engine stopped");
  return getEnvoyLocalStrataStatusViaRuntime(state, deps);
}

export async function uninstallEnvoyLocalStrataModelViaRuntime(
  state: EnvoyLocalStrataRuntimeState,
  deps: EnvoyLocalStrataRuntimeDeps,
  params: UninstallEnvoyLocalStrataModelParams,
): Promise<EnvoyLocalStrataStatus> {
  const family = getEnvoyLocalStrataCatalogFamily(params.familyId);
  if (!family) {
    throw new Error(`unknown Strata family: ${params.familyId}`);
  }
  if (!canStartEngineOp(state)) {
    return getEnvoyLocalStrataStatusViaRuntime(state, deps);
  }
  const cfg = await deps.loadEnvoyLocalStrataConfig();
  // Stop first when we are serving the family being removed.
  if (state.weStartedEngine && cfg?.activeFamilyId === family.id) {
    await stopEnvoyLocalStrataViaRuntime(state, deps);
  }
  let ctx: LaunchContext;
  try {
    ctx = await resolveLaunchContext(state, deps);
  } catch (err) {
    if (
      err instanceof StrataEngineError &&
      (err.kind === "cli-not-installed" || err.kind === "platform-unsupported")
    ) {
      // No CLI means no packs on disk — nothing to remove.
      state.lastError = null;
      return getEnvoyLocalStrataStatusViaRuntime(state, deps);
    }
    throw err;
  }
  const result = await runStrataCli(
    ctx.cliPath,
    ["models", "remove", "--family", family.family],
    { timeoutMs: 120_000 },
  );
  if (!result.ok) {
    const typed = mapCliFailure(result);
    state.lastError = {
      kind: typed.kind,
      ...(typed.params ? { params: typed.params } : {}),
      at: new Date().toISOString(),
    };
    return getEnvoyLocalStrataStatusViaRuntime(state, deps);
  }
  if (cfg?.activeFamilyId === family.id) {
    await deps.saveEnvoyLocalStrataConfig({
      activeFamilyId: undefined,
      activeModelId: undefined,
      packReady: undefined,
    } as Parameters<EnvoyLocalStrataRuntimeDeps["saveEnvoyLocalStrataConfig"]>[0]);
  }
  state.lastError = null;
  auditStrata(deps, "envoy_local.strata.uninstall", `pack removed: ${family.label}`);
  return getEnvoyLocalStrataStatusViaRuntime(state, deps);
}

export async function setEnvoyLocalStrataActiveModelViaRuntime(
  state: EnvoyLocalStrataRuntimeState,
  deps: EnvoyLocalStrataRuntimeDeps,
  params: SetEnvoyLocalStrataActiveModelParams,
): Promise<EnvoyLocalStrataStatus> {
  const family = getEnvoyLocalStrataCatalogFamily(params.familyId);
  if (!family) {
    throw new Error(`unknown Strata family: ${params.familyId}`);
  }
  // Always write activeModelId (undefined clears): switching from a variant
  // back to the base family must not leave a stale variant behind.
  const modelId = params.modelId?.trim();
  await deps.saveEnvoyLocalStrataConfig({
    activeFamilyId: family.id,
    activeModelId: modelId || undefined,
    // Selection changed — whether THAT family's pack is on disk is unknown
    // until a download completes, so boot start must not trust the old flag.
    packReady: undefined,
  } as Parameters<EnvoyLocalStrataRuntimeDeps["saveEnvoyLocalStrataConfig"]>[0]);
  // A running engine keeps serving the old family until explicitly relaunched;
  // 71D wires the "Use Strata now" affordance to that relaunch.
  return getEnvoyLocalStrataStatusViaRuntime(state, deps);
}

export async function setEnvoyLocalStrataDownloadRegionViaRuntime(
  state: EnvoyLocalStrataRuntimeState,
  deps: EnvoyLocalStrataRuntimeDeps,
  params: import("@envoymesh/api").SetEnvoyLocalStrataDownloadRegionParams,
): Promise<EnvoyLocalStrataStatus> {
  await deps.saveEnvoyLocalStrataConfig({ downloadRegion: params.region });
  return getEnvoyLocalStrataStatusViaRuntime(state, deps);
}

export async function cancelEnvoyLocalStrataDownloadViaRuntime(
  state: EnvoyLocalStrataRuntimeState,
  deps: EnvoyLocalStrataRuntimeDeps,
): Promise<EnvoyLocalStrataStatus> {
  state.abort?.abort();
  return getEnvoyLocalStrataStatusViaRuntime(state, deps);
}

/**
 * Boot hook: start the engine only when the user opted in AND the active
 * pack is already on disk (`packReady`). Boot must never trigger a model
 * download — `strata launch` would happily resume one.
 */
export async function maybeStartEnvoyLocalStrataOnBootViaRuntime(
  state: EnvoyLocalStrataRuntimeState,
  deps: EnvoyLocalStrataRuntimeDeps,
): Promise<void> {
  const cfg = await deps.loadEnvoyLocalStrataConfig();
  if (!cfg?.enabled || cfg.packReady !== true || !cfg.activeFamilyId?.trim()) {
    return;
  }
  await startEnvoyLocalStrataViaRuntime(state, deps).catch(() => undefined);
}

/** Process shutdown — stop the engine only when THIS process started it. */
export async function haltEnvoyLocalStrataChildViaRuntime(
  state: EnvoyLocalStrataRuntimeState,
  deps: EnvoyLocalStrataRuntimeDeps,
): Promise<void> {
  if (!state.weStartedEngine) return;
  await stopEnvoyLocalStrataViaRuntime(state, deps).catch(() => undefined);
}

/** Extra deps for the provider-registration RPC (writes Settings → AI). */
export interface EnvoyLocalStrataRegisterDeps extends EnvoyLocalStrataRuntimeDeps {
  saveModelProviders: (
    modelProviders: import("@envoymesh/api").ModelProviderConfig,
  ) => Promise<void>;
}

/**
 * "Use Strata now" — manual provider selection. Points Settings → AI at the
 * serving engine (preset + endpoint + pinned key + served model id). The
 * node NEVER does this on its own: the user may have deliberately switched
 * away, and auto-recreating the entry would fight that choice.
 */
export async function registerEnvoyLocalStrataProviderViaRuntime(
  state: EnvoyLocalStrataRuntimeState,
  deps: EnvoyLocalStrataRegisterDeps,
): Promise<EnvoyLocalStrataStatus> {
  const status = await getEnvoyLocalStrataStatusViaRuntime(state, deps);
  if (!status.running) {
    throw new Error("Strata engine is not running — start it first");
  }
  const cfg = await deps.loadEnvoyLocalStrataConfig();
  const apiKey = cfg?.apiKey?.trim();
  if (!apiKey) {
    throw new Error("Strata engine has no pinned API key yet — start it first");
  }

  // The served model id is whatever the engine reports; when it is asleep
  // (empty list) fall back to the persisted selection / family name.
  let modelName: string | undefined;
  try {
    const res = await fetch(`${status.endpoint}/models`, {
      headers: { authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(2_500),
    });
    if (res.ok) {
      const body = (await res.json().catch(() => undefined)) as
        | { data?: Array<{ id?: unknown }> }
        | undefined;
      const first = body?.data?.[0]?.id;
      if (typeof first === "string" && first.trim()) modelName = first.trim();
    }
  } catch {
    /* fall through to the persisted selection */
  }
  if (!modelName) {
    modelName =
      cfg?.activeModelId?.trim() ||
      cfg?.activeFamilyId?.trim() ||
      undefined;
  }
  if (!modelName) {
    throw new Error("no active Strata family selected — download one first");
  }

  await deps.saveModelProviders({
    mode: "openai-compatible",
    presetId: "envoy-local-strata",
    endpoint: status.endpoint,
    modelName,
    apiKey,
    requireApprovalForCloud: false,
  });
  auditStrata(
    deps,
    "envoy_local.strata.register",
    `provider selected: model=${modelName} endpoint=${status.endpoint}`,
  );
  return getEnvoyLocalStrataStatusViaRuntime(state, deps);
}

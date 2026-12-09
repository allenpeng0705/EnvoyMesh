/**
 * strata-control CLI bootstrap (Phase 71B).
 * Downloads the control archive with our own downloader and unpacks
 * atomically into `<engineRoot>/strata/`. GitHub/proxy bytes are SHA256
 * verified against the in-app pin (fail closed). The operator CDN
 * (`download.envoymesh.cn`, versionless names) is trusted via HTTPS +
 * size/binary checks so China ops can overwrite the site without an app
 * release. NEVER executes upstream install scripts.
 *
 * The RPC returns immediately; the job is detached and Social polls
 * `getEnvoyLocalStrataStatus` (phase "installing-cli" + download progress).
 */
import { chmod, mkdir, rename, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import type {
  EnvoyLocalStrataErrorKind,
  EnvoyLocalStrataStatus,
} from "@envoymesh/api";
import { engineRootFor } from "./engine-root.js";
import { detectEnvoyLocalPlatform } from "./envoy-local-platform.js";
import { resolveEnvoyLocalDownloadRegion } from "./envoy-local-mirrors.js";
import {
  downloadFile,
  extractArchive,
  fileExists,
  sha256File,
} from "./envoy-local-download.js";
import {
  ENVOY_LOCAL_STRATA_MIN_ARCHIVE_BYTES,
  ENVOY_LOCAL_STRATA_MIN_FREE_BYTES,
  assertEnvoyLocalStrataSha256,
  envoyLocalStrataControlCdnArchiveName,
  envoyLocalStrataPlatformKey,
  isEnvoyLocalStrataCdnUrl,
  resolveEnvoyLocalStrataControlAsset,
  resolveEnvoyLocalStrataControlDownloadUrls,
} from "./envoy-local-strata-manifest.js";
import {
  resolveStrataCliPath,
  strataCliVersion,
} from "./envoy-local-strata-cli.js";
import {
  auditStrata,
  envoyLocalStrataInstallDir,
  getEnvoyLocalStrataStatusViaRuntime,
  type EnvoyLocalStrataRuntimeDeps,
  type EnvoyLocalStrataRuntimeState,
} from "./envoy-local-strata-runtime.js";

/** Typed install failure — the wire carries kind + params, never prose. */
class StrataInstallError extends Error {
  constructor(
    readonly kind: EnvoyLocalStrataErrorKind,
    message: string,
    readonly params?: Record<string, string | number | boolean>,
  ) {
    super(message);
  }
}

/** Free bytes under `dir`, or undefined when the probe is unavailable. */
async function probeFreeBytes(dir: string): Promise<number | undefined> {
  try {
    const { statfs } = await import("node:fs/promises");
    const s = await statfs(dir);
    const free = Number(s.bfree) * Number(s.bsize);
    return Number.isFinite(free) ? free : undefined;
  } catch {
    return undefined;
  }
}

function hostLabelForUrl(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

function mapUnexpectedError(err: unknown): StrataInstallError {
  const message = err instanceof Error ? err.message : String(err);
  const httpStatus = /Download failed HTTP (\d{3})/i.exec(message)?.[1];
  if (httpStatus) {
    return new StrataInstallError("download-failed", message, {
      stage: "cli",
      httpStatus: Number(httpStatus),
    });
  }
  if (
    /fetch failed|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN|ENOTFOUND|ECONNRESET|socket hang up/i.test(
      message,
    )
  ) {
    return new StrataInstallError("network-unreachable", message);
  }
  return new StrataInstallError("unknown", message.slice(0, 300));
}

async function runInstall(
  state: EnvoyLocalStrataRuntimeState,
  deps: EnvoyLocalStrataRuntimeDeps,
  signal: AbortSignal,
): Promise<void> {
  // Clicking Install IS the opt-in: persist enabled up front so a later
  // failure/cancel lands on "error"/"idle" instead of masking as "disabled".
  await deps.saveEnvoyLocalStrataConfig({ enabled: true });
  const platform = state.platform ?? detectEnvoyLocalPlatform();
  const asset = resolveEnvoyLocalStrataControlAsset(platform);
  if (!asset) {
    throw new StrataInstallError("platform-unsupported", "no build for platform", {
      os: platform.os,
      arch: platform.arch,
    });
  }
  const engineRoot = engineRootFor(deps.getProfileDir()).dir;
  const installDir = envoyLocalStrataInstallDir(engineRoot);

  await mkdir(engineRoot, { recursive: true });
  const freeBytes = await probeFreeBytes(engineRoot);
  if (freeBytes !== undefined && freeBytes < ENVOY_LOCAL_STRATA_MIN_FREE_BYTES) {
    throw new StrataInstallError("disk-insufficient", "not enough free disk", {
      requiredBytes: ENVOY_LOCAL_STRATA_MIN_FREE_BYTES,
      freeBytes,
    });
  }

  const archivesDir = join(engineRoot, "archives");
  await mkdir(archivesDir, { recursive: true });
  // Versionless local name matches the CDN object so ops can overwrite the
  // site without an app pin bump; GitHub still serves the versioned URL.
  const platformKey = envoyLocalStrataPlatformKey(platform);
  const archiveName =
    (platformKey && envoyLocalStrataControlCdnArchiveName(platformKey)) ||
    asset.archiveName;
  const archivePath = join(archivesDir, archiveName);

  // Cached bytes that still match the GitHub pin are reused; anything else
  // is dropped so we can re-fetch (CDN may have moved past the pin).
  // CDN may skip pin sha (site-only bumps); GitHub/proxy always fail-closed on sha.
  let integrity: "verified" | "cdn-trusted" | "pending" = "pending";
  if (await fileExists(archivePath)) {
    try {
      const cachedSha = await sha256File(archivePath);
      assertEnvoyLocalStrataSha256(cachedSha, asset.sha256, archiveName);
      integrity = "verified";
    } catch {
      await rm(archivePath, { force: true });
    }
  }

  if (!(await fileExists(archivePath))) {
    const cfg = await deps.loadEnvoyLocalStrataConfig();
    const region = resolveEnvoyLocalDownloadRegion({
      preference: cfg?.downloadRegion,
    });
    const candidates = resolveEnvoyLocalStrataControlDownloadUrls(asset.url, {
      region,
      ...(platformKey ? { platformKey } : {}),
    });
    let lastErr: unknown;
    // A definitive HTTP status (404/403/…) from any candidate beats a later
    // proxy network failure — mirrors will not fix an origin-side answer.
    let firstHttpErr: unknown;
    let downloadedFrom: string | undefined;
    for (const url of candidates) {
      state.download = {
        phase: "installing-cli",
        label: `Downloading ${archiveName} (${hostLabelForUrl(url)})`,
        fraction: 0,
      };
      try {
        // Cross-mirror resume is only safe when every candidate is the same
        // pin bytes. CDN can diverge, so wipe `.part` between attempts.
        await rm(archivePath, { force: true });
        await rm(`${archivePath}.part`, { force: true });
        await downloadFile({
          url,
          destPath: archivePath,
          signal,
          // CDN skips sha256 — refuse cross-host redirects (fail-closed).
          ...(isEnvoyLocalStrataCdnUrl(url) ? { redirect: "error" as const } : {}),
          onProgress: (p) => {
            state.download = {
              phase: "installing-cli",
              label: `Downloading ${archiveName} (${hostLabelForUrl(url)})`,
              bytesReceived: p.bytesReceived,
              ...(p.bytesTotal !== undefined
                ? { bytesTotal: p.bytesTotal }
                : {}),
              ...(p.bytesTotal
                ? { fraction: p.bytesReceived / p.bytesTotal }
                : {}),
            };
          },
        });
        downloadedFrom = url;
        break;
      } catch (err) {
        lastErr = err;
        if (
          firstHttpErr === undefined &&
          err instanceof Error &&
          /Download failed HTTP \d{3}/i.test(err.message)
        ) {
          firstHttpErr = err;
        }
        await rm(archivePath, { force: true });
        // Keep `.part` on cancel so a retry can resume; wipe it when moving
        // to the next mirror (CDN bytes may differ from GitHub).
        if (signal.aborted) throw err;
        await rm(`${archivePath}.part`, { force: true });
      }
    }
    if (!downloadedFrom) {
      if (lastErr instanceof Error && signal.aborted) throw lastErr;
      throw mapUnexpectedError(firstHttpErr ?? lastErr ?? new Error("no candidates"));
    }
    integrity = isEnvoyLocalStrataCdnUrl(downloadedFrom)
      ? "cdn-trusted"
      : "pending";
  }

  const archiveStat = await stat(archivePath);
  if (archiveStat.size < ENVOY_LOCAL_STRATA_MIN_ARCHIVE_BYTES) {
    await rm(archivePath, { force: true });
    throw new StrataInstallError("download-failed", "archive too small", {
      stage: "cli",
      sizeBytes: archiveStat.size,
    });
  }

  if (integrity === "pending") {
    state.download = { phase: "installing-cli", label: "Verifying checksum" };
    const actualSha = await sha256File(archivePath);
    try {
      assertEnvoyLocalStrataSha256(actualSha, asset.sha256, archiveName);
    } catch {
      // Fail closed for GitHub/proxy — drop bad bytes so a retry starts clean.
      await rm(archivePath, { force: true });
      throw new StrataInstallError("checksum-mismatch", "sha256 mismatch", {
        archiveName,
      });
    }
  } else if (integrity === "cdn-trusted") {
    state.download = {
      phase: "installing-cli",
      label: "Preparing archive (EnvoyMesh download mirror)",
    };
  }

  state.download = { phase: "installing-cli", label: "Unpacking" };
  const staging = `${installDir}.tmp-${process.pid}`;
  const backup = `${installDir}.old-${process.pid}`;
  await rm(staging, { recursive: true, force: true });
  await rm(backup, { recursive: true, force: true });
  try {
    await extractArchive({ archivePath, destDir: staging });
    const stagedCli = resolveStrataCliPath(staging);
    if (!stagedCli) {
      throw new StrataInstallError(
        "download-failed",
        "archive has no strata binary",
        { stage: "cli", archiveName },
      );
    }
    if (process.platform !== "win32") {
      await chmod(stagedCli, 0o755);
    }
    // Atomic swap within the same directory: old install moves aside first,
    // so a failed rename restores it instead of leaving nothing.
    let moved = false;
    try {
      if (await fileExists(installDir)) {
        await rename(installDir, backup);
      }
      await rename(staging, installDir);
      moved = true;
    } finally {
      if (!moved && (await fileExists(backup))) {
        await rename(backup, installDir).catch(() => {});
      }
    }
  } finally {
    await rm(staging, { recursive: true, force: true });
    await rm(backup, { recursive: true, force: true });
  }

  const cliPath = resolveStrataCliPath(installDir);
  if (!cliPath) {
    throw new StrataInstallError("download-failed", "install produced no CLI", {
      stage: "cli",
    });
  }
  const version = await strataCliVersion(cliPath);
  await deps.saveEnvoyLocalStrataConfig({
    enabled: true,
    ...(version ? { cliVersion: version } : {}),
  });
  // Force the next status call to re-probe the version we just installed.
  state.cliVersionProbedFor = undefined;
  auditStrata(
    deps,
    "envoy_local.strata.install",
    `strata-control installed${version ? ` (${version})` : ""}`,
  );
}

export async function installEnvoyLocalStrataViaRuntime(
  state: EnvoyLocalStrataRuntimeState,
  deps: EnvoyLocalStrataRuntimeDeps,
): Promise<EnvoyLocalStrataStatus> {
  // Idempotent: an in-flight install (or an already-installed CLI) is a no-op.
  if (state.operationInProgress && state.installPromise) {
    return getEnvoyLocalStrataStatusViaRuntime(state, deps);
  }
  const platform = state.platform ?? detectEnvoyLocalPlatform();
  const engineRoot = engineRootFor(deps.getProfileDir()).dir;
  if (resolveStrataCliPath(envoyLocalStrataInstallDir(engineRoot))) {
    return getEnvoyLocalStrataStatusViaRuntime(state, deps);
  }
  if (!envoyLocalStrataPlatformKey(platform)) {
    state.lastError = {
      kind: "platform-unsupported",
      params: { os: platform.os, arch: platform.arch },
      at: new Date().toISOString(),
    };
    return getEnvoyLocalStrataStatusViaRuntime(state, deps);
  }

  state.operationInProgress = true;
  state.phase = "installing-cli";
  state.lastError = null;
  state.download = { phase: "installing-cli", label: "Preparing download" };
  state.abort = new AbortController();
  const signal = state.abort.signal;

  state.installPromise = runInstall(state, deps, signal)
    .catch((err) => {
      if (signal.aborted) {
        // User cancel is not an error.
        state.lastError = null;
        state.phase = "idle";
        return;
      }
      const typed =
        err instanceof StrataInstallError ? err : mapUnexpectedError(err);
      state.lastError = {
        kind: typed.kind,
        ...(typed.params ? { params: typed.params } : {}),
        at: new Date().toISOString(),
      };
      state.phase = "error";
      auditStrata(
        deps,
        "envoy_local.strata.error",
        `install failed: kind=${typed.kind}`,
      );
    })
    .finally(() => {
      state.operationInProgress = false;
      state.download = null;
      state.abort = null;
      state.installPromise = null;
      if (state.phase === "installing-cli") {
        state.phase = state.lastError ? "error" : "idle";
      }
    });

  return getEnvoyLocalStrataStatusViaRuntime(state, deps);
}

export async function cancelEnvoyLocalStrataInstallViaRuntime(
  state: EnvoyLocalStrataRuntimeState,
  deps: EnvoyLocalStrataRuntimeDeps,
): Promise<EnvoyLocalStrataStatus> {
  state.abort?.abort();
  return getEnvoyLocalStrataStatusViaRuntime(state, deps);
}

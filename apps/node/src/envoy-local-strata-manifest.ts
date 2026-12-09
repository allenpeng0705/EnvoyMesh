/**
 * Pinned Envoy Local Strata channel (Phase 71).
 * The strata-control CLI is never shipped in the app bundle — it is downloaded
 * after an explicit user install, verified against the pins below (fail closed).
 *
 * Pins come from the upstream release `install-manifest.txt`
 * (https://github.com/Niko1221/Strata/releases/download/<tag>/install-manifest.txt),
 * cross-checked against `SHA256SUMS.txt`. Control versions are per-platform —
 * upstream ships them independently (e.g. macOS can lag Linux/Windows).
 */
import type { EnvoyLocalPlatform } from "./envoy-local-platform.js";
import {
  ENVOY_LOCAL_GITHUB_RELEASE_PROXIES,
  wrapGithubUrlWithProxy,
} from "./envoy-local-mirrors.js";

/** Pinned Niko1221/Strata release tag. Bump intentionally with smoke tests. */
export const ENVOY_LOCAL_STRATA_RELEASE_TAG = "v0.2.29";

const RELEASE_BASE = `https://github.com/Niko1221/Strata/releases/download/${ENVOY_LOCAL_STRATA_RELEASE_TAG}`;

/**
 * Operator CDN for versionless strata-control archives (Cloudflare R2 / download.envoymesh.cn).
 * China installs try this first; no pin file — ops overwrite the stable names only.
 * Integrity for this host is HTTPS + size/binary checks (not sha256).
 */
export const ENVOY_LOCAL_STRATA_CDN_BASE =
  "https://download.envoymesh.cn/EnvoyMesh";

/** Stable CDN / local-cache archive names (no upstream version in the filename). */
export function envoyLocalStrataControlCdnArchiveName(
  platformKey: string,
): string | undefined {
  switch (platformKey) {
    case "macos-arm64":
      return "strata-control-macos-arm64.tar.gz";
    case "linux-x86_64":
      return "strata-control-linux-x86_64.tar.gz";
    case "linux-aarch64":
      return "strata-control-linux-aarch64.tar.gz";
    case "windows-x86_64":
      return "strata-control-windows-x86_64.zip";
    default:
      return undefined;
  }
}

export function envoyLocalStrataControlCdnUrl(
  platformKey: string,
  cdnBase: string = ENVOY_LOCAL_STRATA_CDN_BASE,
): string | undefined {
  const name = envoyLocalStrataControlCdnArchiveName(platformKey);
  if (!name) return undefined;
  return `${cdnBase.replace(/\/+$/, "")}/${name}`;
}

/**
 * True when `url` is our allowlisted versionless CDN object.
 * CDN downloads may skip pin sha256 (site-only bumps) but must use
 * `redirect: "error"` so a cross-host redirect cannot fail-open.
 */
export function isEnvoyLocalStrataCdnUrl(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return false;
    if (u.hostname !== "download.envoymesh.cn") return false;
    return /^\/EnvoyMesh\/strata-control-[^/]+$/.test(u.pathname);
  } catch {
    return false;
  }
}

/** Upstream platform key → pinned control archive. */
export interface EnvoyLocalStrataControlPin {
  /** Upstream platform key, e.g. "macos-arm64". */
  platformKey: string;
  /** strata-control version for THIS platform (they differ across platforms). */
  controlVersion: string;
  archiveName: string;
  sha256: string;
  /** Expected archive size in bytes (sanity check, not a security boundary). */
  sizeBytes: number;
}

/**
 * Per-platform pins from install-manifest.txt @ v0.2.29.
 * Platforms without an entry (darwin-x64, win32-arm64) are unsupported.
 */
const CONTROL_PINS: readonly EnvoyLocalStrataControlPin[] = [
  {
    platformKey: "macos-arm64",
    controlVersion: "0.1.77",
    archiveName: "strata-control-0.1.77-macos-arm64.tar.gz",
    sha256: "0bc5d71cad5a5a1ec324878bb16538413d9d5725e549c46a070baafdb90f7566",
    sizeBytes: 43_839_840,
  },
  {
    platformKey: "linux-x86_64",
    controlVersion: "0.1.78",
    archiveName: "strata-control-0.1.78-linux-x86_64.tar.gz",
    sha256: "5b240a63b304ef15f5d02eb7997ff4a3a58aaa01675b412de74243d9f169eaa8",
    sizeBytes: 96_682_154,
  },
  {
    platformKey: "linux-aarch64",
    controlVersion: "0.1.77",
    archiveName: "strata-control-0.1.77-linux-aarch64.tar.gz",
    sha256: "fb5e57d9274defe7e565dd8b5f84c2614844e1bee30a9429e7761795526859bb",
    sizeBytes: 80_234_932,
  },
  {
    platformKey: "windows-x86_64",
    controlVersion: "0.1.78",
    archiveName: "strata-control-0.1.78-windows-x86_64.zip",
    sha256: "012ab7bbba0b38a5f1fec7d7a5bf902e6d3828bca35d6c20148a8f5cfc59ec0d",
    sizeBytes: 63_667_055,
  },
];

/** Map our platform detection to the upstream key; undefined = unsupported. */
export function envoyLocalStrataPlatformKey(
  platform: EnvoyLocalPlatform,
): string | undefined {
  if (platform.os === "darwin" && platform.arch === "arm64") return "macos-arm64";
  if (platform.os === "linux" && platform.arch === "x64") return "linux-x86_64";
  if (platform.os === "linux" && platform.arch === "arm64") return "linux-aarch64";
  if (platform.os === "win32" && platform.arch === "x64") return "windows-x86_64";
  return undefined;
}

export interface ResolvedEnvoyLocalStrataControlAsset {
  tag: string;
  controlVersion: string;
  url: string;
  archiveName: string;
  sha256: string;
  sizeBytes: number;
  /** Archive flavor: tar.gz on unix, zip on Windows. */
  archiveKind: "tar.gz" | "zip";
}

/**
 * Resolve the pinned strata-control asset for this platform.
 * Returns undefined when the platform has no upstream build (fail closed:
 * callers must surface platform-unsupported, never guess an asset).
 */
export function resolveEnvoyLocalStrataControlAsset(
  platform: EnvoyLocalPlatform,
  tag: string = ENVOY_LOCAL_STRATA_RELEASE_TAG,
): ResolvedEnvoyLocalStrataControlAsset | undefined {
  const key = envoyLocalStrataPlatformKey(platform);
  if (!key) return undefined;
  const pin = CONTROL_PINS.find((p) => p.platformKey === key);
  if (!pin) return undefined;
  const base =
    tag === ENVOY_LOCAL_STRATA_RELEASE_TAG
      ? RELEASE_BASE
      : `https://github.com/Niko1221/Strata/releases/download/${tag}`;
  return {
    tag,
    controlVersion: pin.controlVersion,
    url: `${base}/${pin.archiveName}`,
    archiveName: pin.archiveName,
    sha256: pin.sha256,
    sizeBytes: pin.sizeBytes,
    archiveKind: pin.archiveName.endsWith(".zip") ? "zip" : "tar.gz",
  };
}

/**
 * Ordered download candidates for the control archive.
 *
 * - `ENVOYMESH_ENVOY_LOCAL_STRATA_CONTROL_URL` → single full override
 * - China: operator CDN (versionless) → GitHub proxies → direct GitHub
 * - Global: direct GitHub → proxies → CDN last
 *
 * CDN bytes skip sha256 (ops trust); GitHub/proxy bytes stay fail-closed on pins.
 */
export function resolveEnvoyLocalStrataControlDownloadUrls(
  assetUrl: string,
  opts?: {
    region?: "cn" | "global";
    env?: NodeJS.ProcessEnv;
    /** Upstream platform key — enables the versionless CDN candidate. */
    platformKey?: string;
  },
): string[] {
  const env = opts?.env ?? process.env;
  const override = (env.ENVOYMESH_ENVOY_LOCAL_STRATA_CONTROL_URL ?? "").trim();
  if (override) return [override];
  const cdnBase = (env.ENVOYMESH_ENVOY_LOCAL_STRATA_CDN_BASE ?? "").trim();
  const cdnUrl = opts?.platformKey
    ? envoyLocalStrataControlCdnUrl(
        opts.platformKey,
        cdnBase || ENVOY_LOCAL_STRATA_CDN_BASE,
      )
    : undefined;
  const out: string[] = [];
  if (opts?.region === "cn") {
    if (cdnUrl) out.push(cdnUrl);
    for (const proxy of ENVOY_LOCAL_GITHUB_RELEASE_PROXIES) {
      out.push(wrapGithubUrlWithProxy(proxy, assetUrl));
    }
    out.push(assetUrl);
  } else {
    out.push(assetUrl);
    for (const proxy of ENVOY_LOCAL_GITHUB_RELEASE_PROXIES) {
      out.push(wrapGithubUrlWithProxy(proxy, assetUrl));
    }
    if (cdnUrl) out.push(cdnUrl);
  }
  return [...new Set(out)];
}

/** Minimum free disk before starting the CLI install (~2× largest archive). */
export const ENVOY_LOCAL_STRATA_MIN_FREE_BYTES = 250 * 1024 * 1024;

/** Reject tiny/corrupt archives (smallest pin is ~44 MB). */
export const ENVOY_LOCAL_STRATA_MIN_ARCHIVE_BYTES = 10_000_000;

/** Fail closed when the actual digest differs from the pinned one. */
export function assertEnvoyLocalStrataSha256(
  actualHex: string,
  expectedHex: string,
  label: string,
): void {
  const a = actualHex.trim().toLowerCase();
  const e = expectedHex.trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(e)) {
    throw new Error(`Invalid expected sha256 for ${label}`);
  }
  if (a !== e) {
    throw new Error(
      `Checksum mismatch for ${label} (expected ${e.slice(0, 12)}…, got ${a.slice(0, 12)}…)`,
    );
  }
}

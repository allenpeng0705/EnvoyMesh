/**
 * Phase 71A — pinned strata-control manifest tests.
 * The fail-closed contract: only pinned platforms resolve, digests must match,
 * and unsupported platforms never guess an asset.
 */
import { describe, expect, it } from "vitest";
import {
  ENVOY_LOCAL_STRATA_CDN_BASE,
  ENVOY_LOCAL_STRATA_MIN_ARCHIVE_BYTES,
  ENVOY_LOCAL_STRATA_MIN_FREE_BYTES,
  ENVOY_LOCAL_STRATA_RELEASE_TAG,
  assertEnvoyLocalStrataSha256,
  envoyLocalStrataControlCdnArchiveName,
  envoyLocalStrataControlCdnUrl,
  envoyLocalStrataPlatformKey,
  isEnvoyLocalStrataCdnUrl,
  resolveEnvoyLocalStrataControlAsset,
  resolveEnvoyLocalStrataControlDownloadUrls,
} from "../src/envoy-local-strata-manifest.js";
import type { EnvoyLocalPlatform } from "../src/envoy-local-platform.js";

const macArm: EnvoyLocalPlatform = { os: "darwin", arch: "arm64", accel: "metal" };
const macIntel: EnvoyLocalPlatform = { os: "darwin", arch: "x64", accel: "metal" };
const linuxX64: EnvoyLocalPlatform = { os: "linux", arch: "x64", accel: "cpu" };
const linuxArm: EnvoyLocalPlatform = { os: "linux", arch: "arm64", accel: "cpu" };
const winX64: EnvoyLocalPlatform = { os: "win32", arch: "x64", accel: "cpu" };
const winArm: EnvoyLocalPlatform = { os: "win32", arch: "arm64", accel: "cpu" };

describe("envoy-local-strata-manifest", () => {
  describe("envoyLocalStrataPlatformKey", () => {
    it("maps every supported OS/arch", () => {
      expect(envoyLocalStrataPlatformKey(macArm)).toBe("macos-arm64");
      expect(envoyLocalStrataPlatformKey(linuxX64)).toBe("linux-x86_64");
      expect(envoyLocalStrataPlatformKey(linuxArm)).toBe("linux-aarch64");
      expect(envoyLocalStrataPlatformKey(winX64)).toBe("windows-x86_64");
    });

    it("returns undefined for unsupported platforms", () => {
      expect(envoyLocalStrataPlatformKey(macIntel)).toBeUndefined();
      expect(envoyLocalStrataPlatformKey(winArm)).toBeUndefined();
    });

    it("accel does not affect the mapping (CUDA linux still resolves)", () => {
      const cuda: EnvoyLocalPlatform = { os: "linux", arch: "x64", accel: "cuda" };
      expect(envoyLocalStrataPlatformKey(cuda)).toBe("linux-x86_64");
    });
  });

  describe("resolveEnvoyLocalStrataControlAsset", () => {
    it("resolves the pinned macOS asset", () => {
      const asset = resolveEnvoyLocalStrataControlAsset(macArm);
      expect(asset).toBeDefined();
      expect(asset!.tag).toBe(ENVOY_LOCAL_STRATA_RELEASE_TAG);
      expect(asset!.archiveName).toBe("strata-control-0.1.77-macos-arm64.tar.gz");
      expect(asset!.controlVersion).toBe("0.1.77");
      expect(asset!.archiveKind).toBe("tar.gz");
      expect(asset!.url).toBe(
        `https://github.com/Niko1221/Strata/releases/download/${ENVOY_LOCAL_STRATA_RELEASE_TAG}/strata-control-0.1.77-macos-arm64.tar.gz`,
      );
      expect(asset!.sha256).toMatch(/^[a-f0-9]{64}$/);
      expect(asset!.sizeBytes).toBeGreaterThan(ENVOY_LOCAL_STRATA_MIN_ARCHIVE_BYTES);
    });

    it("resolves the pinned Windows asset as a zip", () => {
      const asset = resolveEnvoyLocalStrataControlAsset(winX64);
      expect(asset).toBeDefined();
      expect(asset!.archiveName).toBe("strata-control-0.1.78-windows-x86_64.zip");
      expect(asset!.archiveKind).toBe("zip");
    });

    it("resolves linux x64 and arm64 pins (versions may differ per platform)", () => {
      const x64 = resolveEnvoyLocalStrataControlAsset(linuxX64);
      const arm = resolveEnvoyLocalStrataControlAsset(linuxArm);
      expect(x64!.archiveName).toBe("strata-control-0.1.78-linux-x86_64.tar.gz");
      expect(arm!.archiveName).toBe("strata-control-0.1.77-linux-aarch64.tar.gz");
    });

    it("returns undefined for Intel Macs (no upstream build)", () => {
      expect(resolveEnvoyLocalStrataControlAsset(macIntel)).toBeUndefined();
    });

    it("returns undefined for Windows ARM (no upstream build)", () => {
      expect(resolveEnvoyLocalStrataControlAsset(winArm)).toBeUndefined();
    });

    it("honors a custom tag in the URL while keeping the pins", () => {
      const asset = resolveEnvoyLocalStrataControlAsset(macArm, "v9.9.9");
      expect(asset!.tag).toBe("v9.9.9");
      expect(asset!.url).toContain("/download/v9.9.9/");
      expect(asset!.archiveName).toBe("strata-control-0.1.77-macos-arm64.tar.gz");
    });

    it("gives every platform a distinct archive name", () => {
      const names = [macArm, linuxX64, linuxArm, winX64].map(
        (p) => resolveEnvoyLocalStrataControlAsset(p)!.archiveName,
      );
      expect(new Set(names).size).toBe(4);
    });

    it("every pin has a well-formed sha256 and positive size", () => {
      for (const platform of [macArm, linuxX64, linuxArm, winX64]) {
        const asset = resolveEnvoyLocalStrataControlAsset(platform)!;
        expect(asset.sha256).toMatch(/^[a-f0-9]{64}$/);
        expect(asset.sizeBytes).toBeGreaterThan(0);
      }
    });
  });

  describe("assertEnvoyLocalStrataSha256", () => {
    const expected = "a".repeat(64);

    it("accepts a matching digest", () => {
      expect(() =>
        assertEnvoyLocalStrataSha256("a".repeat(64), expected, "archive"),
      ).not.toThrow();
    });

    it("is case-insensitive and trims whitespace", () => {
      expect(() =>
        assertEnvoyLocalStrataSha256(` ${"A".repeat(64)} `, expected, "archive"),
      ).not.toThrow();
    });

    it("throws on mismatch (fail closed)", () => {
      expect(() =>
        assertEnvoyLocalStrataSha256("b".repeat(64), expected, "archive"),
      ).toThrow(/Checksum mismatch/);
    });

    it("throws when the expected digest itself is malformed", () => {
      expect(() =>
        assertEnvoyLocalStrataSha256("a".repeat(64), "not-a-sha", "archive"),
      ).toThrow(/Invalid expected sha256/);
    });
  });

  describe("CDN versionless names", () => {
    it("maps every supported platform to a stable archive name", () => {
      expect(envoyLocalStrataControlCdnArchiveName("macos-arm64")).toBe(
        "strata-control-macos-arm64.tar.gz",
      );
      expect(envoyLocalStrataControlCdnArchiveName("windows-x86_64")).toBe(
        "strata-control-windows-x86_64.zip",
      );
      expect(envoyLocalStrataControlCdnUrl("macos-arm64")).toBe(
        `${ENVOY_LOCAL_STRATA_CDN_BASE}/strata-control-macos-arm64.tar.gz`,
      );
      expect(envoyLocalStrataControlCdnArchiveName("nope")).toBeUndefined();
    });

    it("allowlists only https://download.envoymesh.cn/EnvoyMesh/strata-control-*", () => {
      expect(
        isEnvoyLocalStrataCdnUrl(
          `${ENVOY_LOCAL_STRATA_CDN_BASE}/strata-control-macos-arm64.tar.gz`,
        ),
      ).toBe(true);
      expect(
        isEnvoyLocalStrataCdnUrl(
          "http://download.envoymesh.cn/EnvoyMesh/strata-control-macos-arm64.tar.gz",
        ),
      ).toBe(false);
      expect(
        isEnvoyLocalStrataCdnUrl(
          "https://evil.example/EnvoyMesh/strata-control-macos-arm64.tar.gz",
        ),
      ).toBe(false);
      expect(
        isEnvoyLocalStrataCdnUrl(
          `${ENVOY_LOCAL_STRATA_CDN_BASE}/envoymesh-desktop.dmg`,
        ),
      ).toBe(false);
    });
  });

  describe("resolveEnvoyLocalStrataControlDownloadUrls", () => {
    const assetUrl =
      "https://github.com/Niko1221/Strata/releases/download/v0.2.29/strata-control-0.1.77-macos-arm64.tar.gz";
    const cdnUrl = `${ENVOY_LOCAL_STRATA_CDN_BASE}/strata-control-macos-arm64.tar.gz`;

    it("global: direct first, proxies, CDN last", () => {
      const urls = resolveEnvoyLocalStrataControlDownloadUrls(assetUrl, {
        region: "global",
        env: {},
        platformKey: "macos-arm64",
      });
      expect(urls[0]).toBe(assetUrl);
      expect(urls[urls.length - 1]).toBe(cdnUrl);
      expect(urls.length).toBeGreaterThan(2);
      expect(urls[1]).toContain(assetUrl);
      expect(urls[1]).not.toBe(assetUrl);
    });

    it("cn: CDN first, proxies, direct last", () => {
      const urls = resolveEnvoyLocalStrataControlDownloadUrls(assetUrl, {
        region: "cn",
        env: {},
        platformKey: "macos-arm64",
      });
      expect(urls[0]).toBe(cdnUrl);
      expect(urls[urls.length - 1]).toBe(assetUrl);
      expect(urls.some((u) => u.includes("ghfast.top"))).toBe(true);
    });

    it("full env override collapses to a single candidate", () => {
      const urls = resolveEnvoyLocalStrataControlDownloadUrls(assetUrl, {
        region: "cn",
        env: {
          ENVOYMESH_ENVOY_LOCAL_STRATA_CONTROL_URL: "https://mirror.example/x.tar.gz",
        },
        platformKey: "macos-arm64",
      });
      expect(urls).toEqual(["https://mirror.example/x.tar.gz"]);
    });

    it("returns the exact candidate set per region (same membership, different order)", () => {
      const cn = resolveEnvoyLocalStrataControlDownloadUrls(assetUrl, {
        region: "cn",
        env: {},
        platformKey: "macos-arm64",
      });
      // CDN + 3 proxies + direct
      expect(cn).toHaveLength(5);
      const globalUrls = resolveEnvoyLocalStrataControlDownloadUrls(assetUrl, {
        region: "global",
        env: {},
        platformKey: "macos-arm64",
      });
      expect(globalUrls).toHaveLength(5);
      expect(cn).not.toEqual(globalUrls);
      expect([...cn].sort()).toEqual([...globalUrls].sort());
    });

    it("omits CDN when platformKey is not provided", () => {
      const urls = resolveEnvoyLocalStrataControlDownloadUrls(assetUrl, {
        region: "cn",
        env: {},
      });
      expect(urls).toHaveLength(4);
      expect(urls.every((u) => !u.includes("download.envoymesh.cn"))).toBe(true);
    });
  });

  describe("guard rails", () => {
    it("minimum free bytes covers the largest pinned archive with headroom", () => {
      const largest = Math.max(
        ...[macArm, linuxX64, linuxArm, winX64].map(
          (p) => resolveEnvoyLocalStrataControlAsset(p)!.sizeBytes,
        ),
      );
      expect(ENVOY_LOCAL_STRATA_MIN_FREE_BYTES).toBeGreaterThan(largest);
    });

    it("minimum archive bytes is below every pinned archive size", () => {
      for (const platform of [macArm, linuxX64, linuxArm, winX64]) {
        const asset = resolveEnvoyLocalStrataControlAsset(platform)!;
        expect(asset.sizeBytes).toBeGreaterThan(ENVOY_LOCAL_STRATA_MIN_ARCHIVE_BYTES);
      }
    });
  });
});

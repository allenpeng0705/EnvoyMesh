/**
 * Phase 71B — strata-control CLI bootstrap tests.
 * Hermetic end-to-end: a local HTTP server serves a REAL tar.gz (built in
 * the test), the manifest pin is mocked to match, and download → sha256 →
 * extract → atomic rename all run for real. Unix-only (needs tar + sh).
 */
import { createServer, type Server } from "node:http";
import { execFile } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sha256File } from "../src/envoy-local-download.js";
import {
  cancelEnvoyLocalStrataInstallViaRuntime,
  installEnvoyLocalStrataViaRuntime,
} from "../src/envoy-local-strata-install.js";
import {
  createEnvoyLocalStrataRuntimeState,
  envoyLocalStrataInstallDir,
  getEnvoyLocalStrataStatusViaRuntime,
  type EnvoyLocalStrataRuntimeDeps,
  type EnvoyLocalStrataRuntimeState,
} from "../src/envoy-local-strata-runtime.js";
import { engineRootFor } from "../src/engine-root.js";
import type { EnvoyLocalStrataConfig } from "@envoymesh/api";
import type { EnvoyLocalPlatform } from "../src/envoy-local-platform.js";

const execFileAsync = promisify(execFile);

const MAC_ARM: EnvoyLocalPlatform = { os: "darwin", arch: "arm64", accel: "metal" };
const MAC_INTEL: EnvoyLocalPlatform = { os: "darwin", arch: "x64", accel: "metal" };

/** Mutable pin override shared with the module mock below. */
const mockPin = vi.hoisted(() => ({
  url: "http://127.0.0.1/strata-control-test.tar.gz",
  sha256: "0".repeat(64),
}));

vi.mock("../src/envoy-local-strata-manifest.js", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../src/envoy-local-strata-manifest.js")
    >();
  return {
    ...actual,
    // Tiny archives are fine in tests — the real floor only guards the
    // multi-MB upstream artifacts.
    ENVOY_LOCAL_STRATA_MIN_ARCHIVE_BYTES: 100,
    resolveEnvoyLocalStrataControlAsset: (
      platform: EnvoyLocalPlatform,
      tag?: string,
    ) => {
      const real = actual.resolveEnvoyLocalStrataControlAsset(platform, tag);
      if (!real) return real;
      return {
        ...real,
        archiveName: "strata-control-test.tar.gz",
        url: mockPin.url,
        sha256: mockPin.sha256,
        sizeBytes: 100,
      };
    },
    // Hermetic: never fall through to the live CDN / GitHub proxies.
    resolveEnvoyLocalStrataControlDownloadUrls: (assetUrl: string) => [assetUrl],
  };
});

describe.skipIf(process.platform === "win32")("envoy-local-strata-install", () => {
  let profileDir: string;
  let state: EnvoyLocalStrataRuntimeState;
  let cfg: EnvoyLocalStrataConfig;
  let deps: EnvoyLocalStrataRuntimeDeps;
  let server: Server | null = null;
  let serverHits: number;
  let serverBody: Buffer | null;
  let serverDrip: boolean;
  const temps: string[] = [];

  beforeEach(async () => {
    profileDir = await mkdtemp(join(tmpdir(), "strata-install-"));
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
    serverHits = 0;
    serverBody = null;
    serverDrip = false;
    // Keep every candidate local: without this, a cn auto-detect would try
    // real GitHub proxies before the loopback URL (slow + off-machine).
    cfg = { downloadRegion: "global" };
    // Re-bind the loader to the fresh object.
    deps.loadEnvoyLocalStrataConfig = async () => cfg;
  });

  afterEach(async () => {
    if (state.installPromise) {
      state.abort?.abort();
      await state.installPromise.catch(() => {});
    }
    if (server) {
      await new Promise<void>((r) => server!.close(() => r()));
      server = null;
    }
    for (const dir of temps.splice(0)) {
      await rm(dir, { recursive: true, force: true });
    }
  });

  function startServer(): Promise<number> {
    server = createServer((req, res) => {
      serverHits += 1;
      if (serverDrip) {
        // Never-ending drip — exercises user cancel mid-download.
        res.writeHead(200, { "content-type": "application/gzip" });
        const timer = setInterval(() => {
          if (!res.write("x")) {
            // keep dripping regardless of backpressure
          }
        }, 50);
        res.on("close", () => clearInterval(timer));
        req.on("close", () => clearInterval(timer));
        return;
      }
      if (!serverBody) {
        res.writeHead(404);
        res.end("not found");
        return;
      }
      res.writeHead(200, {
        "content-type": "application/gzip",
        "content-length": serverBody.length,
      });
      res.end(serverBody);
    });
    return new Promise((resolvePromise, reject) => {
      server!.once("error", reject);
      server!.listen(0, "127.0.0.1", () => {
        const addr = server!.address();
        resolvePromise(typeof addr === "object" && addr ? addr.port : 0);
      });
    });
  }

  /** Write bytes to a temp file and return its real sha256. */
  async function shaOfBytes(bytes: Buffer): Promise<string> {
    const dir = await mkdtemp(join(tmpdir(), "strata-sha-"));
    temps.push(dir);
    const p = join(dir, "a.tar.gz");
    await writeFile(p, bytes);
    return sha256File(p);
  }

  /** Build a real tar.gz containing a fake strata CLI; returns its bytes. */
  async function buildArchive(opts?: { withCli?: boolean }): Promise<Buffer> {
    const withCli = opts?.withCli !== false;
    const staging = await mkdtemp(join(tmpdir(), "strata-archive-src-"));
    temps.push(staging);
    if (withCli) {
      await writeFile(
        join(staging, "strata"),
        '#!/bin/sh\necho "strata 0.1.77-test"\n',
        { mode: 0o755 },
      );
    } else {
      await writeFile(join(staging, "README.txt"), "no cli here\n");
    }
    const outDir = await mkdtemp(join(tmpdir(), "strata-archive-out-"));
    temps.push(outDir);
    const out = join(outDir, "a.tar.gz");
    const args = withCli
      ? ["-czf", out, "-C", staging, "strata"]
      : ["-czf", out, "-C", staging, "README.txt"];
    await execFileAsync("tar", args, { timeout: 30_000 });
    return readFile(out);
  }

  async function runInstallAndSettle() {
    await installEnvoyLocalStrataViaRuntime(state, deps);
    expect(state.installPromise).not.toBeNull();
    await state.installPromise!;
    return getEnvoyLocalStrataStatusViaRuntime(state, deps);
  }

  it("installs the CLI end-to-end (download → sha → untar → version)", async () => {
    const port = await startServer();
    serverBody = await buildArchive();
    mockPin.url = `http://127.0.0.1:${port}/strata-control-test.tar.gz`;
    mockPin.sha256 = await shaOfBytes(serverBody);

    const status = await runInstallAndSettle();

    expect(status.lastError).toBeNull();
    expect(status.cliInstalled).toBe(true);
    expect(status.cliVersion).toBe("0.1.77-test");
    expect(status.phase).toBe("idle");
    expect(status.operationInProgress).toBe(false);
    expect(status.download).toBeNull();
    expect(serverHits).toBe(1);

    // Config recorded the opt-in + installed version.
    expect(cfg.enabled).toBe(true);
    expect(cfg.cliVersion).toBe("0.1.77-test");

    // Binary on disk is executable.
    const installDir = envoyLocalStrataInstallDir(engineRootFor(profileDir).dir);
    const mode = (await stat(join(installDir, "strata"))).mode;
    expect(mode & 0o111).not.toBe(0);
    // Archive kept for cache; staging dir gone.
    const engineRoot = engineRootFor(profileDir).dir;
    expect(
      existsSync(join(engineRoot, "archives", "strata-control-macos-arm64.tar.gz")),
    ).toBe(true);
    expect(existsSync(`${installDir}.tmp-${process.pid}`)).toBe(false);
  });

  it("is idempotent when the CLI is already installed", async () => {
    const port = await startServer();
    serverBody = await buildArchive();
    mockPin.url = `http://127.0.0.1:${port}/strata-control-test.tar.gz`;
    mockPin.sha256 = await shaOfBytes(serverBody);

    await runInstallAndSettle();
    const hitsAfterFirst = serverHits;
    const status = await installEnvoyLocalStrataViaRuntime(state, deps);
    expect(status.cliInstalled).toBe(true);
    expect(state.installPromise).toBeNull();
    expect(serverHits).toBe(hitsAfterFirst);
  });

  it("fails closed on checksum mismatch and deletes the bad archive", async () => {
    const port = await startServer();
    serverBody = await buildArchive();
    mockPin.url = `http://127.0.0.1:${port}/strata-control-test.tar.gz`;
    mockPin.sha256 = "f".repeat(64); // wrong on purpose

    const status = await runInstallAndSettle();

    expect(status.cliInstalled).toBe(false);
    expect(status.phase).toBe("error");
    expect(status.lastError?.kind).toBe("checksum-mismatch");
    expect(status.lastError?.params?.archiveName).toBe(
      "strata-control-macos-arm64.tar.gz",
    );
    const engineRoot = engineRootFor(profileDir).dir;
    expect(
      existsSync(join(engineRoot, "archives", "strata-control-macos-arm64.tar.gz")),
    ).toBe(false);
    // Optimistic opt-in persists; only the version was never recorded.
    expect(cfg.enabled).toBe(true);
    expect(cfg.cliVersion).toBeUndefined();
  });

  it("rejects a tiny/corrupt download before checksum", async () => {
    const port = await startServer();
    serverBody = Buffer.from("<html>proxy error page</html>");
    mockPin.url = `http://127.0.0.1:${port}/strata-control-test.tar.gz`;
    mockPin.sha256 = "0".repeat(64);

    const status = await runInstallAndSettle();

    expect(status.lastError?.kind).toBe("download-failed");
    expect(status.lastError?.params?.stage).toBe("cli");
    expect(status.lastError?.params?.sizeBytes).toBe(serverBody.length);
    expect(status.cliInstalled).toBe(false);
  });

  it("rejects an archive that contains no strata binary", async () => {
    const port = await startServer();
    serverBody = await buildArchive({ withCli: false });
    mockPin.url = `http://127.0.0.1:${port}/strata-control-test.tar.gz`;
    mockPin.sha256 = await shaOfBytes(serverBody);

    const status = await runInstallAndSettle();

    expect(status.lastError?.kind).toBe("download-failed");
    expect(status.lastError?.params?.archiveName).toBe(
      "strata-control-macos-arm64.tar.gz",
    );
    expect(status.cliInstalled).toBe(false);
  });

  it("maps HTTP errors to download-failed with the status code", async () => {
    const port = await startServer();
    serverBody = null; // server 404s
    mockPin.url = `http://127.0.0.1:${port}/strata-control-test.tar.gz`;

    const status = await runInstallAndSettle();

    expect(status.lastError?.kind).toBe("download-failed");
    expect(status.lastError?.params?.httpStatus).toBe(404);
    expect(status.cliInstalled).toBe(false);
  });

  it("replaces a partial previous install atomically", async () => {
    // A crashed earlier attempt left an install dir without a CLI binary.
    const engineRoot = engineRootFor(profileDir).dir;
    const installDir = envoyLocalStrataInstallDir(engineRoot);
    await mkdir(installDir, { recursive: true });
    await writeFile(join(installDir, "leftover.txt"), "partial");

    const port = await startServer();
    serverBody = await buildArchive();
    mockPin.url = `http://127.0.0.1:${port}/strata-control-test.tar.gz`;
    mockPin.sha256 = await shaOfBytes(serverBody);

    const status = await runInstallAndSettle();

    expect(status.lastError).toBeNull();
    expect(status.cliInstalled).toBe(true);
    // The partial dir was swapped out, not merged.
    expect(existsSync(join(installDir, "leftover.txt"))).toBe(false);
    expect(existsSync(`${installDir}.old-${process.pid}`)).toBe(false);
    expect(existsSync(`${installDir}.tmp-${process.pid}`)).toBe(false);
  });

  it("reports platform-unsupported without touching the network", async () => {
    state.platform = MAC_INTEL;
    const port = await startServer();
    mockPin.url = `http://127.0.0.1:${port}/strata-control-test.tar.gz`;

    const status = await installEnvoyLocalStrataViaRuntime(state, deps);

    expect(status.lastError?.kind).toBe("platform-unsupported");
    expect(status.lastError?.params).toEqual({ os: "darwin", arch: "x64" });
    expect(status.platformSupported).toBe(false);
    expect(state.installPromise).toBeNull();
    expect(serverHits).toBe(0);
  });

  it("user cancel mid-download is not an error and keeps .part", async () => {
    const port = await startServer();
    serverDrip = true;
    mockPin.url = `http://127.0.0.1:${port}/strata-control-test.tar.gz`;

    await installEnvoyLocalStrataViaRuntime(state, deps);
    expect(state.installPromise).not.toBeNull();
    // Let the drip start, then cancel.
    await new Promise((r) => setTimeout(r, 300));
    await cancelEnvoyLocalStrataInstallViaRuntime(state, deps);
    await state.installPromise!;

    const status = await getEnvoyLocalStrataStatusViaRuntime(state, deps);
    expect(status.lastError).toBeNull();
    expect(status.phase).toBe("idle");
    expect(status.operationInProgress).toBe(false);
    expect(status.cliInstalled).toBe(false);

    const engineRoot = engineRootFor(profileDir).dir;
    const partPath = join(
      engineRoot,
      "archives",
      "strata-control-macos-arm64.tar.gz.part",
    );
    expect(existsSync(partPath)).toBe(true);
    const partSize = (await stat(partPath)).size;
    expect(partSize).toBeGreaterThan(0);
  }, 20_000);

  it("a second install call while one is in flight is a no-op", async () => {
    const port = await startServer();
    serverDrip = true;
    mockPin.url = `http://127.0.0.1:${port}/strata-control-test.tar.gz`;

    await installEnvoyLocalStrataViaRuntime(state, deps);
    const firstPromise = state.installPromise;
    expect(firstPromise).not.toBeNull();

    await installEnvoyLocalStrataViaRuntime(state, deps);
    expect(state.installPromise).toBe(firstPromise);

    state.abort?.abort();
    await firstPromise!;
  }, 20_000);
});

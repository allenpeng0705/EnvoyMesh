/**
 * Phase 71F — gated live-CLI validation (real hardware, real upstream).
 *
 * Runs ONLY when STRATA_E2E=1 AND a strata-control CLI is installed under a
 * profile's shared engine root (set STRATA_E2E_PROFILE to reuse an existing
 * profile; a temp profile otherwise). Never downloads a model pack — the
 * probes are read-only (`--version`, `--help`, `launch --plan`).
 *
 * What it validates against the live CLI (the shapes our parser bets on):
 *   - `strata --version` prints a parseable version
 *   - `strata launch --plan … --output json` emits a JSON envelope whose
 *     data carries a download-size field `parseStrataPlanBytes` accepts
 *   - `strata models remove --help` exits 0 (custom-build removal exists)
 */
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { engineRootFor } from "../src/engine-root.js";
import { resolveStrataCliPath, runStrataCli } from "../src/envoy-local-strata-cli.js";
import { envoyLocalStrataInstallDir } from "../src/envoy-local-strata-runtime.js";
import { parseStrataPlanBytes } from "../src/envoy-local-strata-engine.js";
import {
  ENVOY_LOCAL_STRATA_CATALOG,
  resolveEnvoyLocalStrataLaunchSpec,
} from "../src/envoy-local-strata-catalog.js";
import { detectEnvoyLocalHardware } from "../src/envoy-local-hw.js";
import { detectEnvoyLocalPlatform } from "../src/envoy-local-platform.js";

const RUN = process.env.STRATA_E2E === "1";
const profileDir =
  process.env.STRATA_E2E_PROFILE ?? (RUN ? await mkdtemp(join(tmpdir(), "strata-live-")) : "");
const installDir = RUN
  ? envoyLocalStrataInstallDir(engineRootFor(profileDir).dir)
  : "";
const cliPath = RUN ? resolveStrataCliPath(installDir) : undefined;

afterAll(async () => {
  if (RUN && !process.env.STRATA_E2E_PROFILE && profileDir) {
    await rm(profileDir, { recursive: true, force: true });
  }
});

describe.skipIf(!RUN || !cliPath)("strata live CLI probe (STRATA_E2E=1, installed CLI)", () => {
  it("reports a parseable version", async () => {
    const result = await runStrataCli(cliPath!, ["--version"], {
      timeoutMs: 30_000,
      raw: true,
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.raw.trim()).toMatch(/\d+\.\d+\.\d+/);
  });

  it("launch --plan returns an envelope with a readable download size", async () => {
    const base = ENVOY_LOCAL_STRATA_CATALOG[0]!;
    const launch = resolveEnvoyLocalStrataLaunchSpec(
      base.id,
      base.family,
      detectEnvoyLocalHardware(detectEnvoyLocalPlatform()),
    )!;
    const result = await runStrataCli(
      cliPath!,
      [
        "launch",
        "--family",
        launch.family,
        "--model",
        launch.model,
        "--data-dir",
        join(installDir, "..", "strata-data"),
        "--plan",
      ],
      { timeoutMs: 120_000 },
    );
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (result.ok) {
      const bytes = parseStrataPlanBytes(result.data);
      // If this fails, the live plan shape renamed the size field — record
      // the real shape in docs/envoy-local-strata.md §16 and extend the
      // parser's key list.
      expect(bytes, `plan data shape: ${JSON.stringify(result.data)}`).toBeGreaterThan(0);
    }
  });

  it("models remove exists (custom-build pack removal)", async () => {
    const result = await runStrataCli(cliPath!, ["models", "remove", "--help"], {
      timeoutMs: 30_000,
      raw: true,
    });
    expect(result.ok).toBe(true);
  });
});

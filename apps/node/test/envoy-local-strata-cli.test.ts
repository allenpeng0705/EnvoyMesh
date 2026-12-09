/**
 * Phase 71A — strata CLI adapter tests.
 * Exec tests use fake `strata` shell scripts in a temp dir (same convention
 * as envoy-local-runtime tests); pure-function tests run everywhere.
 */
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  resolveStrataCliPath,
  runStrataCli,
  strataCliEnv,
  strataCliVersion,
} from "../src/envoy-local-strata-cli.js";

const itUnix = it.skipIf(process.platform === "win32");

describe("envoy-local-strata-cli", () => {
  const temps: string[] = [];

  afterEach(async () => {
    for (const dir of temps.splice(0)) {
      await rm(dir, { recursive: true, force: true });
    }
  });

  async function makeDir(): Promise<string> {
    const dir = await mkdtemp(join(tmpdir(), "strata-cli-"));
    temps.push(dir);
    return dir;
  }

  /** Write a fake strata shell script returning the absolute path. */
  async function writeFakeCli(
    dir: string,
    body: string,
    rel = "strata",
  ): Promise<string> {
    const cliPath = join(dir, rel);
    await mkdir(dirname(cliPath), { recursive: true });
    await writeFile(cliPath, `#!/bin/sh\n${body}\n`, { mode: 0o755 });
    return cliPath;
  }

  describe("resolveStrataCliPath", () => {
    it("finds the binary at the install dir root", async () => {
      const dir = await makeDir();
      const cliPath = await writeFakeCli(dir, "exit 0");
      expect(resolveStrataCliPath(dir)).toBe(cliPath);
    });

    it("finds strata.exe when only it exists", async () => {
      const dir = await makeDir();
      const cliPath = await writeFakeCli(dir, "exit 0", "strata.exe");
      expect(resolveStrataCliPath(dir)).toBe(cliPath);
    });

    it("finds bin/strata as a fallback layout", async () => {
      const dir = await makeDir();
      const cliPath = await writeFakeCli(dir, "exit 0", join("bin", "strata"));
      expect(resolveStrataCliPath(dir)).toBe(cliPath);
    });

    it("prefers the root binary over bin/", async () => {
      const dir = await makeDir();
      const root = await writeFakeCli(dir, "exit 0");
      await writeFakeCli(dir, "exit 0", join("bin", "strata"));
      expect(resolveStrataCliPath(dir)).toBe(root);
    });

    it("returns undefined when nothing is installed", async () => {
      const dir = await makeDir();
      expect(resolveStrataCliPath(dir)).toBeUndefined();
    });

    it("returns undefined for a missing directory", () => {
      expect(
        resolveStrataCliPath(join(tmpdir(), "strata-definitely-missing-xyz")),
      ).toBeUndefined();
    });
  });

  describe("strataCliEnv", () => {
    it("inherits the base environment", () => {
      const env = strataCliEnv({ PATH: "/usr/bin", HOME: "/home/x" });
      expect(env.PATH).toBe("/usr/bin");
      expect(env.HOME).toBe("/home/x");
    });

    it("passes allowlisted overrides through", () => {
      const env = strataCliEnv({}, { HF_ENDPOINT: "https://hf-mirror.com" });
      expect(env.HF_ENDPOINT).toBe("https://hf-mirror.com");
    });

    it("honors base-env allowlisted values without overrides", () => {
      const env = strataCliEnv({ STRATA_SOURCE: "modelscope" });
      expect(env.STRATA_SOURCE).toBe("modelscope");
    });

    it("overrides win over base values for allowlisted keys", () => {
      const env = strataCliEnv(
        { HF_ENDPOINT: "https://huggingface.co" },
        { HF_ENDPOINT: "https://hf-mirror.com" },
      );
      expect(env.HF_ENDPOINT).toBe("https://hf-mirror.com");
    });

    it("drops non-allowlisted keys from extras", () => {
      const env = strataCliEnv({}, { EVIL_KEY: "x", PATH: "/evil" });
      expect(env.EVIL_KEY).toBeUndefined();
      expect(env.PATH).toBeUndefined();
    });

    it("accepts every documented allowlist key", () => {
      const env = strataCliEnv(
        {},
        {
          HF_ENDPOINT: "a",
          STRATA_SOURCE: "b",
          MODELSCOPE_ENDPOINT: "c",
          STRATA_UPDATE_FEED: "d",
        },
      );
      expect(env.HF_ENDPOINT).toBe("a");
      expect(env.STRATA_SOURCE).toBe("b");
      expect(env.MODELSCOPE_ENDPOINT).toBe("c");
      expect(env.STRATA_UPDATE_FEED).toBe("d");
    });
  });

  describe("runStrataCli", () => {
    itUnix("parses an ok envelope with data", async () => {
      const dir = await makeDir();
      const cliPath = await writeFakeCli(
        dir,
        'printf \'{"schema_version":1,"ok":true,"data":{"version":"0.1.77"}}\\n\'',
      );
      const result = await runStrataCli(cliPath, ["--status"]);
      expect(result).toEqual({
        ok: true,
        data: { version: "0.1.77" },
        raw: '{"schema_version":1,"ok":true,"data":{"version":"0.1.77"}}',
      });
    });

    itUnix("parses an ok envelope without data", async () => {
      const dir = await makeDir();
      const cliPath = await writeFakeCli(
        dir,
        'printf \'{"schema_version":1,"ok":true}\\n\'',
      );
      const result = await runStrataCli(cliPath, ["--status"]);
      expect(result.ok).toBe(true);
      expect((result as { data?: unknown }).data).toBeUndefined();
    });

    itUnix("passes top-level result keys through as data (upstream convention)", async () => {
      // Verified against v0.2.29: `launch --plan` prints
      // {"schema_version":1,"ok":true,"plan":{…}} — no `data` key.
      const dir = await makeDir();
      const cliPath = await writeFakeCli(
        dir,
        'printf \'{"schema_version":1,"ok":true,"plan":{"download":{"gb":7.5},"model":{"model_gb":15.2}}}\\n\'',
      );
      const result = await runStrataCli(cliPath, ["launch", "--plan"]);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.data).toEqual({
        plan: { download: { gb: 7.5 }, model: { model_gb: 15.2 } },
      });
    });

    itUnix("prefers data over top-level keys when both are present", async () => {
      const dir = await makeDir();
      const cliPath = await writeFakeCli(
        dir,
        'printf \'{"schema_version":1,"ok":true,"data":{"a":1},"plan":{"gb":1}}\\n\'',
      );
      const result = await runStrataCli(cliPath, ["--status"]);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.data).toEqual({ a: 1 });
    });

    itUnix("surfaces a structured error envelope with code and message", async () => {
      const dir = await makeDir();
      const cliPath = await writeFakeCli(
        dir,
        'printf \'{"schema_version":1,"ok":false,"error":{"code":"no-engine","message":"no engine for this computer"}}\\n\'',
      );
      const result = await runStrataCli(cliPath, ["launch", "--plan"]);
      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.kind).toBe("cli-error");
      if (result.kind !== "cli-error") return;
      expect(result.code).toBe("no-engine");
      expect(result.message).toBe("no engine for this computer");
    });

    itUnix("trusts the envelope over a zero exit code (upstream quirk)", async () => {
      const dir = await makeDir();
      // "no engine for this computer" exits 0 upstream — the error must
      // still surface as cli-error, never as success.
      const cliPath = await writeFakeCli(
        dir,
        'printf \'{"schema_version":1,"ok":false,"error":{"code":"no-engine","message":"no engine for this computer"}}\\n\'\nexit 0',
      );
      const result = await runStrataCli(cliPath, ["launch"]);
      expect(result.ok).toBe(false);
      if (!result.ok && result.kind === "cli-error") {
        expect(result.code).toBe("no-engine");
      }
    });

    itUnix("trusts the envelope over a NON-zero exit code", async () => {
      const dir = await makeDir();
      const cliPath = await writeFakeCli(
        dir,
        'printf \'{"schema_version":1,"ok":true,"data":{"x":1}}\\n\'\nexit 3',
      );
      const result = await runStrataCli(cliPath, ["--status"]);
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.data).toEqual({ x: 1 });
    });

    itUnix("flags bad output when no envelope is present (exit 0)", async () => {
      const dir = await makeDir();
      const cliPath = await writeFakeCli(dir, 'echo "loading TUI…"');
      const result = await runStrataCli(cliPath, ["--status"]);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.kind).toBe("bad-output");
    });

    itUnix("fails closed on a newer envelope schema_version", async () => {
      const dir = await makeDir();
      const cliPath = await writeFakeCli(
        dir,
        'printf \'{"schema_version":2,"ok":true,"data":{"x":1}}\\n\'',
      );
      const result = await runStrataCli(cliPath, ["--status"]);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.kind).toBe("bad-output");
    });

    itUnix("spawn-failed messages never leak argv (API-key canary)", async () => {
      const dir = await makeDir();
      const canary = "super-secret-canary-key";
      const missing = await runStrataCli(join(dir, "nope"), [
        "launch",
        "--api-key",
        canary,
      ]);
      expect(missing.ok).toBe(false);
      expect(JSON.stringify(missing)).not.toContain(canary);

      // Crash without an envelope: execFile's error embeds the full argv —
      // the sanitized message must reduce to the exit code only.
      const cliPath = await writeFakeCli(dir, 'echo "panic" >&2\nexit 2');
      const crashed = await runStrataCli(cliPath, [
        "launch",
        "--api-key",
        canary,
      ]);
      expect(crashed.ok).toBe(false);
      if (!crashed.ok) {
        expect(crashed.kind).toBe("spawn-failed");
        if (crashed.kind === "spawn-failed") {
          expect(crashed.message).toBe("exit code 2");
        }
      }
      expect(JSON.stringify(crashed)).not.toContain(canary);
    });

    itUnix("parses the envelope after log lines", async () => {
      const dir = await makeDir();
      const cliPath = await writeFakeCli(
        dir,
        'echo "2026-12-09 INFO downloading…"\nprintf \'{"schema_version":1,"ok":true}\\n\'',
      );
      const result = await runStrataCli(cliPath, ["update", "--check"]);
      expect(result.ok).toBe(true);
    });

    itUnix("reports spawn-failed for a missing binary", async () => {
      const dir = await makeDir();
      const result = await runStrataCli(join(dir, "nope"), ["--status"]);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.kind).toBe("spawn-failed");
    });

    itUnix("reports spawn-failed for a non-executable file", async () => {
      const dir = await makeDir();
      const cliPath = join(dir, "strata");
      await writeFile(cliPath, "#!/bin/sh\nexit 0\n", { mode: 0o644 });
      const result = await runStrataCli(cliPath, ["--status"]);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.kind).toBe("spawn-failed");
    });

    itUnix("kills a hanging CLI and reports timeout", async () => {
      const dir = await makeDir();
      const cliPath = await writeFakeCli(dir, "sleep 30");
      const started = Date.now();
      const result = await runStrataCli(cliPath, ["launch"], { timeoutMs: 300 });
      expect(Date.now() - started).toBeLessThan(15_000);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.kind).toBe("timeout");
    }, 20_000);

    itUnix("appends --no-tui --output json to every managed call", async () => {
      const dir = await makeDir();
      const argvFile = join(dir, "argv.txt");
      const cliPath = await writeFakeCli(
        dir,
        `printf '%s\\n' "$@" > "${argvFile}"\nprintf '{"schema_version":1,"ok":true}\\n'`,
      );
      const result = await runStrataCli(cliPath, ["launch", "--family", "X"]);
      expect(result.ok).toBe(true);
      const argv = (await readFile(argvFile, "utf8")).trim().split("\n");
      expect(argv).toEqual([
        "launch",
        "--family",
        "X",
        "--no-tui",
        "--output",
        "json",
      ]);
    });

    itUnix("raw mode skips the headless flags", async () => {
      const dir = await makeDir();
      const argvFile = join(dir, "argv.txt");
      const cliPath = await writeFakeCli(
        dir,
        `printf '%s\\n' "$@" > "${argvFile}"\necho "strata 0.1.77"`,
      );
      const result = await runStrataCli(cliPath, ["--version"], { raw: true });
      expect(result.ok).toBe(true);
      const argv = (await readFile(argvFile, "utf8")).trim().split("\n");
      expect(argv).toEqual(["--version"]);
    });

    itUnix("never runs args through a shell (injection safety)", async () => {
      const dir = await makeDir();
      const marker = join(dir, "pwned");
      const argvFile = join(dir, "argv.txt");
      const cliPath = await writeFakeCli(
        dir,
        `printf '%s\\n' "$@" > "${argvFile}"\nprintf '{"schema_version":1,"ok":true}\\n'`,
      );
      const evil = `$(touch ${marker})`;
      const result = await runStrataCli(cliPath, ["launch", "--family", evil]);
      expect(result.ok).toBe(true);
      expect(existsSync(marker)).toBe(false);
      const argv = (await readFile(argvFile, "utf8")).trim().split("\n");
      expect(argv).toContain(evil);
    });

    itUnix("forwards allowlisted env but not arbitrary extras", async () => {
      const dir = await makeDir();
      const envFile = join(dir, "env.txt");
      const cliPath = await writeFakeCli(
        dir,
        `printf '%s|%s|%s' "$HF_ENDPOINT" "$STRATA_SOURCE" "$EVIL_KEY" > "${envFile}"\nprintf '{"schema_version":1,"ok":true}\\n'`,
      );
      const result = await runStrataCli(cliPath, ["launch"], {
        env: {
          HF_ENDPOINT: "https://hf-mirror.com",
          STRATA_SOURCE: "modelscope",
          EVIL_KEY: "should-not-appear",
        },
      });
      expect(result.ok).toBe(true);
      const seen = await readFile(envFile, "utf8");
      expect(seen).toBe("https://hf-mirror.com|modelscope|");
    });

    itUnix("raw mode reports bad-output on non-zero exit", async () => {
      const dir = await makeDir();
      const cliPath = await writeFakeCli(dir, 'echo "boom" >&2\nexit 1');
      const result = await runStrataCli(cliPath, ["--version"], { raw: true });
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.kind).toBe("bad-output");
        if (result.kind === "bad-output") expect(result.raw).toBe("boom");
      }
    });
  });

  describe("strataCliVersion", () => {
    itUnix("parses a bare version", async () => {
      const dir = await makeDir();
      const cliPath = await writeFakeCli(dir, 'echo "0.1.77"');
      expect(await strataCliVersion(cliPath)).toBe("0.1.77");
    });

    itUnix("parses a prefixed version line", async () => {
      const dir = await makeDir();
      const cliPath = await writeFakeCli(dir, 'echo "strata 0.1.78"');
      expect(await strataCliVersion(cliPath)).toBe("0.1.78");
    });

    itUnix("returns undefined when the CLI fails", async () => {
      const dir = await makeDir();
      const cliPath = await writeFakeCli(dir, "exit 1");
      expect(await strataCliVersion(cliPath)).toBeUndefined();
    });

    itUnix("returns undefined for unparseable output", async () => {
      const dir = await makeDir();
      const cliPath = await writeFakeCli(dir, 'echo "no version here"');
      expect(await strataCliVersion(cliPath)).toBeUndefined();
    });

    itUnix("returns undefined for a missing binary", async () => {
      const dir = await makeDir();
      expect(
        await strataCliVersion(join(dir, "missing-strata")),
      ).toBeUndefined();
    });
  });
});

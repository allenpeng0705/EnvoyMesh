/**
 * strata-control CLI adapter (Phase 71).
 * Absolute-path, argv-array spawn — never a shell, never an installer script.
 * Every call runs headless (`--no-tui --output json`) and parses the JSON
 * envelope `{schema_version, ok, data?, error?{code, message}}`.
 *
 * Exit codes are never trusted: upstream exits 0 even for some failures
 * ("no engine for this computer"), so the envelope is the source of truth.
 */
import { execFile, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

/** Relative candidates inside the install dir, in probe order. */
const CLI_CANDIDATES = [
  "strata",
  "strata.exe",
  join("bin", "strata"),
  join("bin", "strata.exe"),
] as const;

/**
 * Absolute path to the strata binary inside `installDir`, or undefined when
 * not installed. Callers treat undefined as cli-not-installed.
 */
export function resolveStrataCliPath(installDir: string): string | undefined {
  for (const rel of CLI_CANDIDATES) {
    const candidate = join(installDir, rel);
    if (existsSync(candidate)) return candidate;
  }
  return undefined;
}

/** Env vars forwarded to the CLI when set (region / mirror selection). */
const ENV_ALLOWLIST = [
  "HF_ENDPOINT",
  "STRATA_SOURCE",
  "MODELSCOPE_ENDPOINT",
  "STRATA_UPDATE_FEED",
] as const;

export function strataCliEnv(
  base: NodeJS.ProcessEnv = process.env,
  extra?: Record<string, string>,
): Record<string, string> {
  const env: Record<string, string> = {};
  // Inherit the full base environment (PATH etc. matter on some platforms);
  // user-level HF_ENDPOINT / STRATA_SOURCE / … pass through when set.
  for (const [key, value] of Object.entries(base)) {
    if (value !== undefined) env[key] = value;
  }
  // Region/mirror overrides: only allowlisted keys may be injected.
  for (const key of ENV_ALLOWLIST) {
    const fromExtra = extra?.[key];
    if (fromExtra !== undefined) env[key] = fromExtra;
  }
  return env;
}

export type StrataCliResult =
  | { ok: true; data?: unknown; raw: string }
  /** CLI ran and reported a structured error (possibly with exit code 0). */
  | { ok: false; kind: "cli-error"; code: string; message: string; raw: string }
  /** Output was not the expected JSON envelope. */
  | { ok: false; kind: "bad-output"; raw: string }
  /** User-cancelled via AbortSignal (streaming variant). */
  | { ok: false; kind: "aborted"; message: string }
  | { ok: false; kind: "spawn-failed" | "timeout"; message: string };

interface StrataEnvelope {
  schema_version?: number;
  ok?: boolean;
  data?: unknown;
  error?: { code?: unknown; message?: unknown };
  /** Upstream puts results at the envelope top level — keep them. */
  [key: string]: unknown;
}

/**
 * Upstream's convention is results at the envelope TOP LEVEL
 * (`{"ok":true,"plan":{…}}`, launch's `serving` / `urls` / `notices`, …) —
 * `data` is the exception, not the rule (verified against
 * `strata_cli/launch/cmd.py` @ v0.2.29). When `data` is absent, pass the
 * remaining keys through as `data` so consumers can read them — the 71C
 * launch `--plan` disk gate depends on it.
 */
function envelopeResultData(envelope: StrataEnvelope): unknown {
  if (envelope.data !== undefined) return envelope.data;
  const rest: Record<string, unknown> = { ...envelope };
  delete rest.schema_version;
  delete rest.ok;
  delete rest.error;
  return Object.keys(rest).length > 0 ? rest : undefined;
}

export interface RunStrataCliOptions {
  /** Milliseconds before the child is killed. Default 60 000. */
  timeoutMs?: number;
  /** Allowlisted env overrides (HF_ENDPOINT, STRATA_SOURCE, …). */
  env?: Record<string, string>;
  /**
   * Skip the headless JSON flags (`--version` prints plain text).
   * Raw mode returns whatever stdout produced as `raw` with ok=true on
   * exit code 0.
   */
  raw?: boolean;
}

function parseEnvelope(stdout: string): StrataEnvelope | undefined {
  const trimmed = stdout.trim();
  if (!trimmed) return undefined;
  // The CLI may print log lines before the envelope — take the last line
  // that starts with '{' (envelope is single-line JSON).
  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().startsWith("{"));
  const candidate = lines.length > 0 ? lines[lines.length - 1]! : trimmed;
  try {
    const parsed = JSON.parse(candidate) as StrataEnvelope;
    if (!parsed || typeof parsed !== "object" || !("ok" in parsed)) {
      return undefined;
    }
    // Fail closed on a newer envelope schema we were not written against.
    if (
      parsed.schema_version !== undefined &&
      parsed.schema_version !== 1
    ) {
      return undefined;
    }
    return parsed;
  } catch {
    return undefined;
  }
}

/**
 * execFile error messages embed the full argv ("Command failed: strata --api-key
 * …") — never propagate them. Reduce to the exit code / signal so a pinned
 * API key can never leak into status errors or audit logs.
 */
function sanitizeExecError(error: Error & { code?: unknown; signal?: unknown }): string {
  if (typeof error.code === "number") return `exit code ${error.code}`;
  if (typeof error.code === "string" && error.code) return error.code; // ENOENT, EACCES, …
  if (typeof error.signal === "string" && error.signal) return `signal ${error.signal}`;
  return "process failed";
}

/**
 * Run the strata CLI with an argv array (no shell). Never throws on
 * CLI-reported errors — inspect the discriminated result instead.
 */
export async function runStrataCli(
  cliPath: string,
  args: readonly string[],
  opts: RunStrataCliOptions = {},
): Promise<StrataCliResult> {
  const finalArgs = opts.raw ? [...args] : [...args, "--no-tui", "--output", "json"];
  return new Promise((resolvePromise) => {
    let child;
    try {
      child = execFile(
        cliPath,
        finalArgs,
        {
          timeout: opts.timeoutMs ?? 60_000,
          env: strataCliEnv(process.env, opts.env),
          windowsHide: true,
          maxBuffer: 16 * 1024 * 1024,
        },
        (error, stdout, stderr) => {
          const out = stdout;
          const errText = stderr;
          if (error && (error as { killed?: boolean }).killed) {
            resolvePromise({
              ok: false,
              kind: "timeout",
              message: `strata timed out after ${opts.timeoutMs ?? 60_000}ms`,
            });
            return;
          }
          if (opts.raw) {
            if (error) {
              resolvePromise({
                ok: false,
                kind: "bad-output",
                raw: errText.trim() || out.trim() || String(error.message ?? error),
              });
            } else {
              resolvePromise({ ok: true, raw: out.trim() });
            }
            return;
          }
          const envelope = parseEnvelope(out);
          // The envelope wins over the exit code (upstream exits 0 on some
          // failures); only without one do exec errors matter.
          if (!envelope && error) {
            resolvePromise({
              ok: false,
              kind: "spawn-failed",
              message: sanitizeExecError(error),
            });
            return;
          }
          if (!envelope) {
            resolvePromise({
              ok: false,
              kind: "bad-output",
              raw: (out.trim() || errText.trim()).slice(0, 2000),
            });
            return;
          }
          if (envelope.ok === true) {
            const data = envelopeResultData(envelope);
            resolvePromise({
              ok: true,
              ...(data !== undefined ? { data } : {}),
              raw: out.trim(),
            });
            return;
          }
          resolvePromise({
            ok: false,
            kind: "cli-error",
            code:
              typeof envelope.error?.code === "string" && envelope.error.code
                ? envelope.error.code
                : "unknown",
            message:
              typeof envelope.error?.message === "string" && envelope.error.message
                ? envelope.error.message
                : "strata reported an error",
            raw: out.trim(),
          });
        },
      );
    } catch (err) {
      resolvePromise({
        ok: false,
        kind: "spawn-failed",
        message: sanitizeExecError(err as Error),
      });
      return;
    }
    child.on("error", (err) => {
      resolvePromise({
        ok: false,
        kind: "spawn-failed",
        message: sanitizeExecError(err),
      });
    });
  });
}

export interface RunStrataCliStreamingOptions {
  /** Overall deadline — model packs are 10–30 GB, so default 6 hours. */
  timeoutMs?: number;
  /** Allowlisted env overrides (HF_ENDPOINT, STRATA_SOURCE, …). */
  env?: Record<string, string>;
  /** User cancel — kills the child (SIGTERM) and resolves as aborted. */
  signal?: AbortSignal;
  /**
   * Called for every non-terminal JSON envelope line the CLI prints
   * (download progress). Terminal ok:true / ok:false envelopes are
   * collected for the final result instead.
   */
  onEnvelope?: (envelope: StrataEnvelope) => void;
}

/**
 * Long-running variant for `strata launch` — spawn with line-buffered stdout
 * (no maxBuffer ceiling over multi-GB downloads). Terminal envelopes win over
 * exit codes, same as {@link runStrataCli}.
 */
export async function runStrataCliStreaming(
  cliPath: string,
  args: readonly string[],
  opts: RunStrataCliStreamingOptions = {},
): Promise<StrataCliResult> {
  const timeoutMs = opts.timeoutMs ?? 6 * 60 * 60 * 1000;
  const finalArgs = [...args, "--no-tui", "--output", "json"];
  return new Promise((resolvePromise) => {
    let child: ReturnType<typeof spawn> | undefined;
    let aborted = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onAbort = (): void => {
      aborted = true;
      child?.kill("SIGTERM");
    };
    let settled = false;
    const settle = (result: StrataCliResult): void => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      opts.signal?.removeEventListener("abort", onAbort);
      resolvePromise(result);
    };

    try {
      child = spawn(cliPath, finalArgs, {
        env: strataCliEnv(process.env, opts.env),
        windowsHide: true,
        stdio: ["ignore", "pipe", "pipe"],
      });
    } catch (err) {
      settle({ ok: false, kind: "spawn-failed", message: sanitizeExecError(err as Error) });
      return;
    }

    if (opts.signal?.aborted) {
      onAbort();
    } else {
      opts.signal?.addEventListener("abort", onAbort, { once: true });
    }
    let timedOut = false;
    timer = setTimeout(() => {
      timedOut = true;
      child?.kill("SIGTERM");
    }, timeoutMs);
    timer.unref?.();

    let terminalOk: StrataEnvelope | undefined;
    let terminalErr: StrataEnvelope | undefined;
    let buffer = "";
    let stderrTail = "";

    const handleLine = (line: string): void => {
      const trimmed = line.trim();
      if (!trimmed.startsWith("{")) return;
      const envelope = parseEnvelope(trimmed);
      if (envelope) {
        if (envelope.ok === true) {
          terminalOk = envelope;
        } else {
          terminalErr = envelope;
        }
        return;
      }
      // Not a v1 envelope — could be a progress object without `ok`.
      let parsed: unknown;
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        return;
      }
      if (
        parsed &&
        typeof parsed === "object" &&
        (parsed as { schema_version?: unknown }).schema_version !== undefined &&
        (parsed as { schema_version?: unknown }).schema_version !== 1
      ) {
        return; // fail closed on a newer schema
      }
      opts.onEnvelope?.(parsed as StrataEnvelope);
    };

    const stdout = child.stdout;
    const stderr = child.stderr;
    if (!stdout || !stderr) {
      child.kill("SIGTERM");
      settle({
        ok: false,
        kind: "spawn-failed",
        message: "strata child stdio unavailable",
      });
      return;
    }
    stdout.setEncoding("utf8");
    stdout.on("data", (chunk: string) => {
      buffer += chunk;
      let idx;
      while ((idx = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 1);
        handleLine(line);
      }
    });
    stderr.setEncoding("utf8");
    stderr.on("data", (chunk: string) => {
      stderrTail = (stderrTail + chunk).slice(-2000);
    });

    child.on("error", (err) => {
      settle({
        ok: false,
        kind: "spawn-failed",
        message: sanitizeExecError(err),
      });
    });

    child.on("close", () => {
      if (buffer.trim()) handleLine(buffer);
      if (aborted) {
        settle({ ok: false, kind: "aborted", message: "cancelled" });
        return;
      }
      if (timedOut) {
        settle({
          ok: false,
          kind: "timeout",
          message: `strata timed out after ${timeoutMs}ms`,
        });
        return;
      }
      if (terminalOk) {
        const data = envelopeResultData(terminalOk);
        settle({
          ok: true,
          ...(data !== undefined ? { data } : {}),
          raw: "",
        });
        return;
      }
      if (terminalErr) {
        settle({
          ok: false,
          kind: "cli-error",
          code:
            typeof terminalErr.error?.code === "string" && terminalErr.error.code
              ? terminalErr.error.code
              : "unknown",
          message:
            typeof terminalErr.error?.message === "string" &&
            terminalErr.error.message
              ? terminalErr.error.message
              : "strata reported an error",
          raw: "",
        });
        return;
      }
      settle({
        ok: false,
        kind: "bad-output",
        raw: stderrTail.trim().slice(0, 2000),
      });
    });
  });
}

/**
 * `strata --version` — plain-text output (raw mode). Returns the trimmed
 * version string, or undefined when the CLI cannot report one.
 */
export async function strataCliVersion(
  cliPath: string,
  timeoutMs = 10_000,
): Promise<string | undefined> {
  const result = await runStrataCli(cliPath, ["--version"], { raw: true, timeoutMs });
  if (!result.ok) return undefined;
  const text = result.raw.trim();
  if (!text) return undefined;
  // Accept "0.1.77" or "strata 0.1.77" — return the version token.
  const match = /(\d+\.\d+[\w.-]*)/.exec(text);
  return match ? match[1] : undefined;
}

/**
 * Directory a packaged EnvoyMesh build should compile envoy-harness from.
 *
 * stdout is one absolute path. Notes go to stderr.
 *
 * The sibling checkout is a developer's working tree. When it is not exactly
 * the pin, or it has uncommitted files, the build uses a detached worktree at
 * scripts/envoy-harness.pin and leaves the sibling where it is.
 * ENVOY_HARNESS_COMMIT overrides the pin. ENVOY_HARNESS_ALLOW_UNPINNED=1
 * builds the sibling anyway.
 */

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, symlinkSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const sibling = path.resolve(process.argv[2] ?? "");
const FULL_COMMIT = /^[0-9a-f]{40}$/;

if (!sibling) {
  console.error("resolve-harness-pin: pass the envoy-harness checkout path");
  process.exit(1);
}

function git(cwd, args) {
  return spawnSync("git", args, { cwd, encoding: "utf8" });
}

function gitFailure(result) {
  return (result.stderr || result.stdout || "").trim().split("\n").find((line) => line.trim()) ?? "no output";
}

function must(cwd, args) {
  const result = git(cwd, args);
  if (result.status !== 0) {
    throw new Error(`git ${args.join(" ")} failed: ${gitFailure(result)}`);
  }
  return (result.stdout ?? "").trim();
}

const override = (process.env.ENVOY_HARNESS_COMMIT ?? "").trim();
let pin;
let from;
if (override.length > 0) {
  pin = override;
  from = "ENVOY_HARNESS_COMMIT";
} else {
  const pinFile = path.join(repoRoot, "scripts", "envoy-harness.pin");
  try {
    pin = readFileSync(pinFile, "utf8").trim();
  } catch {
    console.error(`the Envoy Harness pin is missing: scripts/envoy-harness.pin`);
    process.exit(1);
  }
  from = "scripts/envoy-harness.pin";
}
if (!FULL_COMMIT.test(pin)) {
  console.error(`${from} is not a full 40-character commit: ${JSON.stringify(pin)}`);
  process.exit(1);
}

const headResult = git(sibling, ["rev-parse", "HEAD"]);
const head = headResult.status === 0 ? headResult.stdout.trim() : "";
const dirtyResult = git(sibling, ["status", "--porcelain"]);
const dirty = dirtyResult.status === 0 && dirtyResult.stdout.trim().length > 0;

if (process.env.ENVOY_HARNESS_ALLOW_UNPINNED?.trim() === "1") {
  console.error(
    `Building ${sibling} at ${head || "unknown"} because ENVOY_HARNESS_ALLOW_UNPINNED=1. Pin is ${pin}.`,
  );
  console.log(sibling);
  process.exit(0);
}

if (head === pin && !dirty) {
  console.error(`Building pinned ${pin} from ${sibling} (${from}).`);
  console.log(sibling);
  process.exit(0);
}

const worktree = path.join(repoRoot, ".cache", "envoy-harness-pin");
mkdirSync(path.dirname(worktree), { recursive: true });
try {
  if (!existsSync(path.join(worktree, ".git"))) {
    must(sibling, ["worktree", "add", "--detach", worktree, pin]);
  } else {
    must(worktree, ["checkout", "--detach", "--force", pin]);
  }
  const landed = must(worktree, ["rev-parse", "HEAD"]);
  if (landed !== pin) {
    throw new Error(`worktree landed on ${landed}, not ${pin}`);
  }
} catch (err) {
  const detail = err instanceof Error ? err.message : String(err);
  console.error(
    `envoy-harness at ${sibling} is ${head || "not a git checkout"}${dirty ? " with uncommitted changes" : ""}, and pin ${pin} (${from}) could not be checked out beside it.\n` +
      `  ${detail}\n` +
      "  The sibling checkout was left as-is. Fetch that commit into the sibling, or set ENVOY_HARNESS_ALLOW_UNPINNED=1 for a local build.",
  );
  process.exit(1);
}

const modulesLink = path.join(worktree, "node_modules");
const siblingModules = path.join(sibling, "node_modules");
if (!existsSync(modulesLink) && existsSync(siblingModules)) {
  let linked = false;
  try {
    symlinkSync(siblingModules, modulesLink);
    linked = true;
  } catch {
    // Windows often needs a directory junction when a symlink is refused.
    try {
      symlinkSync(siblingModules, modulesLink, "junction");
      linked = true;
    } catch {
      linked = false;
    }
  }
  if (!linked) {
    console.error(`warning: could not link node_modules into ${worktree}`);
  }
}

console.error(
  `Building pinned ${pin} from ${worktree} (${from}). Sibling at ${sibling} stays at ${head || "unknown"}.`,
);
console.log(worktree);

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
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
} from "node:fs";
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
  const text = `${result.stderr ?? ""}\n${result.stdout ?? ""}`.trim();
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  // Progress like "Preparing worktree…" is on stderr even when a later line is fatal.
  return (
    lines.find((line) => /^fatal:/i.test(line)) ??
    lines.find((line) => /^error:/i.test(line)) ??
    lines[lines.length - 1] ??
    "no output"
  );
}

function must(cwd, args) {
  const result = git(cwd, args);
  if (result.status !== 0) {
    throw new Error(`git ${args.join(" ")} failed: ${gitFailure(result)}`);
  }
  return (result.stdout ?? "").trim();
}

/** Directory junction on Windows when a symlink is refused. */
function linkDir(target, linkPath) {
  if (existsSync(linkPath)) return true;
  if (!existsSync(target)) return false;
  try {
    symlinkSync(target, linkPath);
    return true;
  } catch {
    try {
      symlinkSync(target, linkPath, "junction");
      return true;
    } catch {
      return false;
    }
  }
}

/**
 * pnpm puts deps under packages/<name>/node_modules, not the repo root.
 * The pin worktree sits under EnvoyMesh/.cache — without those package
 * links, TypeScript walks into EnvoyMesh/node_modules and picks Mesh's
 * zod 4 for harness sources that require zod 3 (ZodEffects, etc.).
 */
function linkHarnessModules(worktree, siblingRoot) {
  const siblingModules = path.join(siblingRoot, "node_modules");
  if (!existsSync(siblingModules)) {
    console.error(
      `warning: ${siblingRoot} has no node_modules; run pnpm install there before building`,
    );
    return;
  }
  if (!linkDir(siblingModules, path.join(worktree, "node_modules"))) {
    console.error(`warning: could not link node_modules into ${worktree}`);
  }

  const siblingPackages = path.join(siblingRoot, "packages");
  const worktreePackages = path.join(worktree, "packages");
  if (!existsSync(siblingPackages) || !existsSync(worktreePackages)) return;

  for (const name of readdirSync(siblingPackages)) {
    const src = path.join(siblingPackages, name, "node_modules");
    if (!existsSync(src)) continue;
    const destParent = path.join(worktreePackages, name);
    if (!existsSync(destParent)) continue;
    if (!linkDir(src, path.join(destParent, "node_modules"))) {
      console.error(`warning: could not link packages/${name}/node_modules into the pin worktree`);
    }
  }

  const zodLink = path.join(worktree, "packages", "envoy-harness", "node_modules", "zod");
  if (!existsSync(zodLink)) {
    console.error(
      "pin worktree cannot see zod under packages/envoy-harness/node_modules.\n" +
        "  Run `pnpm install` in the envoy-harness sibling, then rebuild.",
    );
    process.exit(1);
  }
}

/**
 * Drop a stale pin worktree. A previous failed build often leaves the directory
 * (or a registered worktree with a missing/broken .git); either blocks `worktree add`.
 */
function removePinWorktree(siblingRoot, worktreePath) {
  git(siblingRoot, ["worktree", "remove", "--force", worktreePath]);
  git(siblingRoot, ["worktree", "prune"]);
  if (existsSync(worktreePath)) {
    rmSync(worktreePath, { recursive: true, force: true });
  }
}

function ensurePinWorktree(siblingRoot, worktreePath, pinCommit) {
  mkdirSync(path.dirname(worktreePath), { recursive: true });

  if (existsSync(path.join(worktreePath, ".git"))) {
    const checkout = git(worktreePath, ["checkout", "--detach", "--force", pinCommit]);
    if (checkout.status === 0) {
      const landed = must(worktreePath, ["rev-parse", "HEAD"]);
      if (landed === pinCommit) return;
    }
    removePinWorktree(siblingRoot, worktreePath);
  } else if (existsSync(worktreePath)) {
    removePinWorktree(siblingRoot, worktreePath);
  }

  must(siblingRoot, ["worktree", "add", "--detach", worktreePath, pinCommit]);
  const landed = must(worktreePath, ["rev-parse", "HEAD"]);
  if (landed !== pinCommit) {
    throw new Error(`worktree landed on ${landed}, not ${pinCommit}`);
  }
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
try {
  ensurePinWorktree(sibling, worktree, pin);
} catch (err) {
  const detail = err instanceof Error ? err.message : String(err);
  console.error(
    `envoy-harness at ${sibling} is ${head || "not a git checkout"}${dirty ? " with uncommitted changes" : ""}, and pin ${pin} (${from}) could not be checked out beside it.\n` +
      `  ${detail}\n` +
      "  The sibling checkout was left as-is. Fetch that commit into the sibling, or set ENVOY_HARNESS_ALLOW_UNPINNED=1 for a local build.",
  );
  process.exit(1);
}

linkHarnessModules(worktree, sibling);

console.error(
  `Building pinned ${pin} from ${worktree} (${from}). Sibling at ${sibling} stays at ${head || "unknown"}.`,
);
console.log(worktree);

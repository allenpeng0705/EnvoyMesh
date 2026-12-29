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
 *
 * --ensure-built builds the chosen checkout when its dist output is missing, so
 * callers that only copy dist (node runtime staging) get the pinned commit.
 */

import { spawnSync } from "node:child_process";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import {
  buildMeshDeps,
  ensureHarnessCommit,
  harnessNeedsInstall,
  installHarness,
  linkDir,
  repoRoot,
  restoreHarnessLinks,
} from "./harness-install.mjs";
const ensureBuilt = process.argv.includes("--ensure-built");
const sibling = path.resolve(process.argv[2] ?? "");
const FULL_COMMIT = /^[0-9a-f]{40}$/;
const HARNESS_BUILD_ORDER = [
  "envoy-process",
  "envoy-harness",
  "envoy-harness-client",
  "envoy-harness-peer",
  "envoy-harness-adapter",
  "envoy-harness-tui",
];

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

/** Older builds symlinked the sibling's node_modules into the worktree. */
function dropLinkedModules(worktreePath) {
  const packages = path.join(worktreePath, "packages");
  const roots = [worktreePath];
  if (existsSync(packages)) {
    for (const name of readdirSync(packages)) roots.push(path.join(packages, name));
  }
  for (const root of roots) {
    const modules = path.join(root, "node_modules");
    if (lstatSync(modules, { throwIfNoEntry: false })?.isSymbolicLink()) unlinkSync(modules);
  }
}

/** Install the pin's own dependencies, including its Oasis version. */
function installPinModules(worktreePath, pinCommit) {
  // envoy-harness resolves EnvoyMesh packages at ../EnvoyMesh.
  const meshLink = path.join(path.dirname(worktreePath), "EnvoyMesh");
  if (lstatSync(meshLink, { throwIfNoEntry: false })?.isSymbolicLink()) {
    if (!existsSync(meshLink) || realpathSync(meshLink) !== realpathSync(repoRoot)) unlinkSync(meshLink);
  }
  if (!existsSync(meshLink)) linkDir(repoRoot, meshLink);

  dropLinkedModules(worktreePath);
  const marker = path.join(worktreePath, "node_modules", ".envoymesh-harness-pin");
  if (existsSync(marker) && readFileSync(marker, "utf8") === pinCommit && !harnessNeedsInstall(worktreePath)) {
    buildMeshDeps();
    restoreHarnessLinks(worktreePath);
    return;
  }
  console.error(`Installing envoy-harness dependencies at pin ${pinCommit}...`);
  installHarness(worktreePath);
  writeFileSync(marker, pinCommit);
}

/**
 * Drop a stale pin worktree. A previous failed build often leaves the directory
 * (or a registered worktree with a missing/broken .git); either blocks `worktree add`.
 */
function removePinWorktree(siblingRoot, worktreePath) {
  dropLinkedModules(worktreePath);
  git(siblingRoot, ["worktree", "remove", "--force", worktreePath]);
  git(siblingRoot, ["worktree", "prune"]);
  if (existsSync(worktreePath)) {
    rmSync(worktreePath, { recursive: true, force: true });
  }
}

function ensurePinWorktree(siblingRoot, worktreePath, pinCommit) {
  mkdirSync(path.dirname(worktreePath), { recursive: true });
  ensureHarnessCommit(siblingRoot, pinCommit);

  if (existsSync(path.join(worktreePath, ".git"))) {
    const previous = git(worktreePath, ["rev-parse", "HEAD"]);
    if (previous.status === 0 && previous.stdout.trim() !== pinCommit) {
      // Build output is ignored by git and would survive the checkout.
      const packages = path.join(worktreePath, "packages");
      for (const entry of existsSync(packages) ? readdirSync(packages, { withFileTypes: true }) : []) {
        if (!entry.isDirectory()) continue;
        const pkgDir = path.join(packages, entry.name);
        rmSync(path.join(pkgDir, "dist"), { recursive: true, force: true });
        for (const file of readdirSync(pkgDir)) {
          if (file.endsWith(".tsbuildinfo")) rmSync(path.join(pkgDir, file), { force: true });
        }
      }
    }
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

function buildIfMissing(dir) {
  const unbuilt = HARNESS_BUILD_ORDER.some((pkg) => !existsSync(path.join(dir, "packages", pkg, "dist")));
  if (!unbuilt) return;
  for (const pkg of HARNESS_BUILD_ORDER) {
    console.error(`Building @envoymesh/${pkg} at pin ${pin}...`);
    const built = spawnSync("pnpm", ["-F", `@envoymesh/${pkg}`, "build"], {
      cwd: dir,
      encoding: "utf8",
      shell: process.platform === "win32",
    });
    if (built.status !== 0) {
      console.error(`${built.stdout ?? ""}${built.stderr ?? ""}${built.error?.message ?? ""}`);
      console.error(`could not build @envoymesh/${pkg} in ${dir}`);
      process.exit(1);
    }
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
  try {
    if (harnessNeedsInstall(sibling)) installHarness(sibling);
    else restoreHarnessLinks(sibling);
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
  if (ensureBuilt) buildIfMissing(sibling);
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

try {
  installPinModules(worktree, pin);
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
}

if (ensureBuilt) buildIfMissing(worktree);

console.error(
  `Building pinned ${pin} from ${worktree} (${from}). Sibling at ${sibling} stays at ${head || "unknown"}.`,
);
console.log(worktree);

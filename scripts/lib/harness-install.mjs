#!/usr/bin/env node
/**
 * Clone, install and build an envoy-harness checkout the same way on every OS.
 *
 *   node scripts/lib/harness-install.mjs clone <dest> [repo-url]
 *   node scripts/lib/harness-install.mjs install <dir> [--build]
 *   node scripts/lib/harness-install.mjs ensure <dir>
 *   node scripts/lib/harness-install.mjs link-mesh <dir>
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
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const HARNESS_PIN_FILE = path.join(repoRoot, "scripts", "envoy-harness.pin");
export const HARNESS_REPO_URL =
  process.env.ENVOY_HARNESS_REPO_URL?.trim() || "https://github.com/allenpeng0705/envoy-harness.git";
export const FULL_COMMIT = /^[0-9a-f]{40}$/;
const MESH_PACKAGES = ["protocol", "identity", "agent-adapter"];
const isWindows = process.platform === "win32";

function readPkg(dir) {
  const file = path.join(dir, "package.json");
  if (!existsSync(file)) return undefined;
  return JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
}

function subdirs(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(dir, entry.name));
}

export function git(cwd, args) {
  return spawnSync("git", args, {
    cwd,
    encoding: "utf8",
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
  });
}

export function gitMust(cwd, args) {
  const result = git(cwd, args);
  if (result.status !== 0) {
    const detail = (result.stderr || result.error?.message || "").trim();
    throw new Error(`git ${args.join(" ")} failed in ${cwd}: ${detail}`);
  }
  return (result.stdout ?? "").trim();
}

/** Run a command with its output on stderr, so stdout stays free for results. */
export function run(cmd, args, cwd) {
  const result = spawnSync(cmd, args, {
    cwd,
    stdio: ["ignore", 2, 2],
    shell: isWindows,
    windowsHide: true,
  });
  if (result.status !== 0) {
    throw new Error(`${cmd} ${args.join(" ")} failed in ${cwd} (${result.error?.message ?? `exit ${result.status}`})`);
  }
}

export function linkDir(target, link) {
  if (isWindows) symlinkSync(path.resolve(target), link, "junction");
  else symlinkSync(path.relative(realpathSync(path.dirname(link)), realpathSync(target)), link, "dir");
}

/** Fetch `commit` into the checkout at `dir` unless it is already there. */
export function ensureHarnessCommit(dir, commit, remote = "origin") {
  const present = () => git(dir, ["cat-file", "-e", `${commit}^{commit}`]).status === 0;
  if (present()) return;
  const shallow = git(dir, ["fetch", "--quiet", "--no-tags", "--depth", "1", remote, commit]);
  if (shallow.status === 0 && present()) return;
  const full = git(dir, ["fetch", "--quiet", "--no-tags", remote]);
  if (full.status === 0 && present()) return;
  const detail = (full.stderr || shallow.stderr || "").trim();
  throw new Error(`could not fetch envoy-harness commit ${commit} from ${remote}${detail ? `: ${detail}` : ""}`);
}

export function cloneHarnessPin(dest, url = HARNESS_REPO_URL) {
  const commit = (process.env.ENVOY_HARNESS_COMMIT?.trim() || readFileSync(HARNESS_PIN_FILE, "utf8")).trim();
  if (!FULL_COMMIT.test(commit)) throw new Error(`envoy-harness pin is not a full commit: ${commit}`);
  if (existsSync(dest)) throw new Error(`${dest} already exists`);
  mkdirSync(dest, { recursive: true });
  try {
    gitMust(dest, ["init", "--quiet"]);
    gitMust(dest, ["remote", "add", "origin", url]);
    ensureHarnessCommit(dest, commit);
    gitMust(dest, ["checkout", "--quiet", "--detach", commit]);
  } catch (error) {
    rmSync(dest, { recursive: true, force: true, maxRetries: 3 });
    throw error;
  }
  console.error(`  envoy-harness ${commit.slice(0, 12)} checked out at ${dest}`);
  return commit;
}

/**
 * pnpm can copy `file:` packages into its store. Point those links at the
 * live package directories so later builds are what consumers load.
 */
function relinkFileCopies(root, consumers, targets) {
  const storePath = path.join(root, "node_modules", ".pnpm");
  if (!existsSync(storePath)) return 0;
  const store = realpathSync(storePath);
  const moduleDirs = [
    path.join(root, "node_modules"),
    path.join(store, "node_modules"),
    ...consumers.map((dir) => path.join(dir, "node_modules")),
    ...subdirs(store).map((dir) => path.join(dir, "node_modules")),
  ];
  let relinked = 0;
  for (const modules of moduleDirs) {
    const scope = path.join(modules, "@envoymesh");
    if (!existsSync(scope) || lstatSync(scope).isSymbolicLink()) continue;
    for (const [name, target] of targets) {
      const link = path.join(modules, ...name.split("/"));
      if (!lstatSync(link, { throwIfNoEntry: false })?.isSymbolicLink() || !existsSync(link)) continue;
      const resolved = realpathSync(link);
      if (resolved === target) continue;
      const [entry] = path.relative(store, resolved).split(path.sep);
      if (!entry.startsWith(`${name.replace("/", "+")}@file+`)) continue;
      unlinkSync(link);
      linkDir(target, link);
      relinked += 1;
    }
  }
  return relinked;
}

function harnessPackages(dir) {
  const packages = new Map();
  for (const pkgDir of subdirs(path.join(dir, "packages"))) {
    const name = readPkg(pkgDir)?.name;
    if (typeof name === "string") packages.set(name, realpathSync(pkgDir));
  }
  return packages;
}

export function restoreHarnessLinks(dir) {
  const targets = harnessPackages(dir);
  const consumers = [...targets.values()];
  for (const name of MESH_PACKAGES) {
    targets.set(`@envoymesh/${name}`, realpathSync(path.join(repoRoot, "packages", name)));
  }
  return relinkFileCopies(dir, consumers, targets) + linkWorkspaceDeps(consumers, targets);
}

/** Make every declared @envoymesh dependency resolve to its live package. */
function linkWorkspaceDeps(consumers, targets) {
  let linked = 0;
  for (const dir of consumers) {
    const pkg = readPkg(dir) ?? {};
    for (const name of Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })) {
      const target = targets.get(name);
      if (!target || target === dir) continue;
      const link = path.join(dir, "node_modules", ...name.split("/"));
      const stat = lstatSync(link, { throwIfNoEntry: false });
      if (stat && existsSync(link) && realpathSync(link) === target) continue;
      if (stat?.isSymbolicLink()) unlinkSync(link);
      else if (stat) rmSync(link, { recursive: true, force: true, maxRetries: 3 });
      mkdirSync(path.dirname(link), { recursive: true });
      linkDir(target, link);
      linked += 1;
    }
  }
  return linked;
}

/** Point EnvoyMesh's copies of harness packages at the live checkout. */
export function linkMeshToHarness(dir) {
  const consumers = [...subdirs(path.join(repoRoot, "apps")), ...subdirs(path.join(repoRoot, "packages"))];
  return relinkFileCopies(repoRoot, consumers, harnessPackages(dir));
}

/** envoy-harness compiles against these EnvoyMesh packages. */
export function buildMeshDeps() {
  const tsc = path.join(repoRoot, "node_modules", "typescript", "bin", "tsc");
  if (!existsSync(tsc)) {
    console.error("  Installing EnvoyMesh dependencies...");
    run("npm", ["install", "--no-audit", "--no-fund"], repoRoot);
  }
  const result = spawnSync(process.execPath, [tsc, "-b", "packages/identity", "packages/agent-adapter"], {
    cwd: repoRoot,
    stdio: ["ignore", 2, 2],
  });
  if (result.status !== 0) throw new Error("could not build packages/identity and packages/agent-adapter");
}

export function installHarness(dir, { build = false } = {}) {
  buildMeshDeps();
  const lockfile = path.join(dir, "pnpm-lock.yaml");
  const original = existsSync(lockfile) ? readFileSync(lockfile) : undefined;
  try {
    // The lockfile records absolute EnvoyMesh paths, so it never matches frozen.
    run("pnpm", ["install", "--no-frozen-lockfile", "--reporter=append-only"], dir);
  } finally {
    if (original) writeFileSync(lockfile, original);
  }
  restoreHarnessLinks(dir);
  if (build) buildHarness(dir);
  const sibling = path.join(repoRoot, "..", "envoy-harness");
  if (existsSync(sibling) && realpathSync(dir) === realpathSync(sibling)) linkMeshToHarness(dir);
}

export function buildHarness(dir) {
  run("pnpm", ["run", "build"], dir);
}

/** True when an existing install is incomplete or has the wrong Oasis version. */
export function harnessNeedsInstall(dir) {
  const harness = path.join(dir, "packages", "envoy-harness");
  const modules = path.join(harness, "node_modules");
  if (!existsSync(path.join(modules, "zod"))) return true;
  for (const pkgDir of harnessPackages(dir).values()) {
    const pkg = readPkg(pkgDir) ?? {};
    for (const name of Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })) {
      const installed = [pkgDir, dir].some((root) => existsSync(path.join(root, "node_modules", ...name.split("/"))));
      if (!installed) return true;
    }
  }
  const wanted = readPkg(harness)?.dependencies?.["@oasiswww/browser"];
  if (!wanted) return false;
  const installed = readPkg(path.join(modules, "@oasiswww", "browser"))?.version;
  return !installed || (/^\d/.test(wanted) && installed !== wanted);
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const [mode, target, extra] = process.argv.slice(2);
  try {
    if (!target) throw new Error("usage: harness-install.mjs clone|install|ensure|link-mesh <dir>");
    const dir = path.resolve(target);
    if (mode === "clone") cloneHarnessPin(dir, extra || HARNESS_REPO_URL);
    else if (mode === "install") installHarness(dir, { build: extra === "--build" });
    else if (mode === "ensure") {
      if (harnessNeedsInstall(dir)) {
        console.error(`Installing envoy-harness dependencies in ${dir}...`);
        installHarness(dir);
      } else restoreHarnessLinks(dir);
    } else if (mode === "link-mesh") linkMeshToHarness(dir);
    else throw new Error(`unknown mode: ${mode}`);
  } catch (error) {
    console.error(`error: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}

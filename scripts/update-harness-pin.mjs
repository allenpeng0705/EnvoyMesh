#!/usr/bin/env node
/**
 * Move scripts/envoy-harness.pin to another envoy-harness commit.
 * Oasis versions come from that commit.
 *
 *   npm run harness:update                    pin ../envoy-harness HEAD
 *   npm run harness:update -- <full-sha>      pin a commit
 *   npm run harness:update -- --latest        pin the remote default branch
 *   npm run harness:update -- --dry-run       show the change only
 *   npm run harness:update -- --no-test       skip the focused tests
 *
 * The candidate is installed, built and tested first. The pin changes only
 * when all of that passes.
 */

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  ensureHarnessCommit,
  FULL_COMMIT,
  git,
  gitMust,
  HARNESS_PIN_FILE,
  HARNESS_REPO_URL,
  installHarness,
  repoRoot,
} from "./lib/harness-install.mjs";

const TESTS = [
  "harness-oasis-bridge",
  "eh-tool-surface",
  "eh-subagent-patterns",
  "agent-runtime-envoy-acp-host",
  "agent-runtime-envoy-factory",
  "agent-runtime-envoy-runtime",
  "envoy-harness-task",
  "envoy-harness-ui-mappers",
  "invoke-envoy-harness-ehui",
].map((name) => `apps/node/test/${name}.test.ts`);

function runNode(args) {
  const result = spawnSync(process.execPath, args, { cwd: repoRoot, stdio: "inherit" });
  if (result.status !== 0) throw new Error(`node ${args.join(" ")} failed (exit ${result.status})`);
}

function readPkg(dir) {
  return JSON.parse(readFileSync(path.join(dir, "package.json"), "utf8"));
}

/** Release builds fetch the pin from the remote, so it has to be there. */
function checkRemoteHas(commit) {
  const probe = path.join(repoRoot, ".cache", `harness-remote-check-${process.pid}`);
  mkdirSync(probe, { recursive: true });
  try {
    gitMust(probe, ["init", "--quiet", "--bare"]);
    ensureHarnessCommit(probe, commit, HARNESS_REPO_URL);
  } catch (error) {
    throw new Error(`${error.message}\nPush that commit to envoy-harness first.`);
  } finally {
    rmSync(probe, { recursive: true, force: true, maxRetries: 3 });
  }
}

function clearBuildOutput(dir) {
  const packages = path.join(dir, "packages");
  for (const entry of readdirSync(packages, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const pkgDir = path.join(packages, entry.name);
    rmSync(path.join(pkgDir, "dist"), { recursive: true, force: true });
    for (const file of readdirSync(pkgDir)) {
      if (file.endsWith(".tsbuildinfo")) rmSync(path.join(pkgDir, file), { force: true });
    }
  }
}

function checkOasis(dir) {
  const harness = path.join(dir, "packages", "envoy-harness");
  const declared = readPkg(harness).dependencies?.["@oasiswww/browser"];
  if (!declared) throw new Error("this envoy-harness commit does not depend on @oasiswww/browser");
  const browserLink = path.join(harness, "node_modules", "@oasiswww", "browser");
  if (!existsSync(browserLink)) throw new Error(`@oasiswww/browser@${declared} was not installed`);

  const browser = realpathSync(browserLink);
  const pkg = readPkg(browser);
  const nativeName = `browser-${process.platform}-${process.arch}`;
  if (pkg.optionalDependencies?.[`@oasiswww/${nativeName}`] && !existsSync(path.join(path.dirname(browser), nativeName))) {
    throw new Error(`@oasiswww/${nativeName}@${pkg.version} was not installed`);
  }
  if (!existsSync(path.join(harness, "dist/tools/builtin/browser/oasis-runtime/native-oasis.mjs"))) {
    throw new Error("the Oasis runtime is missing from the envoy-harness build");
  }
  console.log(`harness:update: @oasiswww/browser ${pkg.version}`);

  if (readPkg(dir).scripts?.["oasis:check"]) {
    const result = spawnSync("pnpm", ["run", "oasis:check"], {
      cwd: dir,
      stdio: "inherit",
      shell: process.platform === "win32",
    });
    if (result.status !== 0) {
      console.warn("harness:update: warning: envoy-harness oasis:check did not pass.");
      console.warn("  If a newer Oasis exists, run `pnpm oasis:update` in envoy-harness and commit that change.");
    }
  }
}

function main() {
  let commit = "";
  let latest = false;
  let dryRun = false;
  let skipTests = false;
  for (const arg of process.argv.slice(2)) {
    if (arg === "--latest") latest = true;
    else if (arg === "--dry-run") dryRun = true;
    else if (arg === "--no-test") skipTests = true;
    else if (FULL_COMMIT.test(arg) && !commit) commit = arg;
    else throw new Error(`unknown argument: ${arg}. Use a full 40-character commit, --latest, --dry-run or --no-test.`);
  }
  if (latest && commit) throw new Error("use either a commit or --latest");

  const sibling = path.join(repoRoot, "..", "envoy-harness");
  if (!existsSync(path.join(sibling, ".git"))) {
    throw new Error(`${sibling} is not a git checkout. Run scripts/install-envoy-harness.sh first.`);
  }
  const previous = gitMust(sibling, ["rev-parse", "HEAD"]);
  const branch = git(sibling, ["symbolic-ref", "--quiet", "--short", "HEAD"]);
  const previousRef = branch.status === 0 ? branch.stdout.trim() : previous;
  if (latest) commit = gitMust(repoRoot, ["ls-remote", HARNESS_REPO_URL, "HEAD"]).split(/\s/)[0];
  if (!commit) commit = previous;
  if (!FULL_COMMIT.test(commit)) throw new Error(`could not resolve an envoy-harness commit: ${commit}`);

  const pinned = readFileSync(HARNESS_PIN_FILE, "utf8").trim();
  console.log(`harness:update: ${pinned.slice(0, 12)} -> ${commit.slice(0, 12)}`);
  if (dryRun) return;
  if (gitMust(sibling, ["status", "--porcelain"])) {
    throw new Error(`${sibling} has uncommitted changes. Commit or stash them first.`);
  }

  checkRemoteHas(commit);
  const moved = commit !== previous;
  if (moved) {
    ensureHarnessCommit(sibling, commit, HARNESS_REPO_URL);
    gitMust(sibling, ["checkout", "--quiet", "--detach", commit]);
    clearBuildOutput(sibling);
  }

  try {
    installHarness(sibling, { build: true });
    checkOasis(sibling);
    runNode(["scripts/check-peer-deps.mjs"]);
    runNode([path.join(repoRoot, "node_modules/typescript/bin/tsc"), "-b"]);
    if (!skipTests) runNode([path.join(repoRoot, "node_modules/vitest/vitest.mjs"), "run", ...TESTS]);
  } catch (error) {
    console.error("harness:update: checks failed; the pin is unchanged.");
    if (moved) {
      gitMust(sibling, previousRef === previous ? ["checkout", "--quiet", "--detach", previous] : ["checkout", "--quiet", previousRef]);
      clearBuildOutput(sibling);
      try {
        installHarness(sibling, { build: true });
        runNode([path.join(repoRoot, "node_modules/typescript/bin/tsc"), "-b"]);
      } catch (rollback) {
        console.error(`harness:update: could not rebuild the previous checkout: ${rollback.message}`);
      }
    }
    throw error;
  }

  writeFileSync(HARNESS_PIN_FILE, `${commit}\n`);
  console.log(`harness:update: scripts/envoy-harness.pin is now ${commit}.`);
}

try {
  main();
} catch (error) {
  console.error(`harness:update: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}

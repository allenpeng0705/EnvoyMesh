#!/usr/bin/env node
/**
 * Resolve the Node.js version to bundle in Tauri desktop builds.
 *
 * With no args: read OpenClaw's engines.node minimum, then pick the newest
 * release on nodejs.org that satisfies it (prefer latest LTS when available).
 *
 * With --prefer-host: keep the build host's Node version when it satisfies the
 * minimum, otherwise resolve a release as above.
 *
 * With --check <version>: exit 0 when that version satisfies the minimum.
 *
 * With one arg: return that version verbatim (explicit pin for reproducible builds).
 */
import { existsSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

const OPENCLAW_PACKAGE_PATHS = [
  join(ROOT, "packages/openclaw/package.json"),
  join(ROOT, "apps/tauri/src-tauri/resources/openclaw/package.json"),
];

// envoy-harness and Oasis need at least this release.
const FALLBACK_MIN = "22.19.0";

function parseMinNode(enginesNode) {
  if (!enginesNode || typeof enginesNode !== "string") return FALLBACK_MIN;
  const match = enginesNode.match(/>=?\s*(\d+\.\d+\.\d+)/);
  return match && semverGte(match[1], FALLBACK_MIN) ? match[1] : FALLBACK_MIN;
}

function readOpenClawMinNode() {
  for (const path of OPENCLAW_PACKAGE_PATHS) {
    if (!existsSync(path)) continue;
    try {
      const pkg = JSON.parse(readFileSync(path, "utf8"));
      const min = parseMinNode(pkg.engines?.node);
      console.error(`[fetch-node-sidecar] OpenClaw requires Node >= ${min} (from ${path})`);
      return min;
    } catch {
      // try next path
    }
  }
  console.error(
    `[fetch-node-sidecar] OpenClaw package.json not found — using minimum Node ${FALLBACK_MIN}`,
  );
  return FALLBACK_MIN;
}

function semverGte(a, b) {
  const pa = a.replace(/^v/, "").split(".").map(Number);
  const pb = b.replace(/^v/, "").split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    const av = pa[i] ?? 0;
    const bv = pb[i] ?? 0;
    if (av > bv) return true;
    if (av < bv) return false;
  }
  return true;
}

const NODE_ABI_BY_MAJOR = { 22: 127, 23: 131, 24: 137, 25: 141, 26: 147 };

/** Node ABIs Oasis ships prebuilds for. Falls back to the known set before install. */
function readOasisAbis() {
  const harness = resolve(process.env.ENVOY_HARNESS_DIR || join(ROOT, "..", "envoy-harness"));
  const target = `${process.platform}-${process.arch}`;
  const browser = join(harness, "packages/envoy-harness/node_modules/@oasiswww/browser");
  if (existsSync(browser)) {
    const native = join(dirname(realpathSync(browser)), `browser-${target}`);
    for (const dir of ["dist/page-runtime/native/prebuilds", "prebuilds"]) {
      const prebuilds = join(native, dir, target);
      if (!existsSync(prebuilds)) continue;
      const abis = readdirSync(prebuilds)
        .map((name) => /^node-abi-(\d+)$/.exec(name)?.[1])
        .filter(Boolean)
        .map(Number);
      if (abis.length > 0) return new Set(abis);
    }
  }
  return new Set([127, 137, 147]);
}

const OASIS_ABIS = readOasisAbis();

function oasisSupports(version, modules) {
  const major = Number(version.replace(/^v/, "").split(".")[0]);
  const abi = modules !== undefined ? Number(modules) : NODE_ABI_BY_MAJOR[major];
  return OASIS_ABIS.has(abi);
}

async function resolveLatestRelease(minVersion) {
  const res = await fetch("https://nodejs.org/dist/index.json");
  if (!res.ok) {
    throw new Error(`Failed to fetch Node.js release index: HTTP ${res.status}`);
  }
  const index = await res.json();
  const eligible = index.filter(
    (entry) =>
      !entry.version.includes("-") &&
      semverGte(entry.version, minVersion) &&
      oasisSupports(entry.version, entry.modules),
  );
  if (eligible.length === 0) {
    throw new Error(`No Node.js release found >= ${minVersion} that Oasis supports`);
  }
  const lts = eligible.find((entry) => entry.lts);
  const picked = lts ?? eligible[0];
  const label = picked.lts ? ` (LTS: ${picked.lts})` : "";
  console.error(`[fetch-node-sidecar] Selected Node ${picked.version}${label}`);
  return picked.version.replace(/^v/, "");
}

const explicit = process.argv[2]?.trim();
if (explicit === "--check") {
  const candidate = (process.argv[3] ?? "").trim().replace(/^v/, "");
  process.exit(candidate && semverGte(candidate, readOpenClawMinNode()) && oasisSupports(candidate) ? 0 : 1);
}
const preferHost = explicit === "--prefer-host";
if (explicit && !preferHost) {
  process.stdout.write(explicit.replace(/^v/, ""));
  process.exit(0);
}

const min = readOpenClawMinNode();
if (preferHost) {
  const host = process.versions.node;
  if (!host.includes("-") && semverGte(host, min) && oasisSupports(host, process.versions.modules)) {
    process.stdout.write(host);
    process.exit(0);
  }
  console.error(`[fetch-node-sidecar] Host Node ${host} is unusable (needs >= ${min} and Oasis support)`);
}
const version = await resolveLatestRelease(min);
process.stdout.write(version);

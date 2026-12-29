#!/usr/bin/env node
/**
 * Stage and verify the Oasis runtime that envoy-harness loads.
 *
 *   node scripts/lib/oasis-runtime.mjs stage <harness-root> <node-bundle-dir>
 *   node scripts/lib/oasis-runtime.mjs verify <node-bundle-dir>
 *
 * Oasis lives in envoy-harness's pnpm store. This copies @oasiswww/browser,
 * the host platform's native package, and the exact dependency versions the
 * harness resolved, nesting a dependency when the bundle already has another
 * version of it.
 */

import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
} from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const OASIS_BROWSER = "@oasiswww/browser";
const OASIS_RUNTIME_DIR = path.join("dist", "tools", "builtin", "browser", "oasis-runtime");
const OASIS_RUNTIME_MODULES = [
  "native-oasis.mjs",
  "print.mjs",
  "visual-diff.mjs",
  "markdown.mjs",
  "redact.mjs",
  "request-policy.mjs",
  "util.mjs",
  "sdk-oasis.mjs",
  "auth-store.mjs",
  "network-rules.mjs",
  "watchers.mjs",
  "events.mjs",
  "pdf-options.mjs",
  "pool.mjs",
];
const OASIS_RUNTIME_CHILDREN = ["sdk-oasis-child.mjs", "sdk-controller.mjs", "pool-child.mjs", "print-worker.mjs"];

function readPkg(dir) {
  return JSON.parse(readFileSync(path.join(dir, "package.json"), "utf8").replace(/^\uFEFF/, ""));
}

function pkgPath(nodeModules, name) {
  return path.join(nodeModules, ...name.split("/"));
}

/** Node's node_modules walk, stopping at `boundary` when given. */
function locate(fromDir, name, boundary) {
  let dir = fromDir;
  for (;;) {
    if (path.basename(dir) !== "node_modules") {
      const candidate = pkgPath(path.join(dir, "node_modules"), name);
      if (existsSync(path.join(candidate, "package.json"))) return candidate;
    }
    if (boundary && dir === boundary) return undefined;
    const parent = path.dirname(dir);
    if (parent === dir) return undefined;
    dir = parent;
  }
}

function nativePackageFor(browserPkg) {
  const name = `${OASIS_BROWSER}-${process.platform}-${process.arch}`;
  return browserPkg.optionalDependencies?.[name] ? name : undefined;
}

function copyPackage(src, dest) {
  rmSync(dest, { recursive: true, force: true });
  mkdirSync(path.dirname(dest), { recursive: true });
  cpSync(src, dest, {
    recursive: true,
    dereference: true,
    filter: (from) => !path.relative(src, from).split(path.sep).includes("node_modules"),
  });
}

function stagedHarness(bundle) {
  return pkgPath(path.join(bundle, "node_modules"), "@envoymesh/envoy-harness");
}

function harnessCompanions(bundle) {
  const scope = path.join(bundle, "node_modules", "@envoymesh");
  return readdirSync(scope).filter(
    (name) => name !== "envoy-harness" && (name === "envoy-process" || name.startsWith("envoy-harness-")),
  );
}

/** Oasis plus every third-party production dependency of a harness package. */
function harnessDeps(harnessPkg) {
  const deps = new Set(harnessPkg.name === "@envoymesh/envoy-harness" ? [OASIS_BROWSER] : []);
  const optional = harnessPkg.optionalDependencies ?? {};
  for (const dep of Object.keys(harnessPkg.dependencies ?? {})) {
    if (!dep.startsWith("@envoymesh/") && !(dep in optional)) deps.add(dep);
  }
  return [...deps];
}

function stage(harnessRoot, bundle) {
  const srcHarness = path.join(harnessRoot, "packages", "envoy-harness");
  const destHarness = stagedHarness(bundle);
  const topModules = path.join(bundle, "node_modules");
  const walked = new Set();
  let copied = 0;

  const place = (srcParent, destParent, name, required) => {
    const found = locate(srcParent, name);
    if (!found) {
      if (required) {
        throw new Error(`${name} not found from ${srcParent}. Run: (cd ${harnessRoot} && pnpm install)`);
      }
      return undefined;
    }
    const src = realpathSync(found);
    const pkg = readPkg(src);
    let dest = locate(destParent, name, bundle);
    if (!dest || readPkg(dest).version !== pkg.version) {
      const top = pkgPath(topModules, name);
      dest = existsSync(top) ? pkgPath(path.join(destParent, "node_modules"), name) : top;
      copyPackage(src, dest);
      copied += 1;
    }
    if (!walked.has(dest)) {
      walked.add(dest);
      const optional = pkg.optionalDependencies ?? {};
      for (const dep of Object.keys(pkg.dependencies ?? {})) {
        if (!(dep in optional)) place(src, dest, dep, true);
      }
      for (const dep of Object.keys(optional)) {
        if (!dep.startsWith(`${OASIS_BROWSER}-`)) place(src, dest, dep, false);
      }
      if (name === OASIS_BROWSER) {
        const native = nativePackageFor(pkg);
        if (native) place(src, dest, native, true);
      }
    }
    return dest;
  };

  const harnessPkg = readPkg(srcHarness);
  const browserSrc = locate(srcHarness, OASIS_BROWSER);
  if (!browserSrc) {
    throw new Error(`${OASIS_BROWSER} not found under ${harnessRoot}. Run: (cd ${harnessRoot} && pnpm install)`);
  }
  const wanted = harnessPkg.dependencies?.[OASIS_BROWSER];
  const installed = readPkg(browserSrc).version;
  if (wanted && /^\d/.test(wanted) && wanted !== installed) {
    throw new Error(
      `envoy-harness needs ${OASIS_BROWSER}@${wanted} but ${installed} is installed. Run pnpm install in the envoy-harness checkout.`,
    );
  }
  rmSync(path.join(topModules, "@oasiswww"), { recursive: true, force: true });
  for (const dep of harnessDeps(harnessPkg)) place(srcHarness, destHarness, dep, true);
  for (const name of harnessCompanions(bundle)) {
    const src = path.join(harnessRoot, "packages", name);
    const dest = path.join(topModules, "@envoymesh", name);
    if (!existsSync(path.join(src, "package.json"))) continue;
    for (const dep of harnessDeps(readPkg(src))) place(src, dest, dep, true);
  }
  console.log(`  OK ${OASIS_BROWSER}@${installed} staged with its dependencies (${copied} package(s) copied)`);
}

function checkClosure(bundle) {
  const harness = stagedHarness(bundle);
  const seen = new Set();
  const visit = (parent, name, required) => {
    const dir = locate(parent, name, bundle);
    if (!dir) {
      if (required) throw new Error(`${name} is missing from the staged node runtime (needed by ${path.relative(bundle, parent)})`);
      return;
    }
    if (seen.has(dir)) return;
    seen.add(dir);
    const pkg = readPkg(dir);
    const optional = pkg.optionalDependencies ?? {};
    for (const dep of Object.keys(pkg.dependencies ?? {})) {
      if (!(dep in optional)) visit(dir, dep, true);
    }
    if (name === OASIS_BROWSER) {
      const native = nativePackageFor(pkg);
      if (native) visit(dir, native, true);
    }
  };
  for (const dep of harnessDeps(readPkg(harness))) visit(harness, dep, true);
  for (const name of harnessCompanions(bundle)) {
    const dir = path.join(bundle, "node_modules", "@envoymesh", name);
    for (const dep of harnessDeps(readPkg(dir))) visit(dir, dep, true);
  }
}

/** Fail when the bundled Node has no matching Oasis native prebuild. */
function checkOasisAbi(bundle, browser) {
  const native = nativePackageFor(readPkg(browser));
  if (!native) return;
  const dir = locate(browser, native, bundle);
  const target = `${process.platform}-${process.arch}`;
  for (const layout of ["dist/page-runtime/native/prebuilds", "prebuilds"]) {
    const prebuilds = path.join(dir, layout, target);
    if (!existsSync(prebuilds)) continue;
    const abi = process.versions.modules;
    if (!existsSync(path.join(prebuilds, `node-abi-${abi}`, "oasis_promise_observation.node"))) {
      throw new Error(
        `${native} has no prebuild for Node ${process.versions.node} (ABI ${abi}). Available: ${readdirSync(prebuilds).join(", ")}`,
      );
    }
    return;
  }
}

async function verify(bundle) {
  const [major, minor] = process.versions.node.split(".").map(Number);
  if (major < 22 || (major === 22 && minor < 19)) {
    throw new Error(`Node ${process.versions.node} is too old; envoy-harness and Oasis need Node >= 22.19.0`);
  }
  checkClosure(bundle);
  const runtime = path.join(stagedHarness(bundle), OASIS_RUNTIME_DIR);
  for (const file of [...OASIS_RUNTIME_MODULES, ...OASIS_RUNTIME_CHILDREN]) {
    if (!existsSync(path.join(runtime, file))) {
      throw new Error(`Oasis runtime file ${file} is missing from ${runtime}. Rebuild envoy-harness.`);
    }
  }
  const browser = locate(stagedHarness(bundle), OASIS_BROWSER, bundle);
  checkOasisAbi(bundle, browser);
  const entry = readPkg(browser).exports?.["."];
  const entryFile = typeof entry === "string" ? entry : (entry?.import ?? entry?.default);
  await import(pathToFileURL(path.join(browser, entryFile)).href);
  for (const file of OASIS_RUNTIME_MODULES) {
    await import(pathToFileURL(path.join(runtime, file)).href);
  }
  console.log("  OK Oasis runtime and dependencies present");
}

const [mode, ...args] = process.argv.slice(2);
try {
  if (mode === "stage" && args.length === 2) {
    const bundle = path.resolve(args[1]);
    stage(path.resolve(args[0]), bundle);
    await verify(bundle);
  } else if (mode === "verify" && args.length === 1) {
    await verify(path.resolve(args[0]));
  } else {
    throw new Error("usage: oasis-runtime.mjs stage <harness-root> <node-bundle-dir> | verify <node-bundle-dir>");
  }
  process.exit(0);
} catch (error) {
  console.error(`error: Oasis runtime: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}

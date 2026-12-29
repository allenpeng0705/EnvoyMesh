#!/usr/bin/env node
/**
 * Route the npm desktop build commands to the full desktop builders, which
 * stage and verify every bundled resource before running Tauri.
 *
 * Usage: node scripts/run-desktop-build.mjs [auto|macos|windows|linux] [--full]
 */
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const scriptsDir = dirname(fileURLToPath(import.meta.url));
const root = join(scriptsDir, "..");
const args = process.argv.slice(2);
const full = args.includes("--full");
const requested = args.find((arg) => arg !== "--full") ?? "auto";
const host = { darwin: "macos", win32: "windows", linux: "linux" }[process.platform];
const target = requested === "auto" ? host : requested;

if (!host || target !== host) {
  console.error(
    `error: cannot build ${target ?? process.platform} on ${process.platform}. Run this command on a ${target ?? "supported"} machine.`,
  );
  process.exit(1);
}

const env = { ...process.env };
let command;
let commandArgs;
if (target === "windows") {
  command = "powershell.exe";
  commandArgs = ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", join(scriptsDir, "build-desktop.ps1")];
  if (full) commandArgs.push("-Full");
} else {
  command = "bash";
  commandArgs = [join(scriptsDir, "build-desktop.sh"), target];
  if (full) env.STAGE_KUBO_BUNDLE = "1";
}

const result = spawnSync(command, commandArgs, { cwd: root, env, stdio: "inherit" });
if (result.error) {
  console.error(`error: could not start ${command}: ${result.error.message}`);
  process.exit(1);
}
process.exit(result.status ?? 1);

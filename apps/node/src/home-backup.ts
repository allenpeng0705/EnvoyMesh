/**
 * Pack / restore the EnvoyMesh home directory (identity, vault, chats, config).
 *
 * Format: gzip tar of the home tree (excluding backups/, runtime/, lock, and
 * restore staging). System `tar` is used so we do not pull a JS archive dep.
 */

import { spawn } from "node:child_process";
import { constants as fsConstants } from "node:fs";
import {
  access,
  mkdir,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import {
  HOME_BACKUP_MAX_AGE_MS,
  HOME_BACKUP_SCHEMA,
  type CreateHomeBackupResult,
  type HomeBackupFileInfo,
  type HomeBackupKind,
  type HomeBackupManifest,
  type HomeBackupStatus,
  type RestoreHomeBackupResult,
} from "@envoymesh/api";
import { NODE_LOCK_FILE } from "@envoymesh/node-core";

export const HOME_BACKUPS_DIRNAME = "backups";
export const HOME_BACKUP_MANIFEST_NAME = "envoy-backup-manifest.json";
export const HOME_RESTORE_PENDING_NAME = ".restore-pending.json";
export const HOME_RESTORE_INCOMING_DIRNAME = ".restore-incoming";
export const HOME_BACKUP_AUTO_PREFIX = "EnvoyMesh-auto-";
export const HOME_BACKUP_MANUAL_PREFIX = "EnvoyMesh-manual-";
export const HOME_PRE_RESTORE_PREFIX = "pre-restore-";

const TAR_EXCLUDES = [
  HOME_BACKUPS_DIRNAME,
  "runtime",
  HOME_RESTORE_INCOMING_DIRNAME,
  HOME_RESTORE_PENDING_NAME,
  NODE_LOCK_FILE,
  "lock",
  ".DS_Store",
] as const;

/** Keep this many previous home snapshots under backups/pre-restore-*. */
const PRE_RESTORE_KEEP = 1;

type RestorePending = {
  schema: 1;
  createdAt: string;
  sourceArchive: string;
  incomingDir: string;
};

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** Local wall-clock stamp used in backup filenames. */
export function formatHomeBackupTimestamp(d: Date = new Date()): string {
  return (
    `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}` +
    `-${pad2(d.getHours())}${pad2(d.getMinutes())}${pad2(d.getSeconds())}`
  );
}

export function backupsDirIn(homeDir: string): string {
  return path.join(path.resolve(homeDir), HOME_BACKUPS_DIRNAME);
}

function restorePendingPath(homeDir: string): string {
  return path.join(path.resolve(homeDir), HOME_RESTORE_PENDING_NAME);
}

function restoreIncomingDir(homeDir: string): string {
  return path.join(path.resolve(homeDir), HOME_RESTORE_INCOMING_DIRNAME);
}

function kindFromFileName(fileName: string): HomeBackupKind | null {
  if (fileName.startsWith(HOME_BACKUP_AUTO_PREFIX)) return "auto";
  if (fileName.startsWith(HOME_BACKUP_MANUAL_PREFIX)) return "manual";
  return null;
}

function createdAtFromFileName(fileName: string, fallbackMs: number): string {
  const m = fileName.match(/(\d{8})-(\d{6})/);
  if (!m) return new Date(fallbackMs).toISOString();
  const y = Number(m[1].slice(0, 4));
  const mo = Number(m[1].slice(4, 6));
  const d = Number(m[1].slice(6, 8));
  const hh = Number(m[2].slice(0, 2));
  const mm = Number(m[2].slice(2, 4));
  const ss = Number(m[2].slice(4, 6));
  const local = new Date(y, mo - 1, d, hh, mm, ss);
  if (Number.isNaN(local.getTime())) return new Date(fallbackMs).toISOString();
  return local.toISOString();
}

async function pathExists(p: string): Promise<boolean> {
  try {
    await access(p, fsConstants.F_OK);
    return true;
  } catch {
    return false;
  }
}

/** True when `candidate` is `root` or a path strictly inside it. */
export function isPathInsideRoot(root: string, candidate: string): boolean {
  const resolvedRoot = path.resolve(root);
  const resolved = path.resolve(candidate);
  if (resolved === resolvedRoot) return true;
  const prefix = resolvedRoot.endsWith(path.sep) ? resolvedRoot : resolvedRoot + path.sep;
  return resolved.startsWith(prefix);
}

function runTar(args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn("tar", args, { stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    child.stderr?.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
    });
    child.on("error", (err) => {
      reject(new Error(`tar failed to start: ${err.message}`));
    });
    child.on("close", (code) => {
      if (code === 0) {
        resolve();
        return;
      }
      const detail = stderr.trim() || `exit ${code ?? "?"}`;
      reject(new Error(`tar failed: ${detail}`));
    });
  });
}

/**
 * Reject archives that would write outside `destDir` (tar slip).
 * Uses `tar -t` listing before extract when possible; always walks the tree after.
 */
async function assertExtractTreeSafe(destDir: string): Promise<void> {
  const root = path.resolve(destDir);
  async function walk(dir: string): Promise<void> {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (!isPathInsideRoot(root, full)) {
        throw new Error("Backup archive tried to write outside the restore folder.");
      }
      // Reject symlinks that escape (or any symlink into restore — keep simple).
      if (entry.isSymbolicLink()) {
        throw new Error("Backup archive contains symlinks, which are not allowed.");
      }
      if (entry.isDirectory()) {
        await walk(full);
      }
    }
  }
  await walk(root);
}

export async function listHomeBackupFiles(homeDir: string): Promise<HomeBackupFileInfo[]> {
  const dir = backupsDirIn(homeDir);
  let names: string[];
  try {
    names = await readdir(dir);
  } catch {
    return [];
  }
  const out: HomeBackupFileInfo[] = [];
  for (const fileName of names) {
    if (!fileName.endsWith(".tar.gz") && !fileName.endsWith(".envoybackup")) continue;
    const kind = kindFromFileName(fileName);
    if (!kind) continue;
    const absolutePath = path.join(dir, fileName);
    try {
      const st = await stat(absolutePath);
      if (!st.isFile() || st.size <= 0) continue;
      out.push({
        fileName,
        absolutePath,
        kind,
        sizeBytes: st.size,
        createdAt: createdAtFromFileName(fileName, st.mtimeMs),
      });
    } catch {
      // skip unreadable
    }
  }
  out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return out;
}

export function pickLatestAuto(files: HomeBackupFileInfo[]): HomeBackupFileInfo | null {
  return files.find((f) => f.kind === "auto") ?? null;
}

export function homeBackupNeedsCatchUp(
  latestAuto: HomeBackupFileInfo | null,
  nowMs: number = Date.now(),
): boolean {
  if (!latestAuto) return true;
  const age = nowMs - Date.parse(latestAuto.createdAt);
  if (!Number.isFinite(age)) return true;
  return age > HOME_BACKUP_MAX_AGE_MS;
}

export async function readHomeBackupStatus(input: {
  homeDir: string;
  backupInProgress: boolean;
}): Promise<HomeBackupStatus> {
  const files = await listHomeBackupFiles(input.homeDir);
  const latestAuto = pickLatestAuto(files);
  const pendingRestore = await pathExists(restorePendingPath(input.homeDir));
  return {
    backupsDir: backupsDirIn(input.homeDir),
    latestAuto,
    needsCatchUp: homeBackupNeedsCatchUp(latestAuto),
    backupInProgress: input.backupInProgress,
    pendingRestore,
  };
}

async function writeManifest(homeDir: string, kind: HomeBackupKind, appVersion?: string): Promise<string> {
  const manifest: HomeBackupManifest = {
    schema: HOME_BACKUP_SCHEMA,
    createdAt: new Date().toISOString(),
    kind,
    platform: process.platform,
  };
  if (appVersion) manifest.appVersion = appVersion;
  const dest = path.join(path.resolve(homeDir), HOME_BACKUP_MANIFEST_NAME);
  await writeFile(dest, `${JSON.stringify(manifest, null, 2)}\n`, { mode: 0o600 });
  return dest;
}

async function pruneOlderAutos(homeDir: string, keepFileName: string): Promise<string[]> {
  const files = await listHomeBackupFiles(homeDir);
  const pruned: string[] = [];
  for (const f of files) {
    if (f.kind !== "auto") continue;
    if (f.fileName === keepFileName) continue;
    try {
      await rm(f.absolutePath, { force: true });
      pruned.push(f.fileName);
    } catch {
      // best-effort
    }
  }
  return pruned;
}

async function pruneOldPreRestoreDirs(backupsDir: string, keepName: string): Promise<void> {
  let names: string[];
  try {
    names = await readdir(backupsDir);
  } catch {
    return;
  }
  const pre = names
    .filter((n) => n.startsWith(HOME_PRE_RESTORE_PREFIX))
    .filter((n) => n !== keepName)
    .sort()
    .reverse();
  for (const name of pre.slice(PRE_RESTORE_KEEP)) {
    await rm(path.join(backupsDir, name), { recursive: true, force: true }).catch(() => {});
  }
}

export async function createHomeBackupArchive(input: {
  homeDir: string;
  kind: HomeBackupKind;
  appVersion?: string;
}): Promise<CreateHomeBackupResult> {
  const homeDir = path.resolve(input.homeDir);
  if (!(await pathExists(homeDir))) {
    return { ok: false, reason: "Home directory is missing." };
  }

  const dir = backupsDirIn(homeDir);
  await mkdir(dir, { recursive: true, mode: 0o700 });

  const stamp = formatHomeBackupTimestamp();
  const prefix = input.kind === "auto" ? HOME_BACKUP_AUTO_PREFIX : HOME_BACKUP_MANUAL_PREFIX;
  const fileName = `${prefix}${stamp}.tar.gz`;
  const finalPath = path.join(dir, fileName);
  const tmpPath = `${finalPath}.tmp-${process.pid}`;

  let manifestPath: string | undefined;
  try {
    // Manifest is written into the home tree so the archive includes it, then removed
    // from the live home after the archive is finalized.
    manifestPath = await writeManifest(homeDir, input.kind, input.appVersion);

    const excludeArgs = TAR_EXCLUDES.flatMap((name) => ["--exclude", name]);
    await runTar([
      "-czf",
      tmpPath,
      ...excludeArgs,
      "-C",
      homeDir,
      ".",
    ]);

    const st = await stat(tmpPath);
    if (!st.isFile() || st.size < 64) {
      await rm(tmpPath, { force: true });
      return { ok: false, reason: "Backup archive was empty or too small." };
    }

    await rename(tmpPath, finalPath);
    try {
      const { chmod } = await import("node:fs/promises");
      await chmod(finalPath, 0o600);
    } catch {
      // Windows may ignore chmod.
    }

    const prunedAutoFiles =
      input.kind === "auto" ? await pruneOlderAutos(homeDir, fileName) : [];

    return {
      ok: true,
      kind: input.kind,
      fileName,
      absolutePath: finalPath,
      sizeBytes: st.size,
      createdAt: new Date().toISOString(),
      prunedAutoFiles,
    };
  } catch (err) {
    await rm(tmpPath, { force: true }).catch(() => {});
    return {
      ok: false,
      reason: err instanceof Error ? err.message : String(err),
    };
  } finally {
    if (manifestPath) {
      await rm(manifestPath, { force: true }).catch(() => {});
    }
  }
}

async function archiveLooksValid(archivePath: string): Promise<{ ok: true } | { ok: false; reason: string }> {
  const resolved = path.resolve(archivePath);
  if (!(await pathExists(resolved))) {
    return { ok: false, reason: "Backup file not found." };
  }
  const st = await stat(resolved);
  if (!st.isFile() || st.size < 64) {
    return { ok: false, reason: "Backup file is empty or unreadable." };
  }
  const lower = resolved.toLowerCase();
  if (!lower.endsWith(".tar.gz") && !lower.endsWith(".tgz") && !lower.endsWith(".envoybackup")) {
    return { ok: false, reason: "Choose an EnvoyMesh backup file (.tar.gz)." };
  }
  return { ok: true };
}

/**
 * Stage a restore for the next cold start. Does not replace the live home while
 * the node is running.
 */
export async function stageHomeBackupRestore(input: {
  homeDir: string;
  archivePath: string;
}): Promise<RestoreHomeBackupResult> {
  const homeDir = path.resolve(input.homeDir);
  const check = await archiveLooksValid(input.archivePath);
  if (!check.ok) return check;

  const archivePath = path.resolve(input.archivePath);
  const incoming = restoreIncomingDir(homeDir);
  await rm(incoming, { recursive: true, force: true }).catch(() => {});
  await mkdir(incoming, { recursive: true, mode: 0o700 });

  try {
    await runTar(["-xzf", archivePath, "-C", incoming]);
    await assertExtractTreeSafe(incoming);
  } catch (err) {
    await rm(incoming, { recursive: true, force: true }).catch(() => {});
    return {
      ok: false,
      reason: err instanceof Error ? err.message : String(err),
    };
  }

  const hasManifest = await pathExists(path.join(incoming, HOME_BACKUP_MANIFEST_NAME));
  const hasProfileDir = await pathExists(path.join(incoming, "profile"));
  const hasProfileJson = await pathExists(path.join(incoming, "profile.json"));
  if (!hasManifest && !hasProfileDir && !hasProfileJson) {
    await rm(incoming, { recursive: true, force: true }).catch(() => {});
    return {
      ok: false,
      reason: "That file does not look like an EnvoyMesh home backup.",
    };
  }

  const pending: RestorePending = {
    schema: 1,
    createdAt: new Date().toISOString(),
    sourceArchive: archivePath,
    incomingDir: incoming,
  };
  await writeFile(restorePendingPath(homeDir), `${JSON.stringify(pending, null, 2)}\n`, {
    mode: 0o600,
  });

  return {
    ok: true,
    requiresRestart: true,
    archivePath,
    message:
      "Backup is ready to restore. Restart EnvoyMesh to finish — your current home will be replaced.",
  };
}

/**
 * Apply a staged restore. Call after the node lock is held and before profile /
 * productDir resolution.
 */
export async function applyPendingHomeRestoreIfAny(homeDir: string): Promise<{
  applied: boolean;
  detail?: string;
}> {
  const resolvedHome = path.resolve(homeDir);
  const pendingFile = restorePendingPath(resolvedHome);
  if (!(await pathExists(pendingFile))) {
    return { applied: false };
  }

  let pending: RestorePending;
  try {
    pending = JSON.parse(await readFile(pendingFile, "utf8")) as RestorePending;
  } catch {
    await rm(pendingFile, { force: true }).catch(() => {});
    return { applied: false, detail: "Ignored corrupt restore pending marker." };
  }

  const incoming = path.resolve(pending.incomingDir || restoreIncomingDir(resolvedHome));
  if (!isPathInsideRoot(resolvedHome, incoming)) {
    await rm(pendingFile, { force: true }).catch(() => {});
    return { applied: false, detail: "Ignored restore staging path outside the home." };
  }
  if (!(await pathExists(incoming))) {
    await rm(pendingFile, { force: true }).catch(() => {});
    return { applied: false, detail: "Restore staging folder was missing." };
  }

  try {
    await assertExtractTreeSafe(incoming);
  } catch (err) {
    await rm(incoming, { recursive: true, force: true }).catch(() => {});
    await rm(pendingFile, { force: true }).catch(() => {});
    return {
      applied: false,
      detail: err instanceof Error ? err.message : String(err),
    };
  }

  const stamp = formatHomeBackupTimestamp();
  const backupsDir = backupsDirIn(resolvedHome);
  await mkdir(backupsDir, { recursive: true, mode: 0o700 });
  const safetyName = `${HOME_PRE_RESTORE_PREFIX}${stamp}`;
  const safetyDir = path.join(backupsDir, safetyName);
  await mkdir(safetyDir, { recursive: true, mode: 0o700 });

  const skipNames = new Set<string>([
    HOME_BACKUPS_DIRNAME,
    HOME_RESTORE_INCOMING_DIRNAME,
    HOME_RESTORE_PENDING_NAME,
    NODE_LOCK_FILE,
    "lock",
  ]);

  const incomingNames = await readdir(incoming);
  for (const name of incomingNames) {
    if (skipNames.has(name)) continue;
    if (name.startsWith(HOME_PRE_RESTORE_PREFIX)) continue;
    const from = path.join(incoming, name);
    const to = path.join(resolvedHome, name);
    if (!isPathInsideRoot(resolvedHome, to) || !isPathInsideRoot(incoming, from)) {
      throw new Error(`Refusing to restore unsafe path: ${name}`);
    }
    if (await pathExists(to)) {
      await rename(to, path.join(safetyDir, name));
    }
    await rename(from, to);
  }

  await rm(incoming, { recursive: true, force: true }).catch(() => {});
  await rm(pendingFile, { force: true }).catch(() => {});
  await pruneOldPreRestoreDirs(backupsDir, safetyName);

  return {
    applied: true,
    detail: `Restored home from backup; previous files kept under ${safetyDir}`,
  };
}

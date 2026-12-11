import { mkdtemp, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  applyPendingHomeRestoreIfAny,
  createHomeBackupArchive,
  formatHomeBackupTimestamp,
  homeBackupNeedsCatchUp,
  isPathInsideRoot,
  listHomeBackupFiles,
  pickLatestAuto,
  readHomeBackupStatus,
  stageHomeBackupRestore,
} from "../src/home-backup.js";
import { symlink } from "node:fs/promises";

describe("home-backup", () => {
  const dirs: string[] = [];

  afterEach(async () => {
    for (const dir of dirs.splice(0)) {
      await rm(dir, { recursive: true, force: true });
    }
  });

  async function makeHome(): Promise<string> {
    const root = await mkdtemp(path.join(tmpdir(), "envoy-home-backup-"));
    dirs.push(root);
    await mkdir(path.join(root, "profile"), { recursive: true });
    await writeFile(path.join(root, "profile", "profile.json"), JSON.stringify({ ok: true }), {
      mode: 0o600,
    });
    await writeFile(path.join(root, "envoymesh.json"), JSON.stringify({ schema: 1 }), {
      mode: 0o600,
    });
    await mkdir(path.join(root, "runtime", "models"), { recursive: true });
    await writeFile(path.join(root, "runtime", "models", "big.bin"), "skip-me");
    return root;
  }

  it("formatHomeBackupTimestamp is sortable YYYYMMDD-HHMMSS", () => {
    const stamp = formatHomeBackupTimestamp(new Date(2026, 2, 10, 15, 41, 9));
    expect(stamp).toBe("20260310-154109");
  });

  it("isPathInsideRoot rejects siblings and escapes", () => {
    expect(isPathInsideRoot("/home/envoy", "/home/envoy")).toBe(true);
    expect(isPathInsideRoot("/home/envoy", "/home/envoy/profile")).toBe(true);
    expect(isPathInsideRoot("/home/envoy", "/home/envoy-other")).toBe(false);
    expect(isPathInsideRoot("/home/envoy", "/tmp/x")).toBe(false);
  });

  it("homeBackupNeedsCatchUp when missing or older than 24h", () => {
    expect(homeBackupNeedsCatchUp(null)).toBe(true);
    const fresh = {
      fileName: "EnvoyMesh-auto-x.tar.gz",
      absolutePath: "/tmp/x",
      kind: "auto" as const,
      sizeBytes: 10,
      createdAt: new Date().toISOString(),
    };
    expect(homeBackupNeedsCatchUp(fresh)).toBe(false);
    const old = {
      ...fresh,
      createdAt: new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString(),
    };
    expect(homeBackupNeedsCatchUp(old)).toBe(true);
  });

  it("creates a manual backup and excludes runtime/", async () => {
    const home = await makeHome();
    const result = await createHomeBackupArchive({ homeDir: home, kind: "manual" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.fileName.startsWith("EnvoyMesh-manual-")).toBe(true);
    expect(result.sizeBytes).toBeGreaterThan(64);

    const status = await readHomeBackupStatus({ homeDir: home, backupInProgress: false });
    expect(status.latestAuto).toBeNull();
    expect(status.backupsDir).toBe(path.join(home, "backups"));

    const { spawnSync } = await import("node:child_process");
    const extracted = spawnSync("tar", ["-tzf", result.absolutePath], { encoding: "utf8" });
    expect(extracted.status).toBe(0);
    expect(extracted.stdout).toContain("envoy-backup-manifest.json");
    expect(extracted.stdout).toContain("profile/profile.json");
    expect(extracted.stdout).not.toMatch(/(^|\/)runtime\//);
  });

  it("keeps only one auto backup after a second auto run", async () => {
    const home = await makeHome();
    const first = await createHomeBackupArchive({ homeDir: home, kind: "auto" });
    expect(first.ok).toBe(true);
    if (!first.ok) return;

    // Force a distinct filename by renaming the first, then creating again.
    const renamed = path.join(
      path.dirname(first.absolutePath),
      "EnvoyMesh-auto-20200101-000000.tar.gz",
    );
    await rename(first.absolutePath, renamed);

    const second = await createHomeBackupArchive({ homeDir: home, kind: "auto" });
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.prunedAutoFiles).toContain("EnvoyMesh-auto-20200101-000000.tar.gz");

    const autos = (await listHomeBackupFiles(home)).filter((f) => f.kind === "auto");
    expect(autos).toHaveLength(1);
    expect(pickLatestAuto(autos)?.fileName).toBe(second.fileName);
  });

  it("stages restore and applies on next applyPending call", async () => {
    const home = await makeHome();
    const backup = await createHomeBackupArchive({ homeDir: home, kind: "manual" });
    expect(backup.ok).toBe(true);
    if (!backup.ok) return;

    await writeFile(path.join(home, "profile", "profile.json"), JSON.stringify({ ok: false }));

    const staged = await stageHomeBackupRestore({
      homeDir: home,
      archivePath: backup.absolutePath,
    });
    expect(staged.ok).toBe(true);
    if (!staged.ok) return;
    expect(staged.requiresRestart).toBe(true);

    const applied = await applyPendingHomeRestoreIfAny(home);
    expect(applied.applied).toBe(true);

    const raw = await readFile(path.join(home, "profile", "profile.json"), "utf8");
    expect(JSON.parse(raw)).toEqual({ ok: true });
  });

  it("rejects restore archives that contain symlinks", async () => {
    const home = await makeHome();
    const evil = await mkdtemp(path.join(tmpdir(), "envoy-evil-"));
    dirs.push(evil);
    await writeFile(path.join(evil, "envoy-backup-manifest.json"), "{\"schema\":1}\n");
    await symlink("/etc/passwd", path.join(evil, "profile.json"));
    const archive = path.join(home, "backups-staging", "evil.tar.gz");
    await mkdir(path.dirname(archive), { recursive: true });
    const { spawnSync } = await import("node:child_process");
    const packed = spawnSync("tar", ["-czf", archive, "-C", evil, "."], { encoding: "utf8" });
    expect(packed.status).toBe(0);

    const staged = await stageHomeBackupRestore({ homeDir: home, archivePath: archive });
    expect(staged.ok).toBe(false);
    if (staged.ok) return;
    expect(staged.reason.toLowerCase()).toMatch(/symlink/);
  });
});

/**
 * Home profile backup / restore (Settings → Account → Data Management).
 *
 * Archives live under `<home>/backups/`. Automatic backups keep a single
 * dated file; manual backups keep every file the user creates.
 */

export const HOME_BACKUP_SCHEMA = 1 as const;

/** Age after which a restart should create an automatic backup. */
export const HOME_BACKUP_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export type HomeBackupKind = "auto" | "manual";

export interface HomeBackupManifest {
  schema: typeof HOME_BACKUP_SCHEMA;
  createdAt: string;
  kind: HomeBackupKind;
  /** EnvoyMesh app version that wrote the archive, when known. */
  appVersion?: string;
  platform?: string;
}

export interface HomeBackupFileInfo {
  fileName: string;
  absolutePath: string;
  kind: HomeBackupKind;
  sizeBytes: number;
  /** From filename datetime when parseable; else mtime. */
  createdAt: string;
}

export interface HomeBackupStatus {
  backupsDir: string;
  latestAuto: HomeBackupFileInfo | null;
  /** True when no auto backup exists or it is older than {@link HOME_BACKUP_MAX_AGE_MS}. */
  needsCatchUp: boolean;
  backupInProgress: boolean;
  pendingRestore: boolean;
}

export interface CreateHomeBackupParams {
  kind?: HomeBackupKind;
}

export type CreateHomeBackupResult =
  | {
      ok: true;
      kind: HomeBackupKind;
      fileName: string;
      absolutePath: string;
      sizeBytes: number;
      createdAt: string;
      prunedAutoFiles: string[];
    }
  | { ok: false; reason: string };

export interface RestoreHomeBackupParams {
  /** Absolute path to a `.tar.gz` / `.envoybackup` archive on the home machine. */
  archivePath: string;
}

export type RestoreHomeBackupResult =
  | {
      ok: true;
      requiresRestart: true;
      message: string;
      archivePath: string;
    }
  | { ok: false; reason: string };

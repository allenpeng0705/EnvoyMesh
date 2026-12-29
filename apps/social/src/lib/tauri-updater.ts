import type { DownloadEvent } from "@tauri-apps/plugin-updater";
import { isTauriShell, restartTauriNodeProcess } from "./tauri-shell.js";
import { holdShellForUpdate } from "./ws-reconnect-policy.js";

const CHECK_TIMEOUT_MS = 30_000;

/** Minimal surface used by Settings — value imports of Tauri plugins stay dynamic (mobile-safe). */
export type DesktopUpdateHandle = {
  version: string;
  body?: string;
  download: (onEvent?: (event: DownloadEvent) => void) => Promise<void>;
  install: () => Promise<void>;
};

export type UpdateCheckResult =
  | { status: "unavailable" }
  | { status: "up-to-date" }
  | { status: "no-package" }
  | { status: "available"; update: DesktopUpdateHandle }
  | { status: "error"; reason: string };

export type UpdateInstallProgress =
  | { phase: "stopping-node" }
  | { phase: "downloading"; downloaded: number; total: number | null }
  | { phase: "installing" }
  | { phase: "relaunching" };

let installing = false;
let openUpdate: { close: () => Promise<void> } | null = null;

async function stopNodeForUpdate(): Promise<void> {
  if (typeof window === "undefined") return;
  const w = window as Window & {
    __TAURI__?: { core?: { invoke?: (cmd: string) => Promise<unknown> } };
    __TAURI_INTERNALS__?: { invoke?: (cmd: string) => Promise<unknown> };
  };
  const invoke = w.__TAURI__?.core?.invoke ?? w.__TAURI_INTERNALS__?.invoke;
  if (!invoke) return;
  await invoke("stop_node_process");
}

/** Check GitHub `latest.json` (or configured endpoints) for a newer desktop build. */
export async function checkDesktopUpdate(): Promise<UpdateCheckResult> {
  if (!isTauriShell()) {
    return { status: "unavailable" };
  }
  if (installing) {
    return { status: "error", reason: "an update is already being installed" };
  }
  try {
    const { check } = await import("@tauri-apps/plugin-updater");
    // Free an earlier check and any download it left behind.
    await openUpdate?.close().catch(() => undefined);
    openUpdate = null;
    const update = await check({ timeout: CHECK_TIMEOUT_MS });
    if (!update) {
      return { status: "up-to-date" };
    }
    openUpdate = update;
    let downloaded = false;
    return {
      status: "available",
      update: {
        version: update.version,
        body: update.body,
        download: async (onEvent) => {
          // A retry after a failed install reuses what was already downloaded.
          if (downloaded) return;
          await update.download(onEvent);
          downloaded = true;
        },
        install: async () => {
          await update.install();
          downloaded = false;
        },
      },
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    // The Mac App Store build has no update endpoint.
    if (reason.includes("does not have any endpoints")) return { status: "unavailable" };
    // Tauri looks for this platform's package even when the release is not newer.
    if (reason.includes("found in the response `platforms` object")) return { status: "no-package" };
    return { status: "error", reason };
  }
}

/**
 * Download and verify the update while the node keeps running. Stop the
 * home-node child only for the install, then relaunch. If the install or the
 * relaunch fails, start the node again.
 */
export async function installDesktopUpdate(
  update: DesktopUpdateHandle,
  onProgress?: (progress: UpdateInstallProgress) => void,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (!isTauriShell()) {
    return { ok: false, reason: "not-tauri" };
  }
  if (installing) {
    return { ok: false, reason: "an update is already being installed" };
  }
  installing = true;
  let nodeStopped = false;
  try {
    let downloaded = 0;
    let total: number | null = null;
    onProgress?.({ phase: "downloading", downloaded: 0, total: null });

    await update.download((event) => {
      switch (event.event) {
        case "Started":
          total = event.data.contentLength ?? null;
          downloaded = 0;
          onProgress?.({ phase: "downloading", downloaded, total });
          break;
        case "Progress":
          downloaded += event.data.chunkLength ?? 0;
          onProgress?.({ phase: "downloading", downloaded, total });
          break;
      }
    });

    onProgress?.({ phase: "stopping-node" });
    nodeStopped = true;
    holdShellForUpdate(true);
    await stopNodeForUpdate();

    onProgress?.({ phase: "installing" });
    await update.install();

    onProgress?.({ phase: "relaunching" });
    const { relaunch } = await import("@tauri-apps/plugin-process");
    await relaunch();
    return { ok: true };
  } catch (error) {
    if (nodeStopped) {
      holdShellForUpdate(false);
      await restartTauriNodeProcess();
    }
    installing = false;
    const reason = error instanceof Error ? error.message : String(error);
    return { ok: false, reason };
  }
}

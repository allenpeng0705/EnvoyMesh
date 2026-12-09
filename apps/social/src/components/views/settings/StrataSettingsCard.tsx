import { useCallback, useEffect, useRef, useState } from "react";
import type {
  EnvoyLocalStrataCatalogEntry,
  EnvoyLocalStrataStatus,
} from "@envoymesh/api";
import { useT } from "../../../context/I18nContext.js";
import { useToast } from "../../../hooks/useToast.js";
import { useNodeService } from "../../../hooks/useNodeService.js";
import { formatBytes, friendlyStrataError } from "../../../lib/display.js";

function phaseLabelKey(status: EnvoyLocalStrataStatus): string {
  switch (status.phase) {
    case "installing-cli":
      return "statusInstalling";
    case "downloading-model":
      return "statusDownloading";
    case "starting":
      return "statusStarting";
    case "ready":
      return "statusReady";
    case "sleeping":
      return "statusSleeping";
    case "error":
      return "statusError";
    default:
      return "statusIdle";
  }
}

/**
 * Settings → AI card for the Strata engine (Phase 71). Kick-off semantics:
 * every action returns the current status immediately; real progress arrives
 * through the 1s poll while `operationInProgress` is set. Errors surface via
 * `friendlyStrataError` (kind + params → localized copy), machine fields stay
 * in the verbose line underneath.
 */
export function StrataSettingsCard() {
  const t = useT();
  const { showToast } = useToast();
  const nodeService = useNodeService();
  const [status, setStatus] = useState<EnvoyLocalStrataStatus | null>(null);
  const [catalog, setCatalog] = useState<EnvoyLocalStrataCatalogEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [showTooBig, setShowTooBig] = useState(false);
  const inFlight = useRef(false);

  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const [st, cat] = await Promise.all([
        nodeService.getEnvoyLocalStrataStatus(),
        nodeService.listEnvoyLocalStrataCatalog(),
      ]);
      setStatus(st);
      setCatalog(cat.families);
    } catch {
      // Node not ready yet — keep whatever state we already have.
    } finally {
      inFlight.current = false;
    }
  }, [nodeService]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const inProgress = status?.operationInProgress === true;
  useEffect(() => {
    if (!inProgress) return;
    const id = setInterval(() => {
      void refresh();
    }, 1000);
    return () => clearInterval(id);
  }, [inProgress, refresh]);

  const run = useCallback(
    async (
      fn: () => Promise<EnvoyLocalStrataStatus>,
      okMsg?: string,
    ): Promise<void> => {
      setBusy(true);
      setActionError(null);
      try {
        const st = await fn();
        setStatus(st);
        if (okMsg) showToast(okMsg, "success");
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setActionError(msg);
        showToast(msg, "error");
      } finally {
        setBusy(false);
      }
    },
    [showToast],
  );

  const regionLabel = useCallback(
    (region: "cn" | "global" | undefined): string =>
      region === "cn"
        ? t("settings.ai.strata.downloadRegionCn")
        : t("settings.ai.strata.downloadRegionGlobal"),
    [t],
  );

  const disabled = busy || inProgress;
  const fitsCatalog = catalog.filter((f) => f.fit !== "does-not-fit");
  const tooBigCatalog = catalog.filter((f) => f.fit === "does-not-fit");

  const renderFamily = (family: EnvoyLocalStrataCatalogEntry) => {
    const isActive = status?.activeFamilyId === family.id;
    return (
      <div className="settings-dl" key={family.id} data-testid={`strata-family-${family.id}`}>
        <dt>
          {family.label}{" "}
          <span className="settings-hint">
            {t("settings.ai.strata.approxSize", { size: formatBytes(family.approxBytes) })}
          </span>{" "}
          <span className="settings-hint" data-testid={`strata-fit-${family.id}`}>
            {family.fit === "fits"
              ? t("settings.ai.strata.fitFits")
              : family.fit === "tight"
                ? t("settings.ai.strata.fitTight")
                : t("settings.ai.strata.fitNoFit")}
          </span>
          {isActive ? (
            <>
              {" "}
              <span className="settings-hint" data-testid="strata-active-badge">
                {t("settings.ai.strata.activeBadge")}
              </span>
            </>
          ) : null}
        </dt>
        <dd>
          <div className="settings-hint">{family.description}</div>
          <div className="settings-buttons">
            <button
              type="button"
              className="settings-save-btn"
              data-testid={`strata-download-${family.id}`}
              disabled={disabled || !status?.cliInstalled}
              onClick={() =>
                void run(() =>
                  nodeService.downloadEnvoyLocalStrataModel({ familyId: family.id }),
                )
              }
            >
              {t("settings.ai.strata.downloadModel")}
            </button>
            <button
              type="button"
              className="settings-cancel-btn"
              data-testid={`strata-uninstall-${family.id}`}
              disabled={disabled || !status?.cliInstalled}
              onClick={() => {
                if (
                  !window.confirm(
                    t("settings.ai.strata.uninstallConfirm", {
                      model: family.label,
                      size: formatBytes(family.approxBytes),
                    }),
                  )
                ) {
                  return;
                }
                void run(() =>
                  nodeService.uninstallEnvoyLocalStrataModel({ familyId: family.id }),
                );
              }}
            >
              {t("settings.ai.strata.uninstallModel")}
            </button>
          </div>
        </dd>
      </div>
    );
  };

  return (
    <section
      className="settings-section settings-section--compact"
      data-testid="strata-settings-card"
    >
      <h3 className="settings-subheading">
        {t("settings.ai.strata.heading")}{" "}
        {status ? (
          <span className="settings-hint" data-testid="strata-status-badge">
            {t(`settings.ai.strata.${phaseLabelKey(status)}`)}
          </span>
        ) : null}
        {status?.borrowed ? (
          <>
            {" "}
            <span className="settings-hint" data-testid="strata-borrowed-badge">
              {t("settings.ai.strata.borrowedBadge")}
            </span>
          </>
        ) : null}
      </h3>
      <p className="settings-hint">{t("settings.ai.strata.desc")}</p>

      {!status ? null : status.platformSupported === false ? (
        <p className="settings-hint" data-testid="strata-platform-unsupported">
          {t("settings.ai.strata.platformUnsupported")}
        </p>
      ) : (
        <>
          {status.lastError ? (
            <div data-testid="strata-last-error">
              <div className="settings-hint pi-error">
                {t("settings.ai.strata.lastError", {
                  error: friendlyStrataError(t, status.lastError),
                })}
              </div>
              {status.lastError.params ? (
                <div className="settings-hint" data-testid="strata-last-error-params">
                  {Object.entries(status.lastError.params)
                    .map(([k, v]) => `${k}: ${String(v)}`)
                    .join(" · ")}
                </div>
              ) : null}
            </div>
          ) : null}

          {status.download ? (
            <div data-testid="strata-download-progress">
              <div className="settings-hint">
                {status.download.bytesReceived !== undefined &&
                status.download.bytesTotal !== undefined
                  ? t("settings.ai.strata.progressBytes", {
                      received: formatBytes(status.download.bytesReceived),
                      total: formatBytes(status.download.bytesTotal),
                    })
                  : t("settings.ai.strata.progress", {
                      label: status.download.label ?? "…",
                    })}
              </div>
              <progress
                data-testid="strata-progress-bar"
                max={1}
                value={status.download.fraction ?? undefined}
              />
              {status.phase === "downloading-model" ? (
                <div className="settings-buttons">
                  <button
                    type="button"
                    className="settings-cancel-btn"
                    data-testid="strata-cancel-download"
                    onClick={() =>
                      void run(() => nodeService.cancelEnvoyLocalStrataDownload())
                    }
                  >
                    {t("settings.ai.strata.cancelDownload")}
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}

          {!status.cliInstalled ? (
            <div className="settings-buttons">
              <button
                type="button"
                className="settings-save-btn"
                data-testid="strata-install"
                disabled={disabled}
                onClick={() =>
                  void run(
                    () => nodeService.installEnvoyLocalStrata(),
                    t("settings.ai.strata.installOk"),
                  )
                }
              >
                {status.phase === "installing-cli"
                  ? t("settings.ai.strata.installing")
                  : t("settings.ai.strata.install")}
              </button>
            </div>
          ) : (
            <>
              <dl className="settings-dl">
                <dt>{t("settings.ai.strata.hardware")}</dt>
                <dd data-testid="strata-hardware">
                  {status.hardwareSummary ?? "—"}
                </dd>
                <dt>{t("settings.ai.model.usageStatus")}</dt>
                <dd data-testid="strata-provider-state">
                  {status.providerSelected
                    ? t("settings.ai.strata.providerInUse")
                    : t("settings.ai.strata.providerNotInUse")}
                </dd>
              </dl>

              {status.borrowed ? (
                <p className="settings-hint" data-testid="strata-borrowed-hint">
                  {t("settings.ai.strata.borrowedHint")}
                </p>
              ) : null}

              <div className="settings-buttons">
                {status.running ? (
                  <button
                    type="button"
                    className="settings-cancel-btn"
                    data-testid="strata-stop"
                    disabled={disabled || status.borrowed}
                    onClick={() => void run(() => nodeService.stopEnvoyLocalStrata())}
                  >
                    {t("settings.ai.strata.stop")}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="settings-save-btn"
                    data-testid="strata-start"
                    disabled={disabled || !status.activeFamilyId}
                    onClick={() => void run(() => nodeService.startEnvoyLocalStrata())}
                  >
                    {t("settings.ai.strata.start")}
                  </button>
                )}
                {status.running && !status.providerSelected ? (
                  <button
                    type="button"
                    className="settings-save-btn"
                    data-testid="strata-use-now"
                    disabled={disabled}
                    onClick={() =>
                      void run(
                        () => nodeService.registerEnvoyLocalStrataProvider(),
                        t("settings.ai.strata.useNowOk"),
                      )
                    }
                  >
                    {t("settings.ai.strata.useNow")}
                  </button>
                ) : null}
                <button
                  type="button"
                  className="settings-cancel-btn"
                  data-testid="strata-check-update"
                  disabled={disabled}
                  onClick={() =>
                    void run(async () => {
                      const info = await nodeService.checkEnvoyLocalStrataUpdate();
                      const st = await nodeService.getEnvoyLocalStrataStatus();
                      if (info.updateAvailable) {
                        showToast(
                          t("settings.ai.strata.updateAvailable", {
                            version: info.offeredVersion ?? "…",
                          }),
                          "info",
                        );
                      } else {
                        showToast(t("settings.ai.strata.updateCurrent"), "success");
                      }
                      return st;
                    })
                  }
                >
                  {t("settings.ai.strata.checkUpdate")}
                </button>
                {status.updateAvailable?.updateAvailable ? (
                  <button
                    type="button"
                    className="settings-save-btn"
                    data-testid="strata-apply-update"
                    disabled={disabled}
                    onClick={() => {
                      if (!window.confirm(t("settings.ai.strata.updateConfirm"))) {
                        return;
                      }
                      void run(
                        () => nodeService.updateEnvoyLocalStrata(),
                        t("settings.ai.strata.updateOk"),
                      );
                    }}
                  >
                    {t("settings.ai.strata.applyUpdate")}
                  </button>
                ) : null}
                <button
                  type="button"
                  className="settings-cancel-btn"
                  data-testid="strata-uninstall-cli"
                  disabled={disabled}
                  onClick={() => {
                    if (!window.confirm(t("settings.ai.strata.uninstallCliConfirm"))) {
                      return;
                    }
                    const deleteModels = window.confirm(
                      t("settings.ai.strata.uninstallCliDeleteModels"),
                    );
                    void run(
                      () =>
                        nodeService.uninstallEnvoyLocalStrata({ deleteModels }),
                      t("settings.ai.strata.uninstallCliOk"),
                    );
                  }}
                >
                  {t("settings.ai.strata.uninstallCli")}
                </button>
              </div>

              <h4 className="settings-subheading">
                {t("settings.ai.strata.modelsHeading")}
              </h4>
              {fitsCatalog.map(renderFamily)}
              {tooBigCatalog.length > 0 ? (
                <>
                  <label className="settings-label">
                    <input
                      type="checkbox"
                      data-testid="strata-show-too-big"
                      checked={showTooBig}
                      onChange={(e) => setShowTooBig(e.target.checked)}
                    />{" "}
                    {t("settings.ai.strata.tooBigShow")}
                  </label>
                  {showTooBig ? tooBigCatalog.map(renderFamily) : null}
                </>
              ) : null}
            </>
          )}

          <dl className="settings-dl">
            <dt>{t("settings.ai.strata.downloadRegion")}</dt>
            <dd>
              <label className="settings-label">
                <select
                  className="settings-input"
                  data-testid="strata-download-region"
                  disabled={disabled}
                  value={status.downloadRegionPreference ?? "auto"}
                  onChange={(e) => {
                    const region = e.target.value as "auto" | "cn" | "global";
                    void run(async () => {
                      const st = await nodeService.setEnvoyLocalStrataDownloadRegion({
                        region,
                      });
                      showToast(
                        t("settings.ai.strata.downloadRegionEffective", {
                          region: regionLabel(st.downloadRegion),
                        }),
                        "info",
                      );
                      return st;
                    });
                  }}
                >
                  <option value="auto">
                    {t("settings.ai.strata.downloadRegionAuto")}
                  </option>
                  <option value="cn">
                    {t("settings.ai.strata.downloadRegionCn")}
                  </option>
                  <option value="global">
                    {t("settings.ai.strata.downloadRegionGlobal")}
                  </option>
                </select>
              </label>
              <div className="settings-hint">
                {t("settings.ai.strata.downloadRegionEffective", {
                  region: regionLabel(status.downloadRegion),
                })}
              </div>
              <div className="settings-hint">
                {t("settings.ai.strata.downloadRegionHint")}
              </div>
            </dd>
          </dl>
        </>
      )}

      {actionError ? (
        <div className="settings-hint pi-error" data-testid="strata-action-error">
          {t("settings.ai.strata.actionError", { error: actionError })}
        </div>
      ) : null}
    </section>
  );
}

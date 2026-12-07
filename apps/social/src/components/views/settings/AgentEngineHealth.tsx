/**
 * Wave 3 — unified engine health row + Agent-ready checklist (Settings → AI).
 */
import { useCallback, useEffect, useState } from "react";
import type {
  BridgeStatus,
  EnvoyHarnessStatus,
  OpenClawStatus,
  PiStatus,
} from "@envoymesh/api";
import { useT } from "../../../context/I18nContext.js";
import { useNodeService } from "../../../hooks/useNodeService.js";
import { useNodeState } from "../../../context/NodeStateContext.js";

type EngineTone = "ok" | "warn" | "off";

function toneClass(tone: EngineTone): string {
  if (tone === "ok") return "agent-engine-health__ok";
  if (tone === "warn") return "agent-engine-health__warn";
  return "agent-engine-health__off";
}

export function AgentEngineHealth() {
  const t = useT();
  const nodeService = useNodeService();
  const { nodeStatus, bonds = [], nodeConfig } = useNodeState();
  const [openClaw, setOpenClaw] = useState<OpenClawStatus | null>(null);
  const [harness, setHarness] = useState<EnvoyHarnessStatus | null>(null);
  const [pi, setPi] = useState<PiStatus | null>(null);
  const [bridge, setBridge] = useState<BridgeStatus | null>(null);

  const refresh = useCallback(async () => {
    if (nodeStatus !== "running") {
      setOpenClaw(null);
      setHarness(null);
      setPi(null);
      setBridge(null);
      return;
    }
    const [oc, eh, piStatus, br] = await Promise.all([
      nodeService.getOpenClawStatus().catch(() => null),
      nodeService.getEnvoyHarnessStatus().catch(() => null),
      nodeService.getPiStatus().catch(() => null),
      nodeService.getBridgeStatus().catch(() => null),
    ]);
    setOpenClaw(oc);
    setHarness(eh);
    setPi(piStatus);
    setBridge(br);
  }, [nodeService, nodeStatus]);

  useEffect(() => {
    void refresh();
  }, [
    refresh,
    nodeConfig?.openclawEnabled,
    nodeConfig?.bridgeEnabled,
    nodeConfig?.piEnabled,
    nodeConfig?.piSettings,
  ]);

  const homeOk = nodeStatus === "running";
  const modelConfigured = Boolean(
    nodeConfig?.modelProviders &&
      nodeConfig.modelProviders.mode &&
      nodeConfig.modelProviders.mode !== "disabled",
  );
  const openClawOk = openClaw?.running === true;
  const harnessOk = harness?.state === "ready";
  const piOk = pi?.state === "ready";
  const extEnabled = nodeConfig?.bridgeEnabled !== false;
  const extConfigured = Boolean(bridge?.activeExtAgentId || bridge?.agentType === "external");
  const extOk = extEnabled && extConfigured;
  const hasBond = bonds.some((b) => b.level !== "blocked");
  const joined = nodeConfig?.capabilityProviderEnabled === true;

  const rows: Array<{ id: string; label: string; tone: EngineTone; detail: string }> = [
    {
      id: "openclaw",
      label: t("settings.ai.engineHealth.openclaw", "EnvoyAI (OpenClaw)"),
      tone: openClawOk ? "ok" : homeOk ? "warn" : "off",
      detail: openClawOk
        ? t("settings.ai.engineHealth.openclawOk", "Ready")
        : t("settings.ai.engineHealth.openclawNext", "Start EnvoyAI or check model settings"),
    },
    {
      id: "harness",
      label: t("settings.ai.engineHealth.harness", "Envoy harness (Coding)"),
      tone: harnessOk ? "ok" : "off",
      detail: harnessOk
        ? t("settings.ai.engineHealth.harnessOk", "Ready for Coding")
        : t("settings.ai.engineHealth.harnessNext", "Optional — enable under Coding tools"),
    },
    {
      id: "ext",
      label: t("settings.ai.engineHealth.ext", "Ext Agent"),
      tone: extOk ? "ok" : "off",
      detail: extOk
        ? t("settings.ai.engineHealth.extOk", "Bridge ready")
        : t("settings.ai.engineHealth.extNext", "Optional — install a sidecar CLI"),
    },
    {
      id: "pi",
      label: t("settings.ai.engineHealth.pi", "Pi"),
      tone: piOk ? "ok" : "off",
      detail: piOk
        ? t("settings.ai.engineHealth.piOk", "Ready")
        : t("settings.ai.engineHealth.piNext", "Optional — enable under Coding tools"),
    },
  ];

  const checklist: Array<{ id: string; ok: boolean; label: string }> = [
    {
      id: "home",
      ok: homeOk,
      label: t("settings.ai.agentReady.home", "Home node online"),
    },
    {
      id: "model",
      ok: modelConfigured,
      label: t("settings.ai.agentReady.model", "Model provider configured"),
    },
    {
      id: "openclaw",
      ok: Boolean(openClawOk),
      label: t("settings.ai.agentReady.openclaw", "EnvoyAI ready"),
    },
    {
      id: "bond",
      ok: hasBond,
      label: t("settings.ai.agentReady.bond", "At least one bond (for mesh tools / Team jobs)"),
    },
    {
      id: "join",
      ok: Boolean(joined),
      label: t(
        "settings.ai.agentReady.join",
        "Join Agent Network (Team jobs → Manage workers) when you want to be a worker",
      ),
    },
  ];

  return (
    <section className="settings-section" data-testid="agent-engine-health">
      <h4>{t("settings.ai.engineHealth.heading", "Agent engines")}</h4>
      <p className="section-desc">
        {t(
          "settings.ai.engineHealth.desc",
          "Green means ready. Yellow needs a next step. Grey is optional or off.",
        )}
      </p>
      <ul className="agent-engine-health__list">
        {rows.map((row) => (
          <li key={row.id} className={toneClass(row.tone)} data-testid={`engine-health-${row.id}`}>
            <strong>{row.label}</strong>
            <span>{row.detail}</span>
          </li>
        ))}
      </ul>

      <h4 className="settings-subsection-title">
        {t("settings.ai.agentReady.heading", "Agent ready checklist")}
      </h4>
      <ul className="agent-ready-checklist" data-testid="agent-ready-checklist">
        {checklist.map((item) => (
          <li
            key={item.id}
            className={item.ok ? "agent-ready-checklist__ok" : "agent-ready-checklist__todo"}
          >
            <span aria-hidden="true">{item.ok ? "✓" : "○"}</span>
            {item.label}
          </li>
        ))}
      </ul>
      <button type="button" className="btn-secondary btn-small" onClick={() => void refresh()}>
        {t("settings.ai.engineHealth.refresh", "Refresh status")}
      </button>
    </section>
  );
}

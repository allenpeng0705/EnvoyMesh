import { z } from "zod";
import type { ExtAgentDefinition } from "@envoymesh/api/core";
import {
  DEFAULT_EXT_AGENTS,
  mergeExtAgentPresets,
  resolveActiveExtAgent,
} from "@envoymesh/api/core";
import { openClawGatewayWebhookUrl } from "@envoymesh/node-core";

export const ExtAgentDefinitionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  adapter: z.string().min(1),
  url: z.string().url(),
  enabled: z.boolean(),
  projectPath: z.string().min(1).optional(),
});

/** Phase EA — one-shot OOTB Ext Agent cutover marker (legacy bundled Pi → Envoy). */
export const EXT_AGENT_OOTB_CUTOVER = "ea" as const;

export const BridgeConfigSchema = z.object({
  /** Ext Agent bridge HTTP. Default true (ships on with built-in Envoy). */
  enabled: z.boolean().default(true),
  /** Ext Agent URL (HomeClaw, etc.) — P2P bridge async path only. */
  agentUrl: z.string().url().default("http://127.0.0.1:8030/message"),
  /** Built-in OpenClaw webhook for EnvoyAI / H2A. Defaults to local gateway. */
  assistantAgentUrl: z.string().url().optional(),
  listenPort: z.number().int().min(1024).max(65535).default(3031),
  /** Optional. When set, `POST /bridge/send` requires `Authorization: Bearer <secret>`. Omit for local-only use (bridge binds to 127.0.0.1). */
  secret: z.string().optional(),
  agentName: z.string().default("Envoy"),
  /** ClawHub API token for skill marketplace access. */
  clawhubToken: z.string().optional(),
  /** API keys for installed ClawHub skills, keyed by skill slug. */
  skillApiKeys: z.record(z.string(), z.string()).optional(),
  /** EnvoyAI web search. Default: on. */
  webSearchEnabled: z.boolean().optional(),
  /** Search provider chosen in Settings. Unset picks one from skillApiKeys. */
  webSearchProvider: z.string().optional(),
  /** Read the top results before answering. Default: on. */
  webSearchResearch: z.boolean().optional(),
  /** Let background jobs use web search. Default: off. */
  webSearchBackground: z.boolean().optional(),
  /** Let requests from other people use web search. Default: off. */
  webSearchPeers: z.boolean().optional(),
  /** Settings from the old ./data/default location were carried over. */
  webSearchMigrated: z.boolean().optional(),
  /** Selected external agent id (envoy-harness, pi, homeclaw, …). */
  activeExtAgent: z.string().optional(),
  /** External agent definitions. Merged with built-in presets on read. */
  extAgents: z.array(ExtAgentDefinitionSchema).optional(),
  /**
   * Phase EA one-shot cutover. When absent and `activeExtAgent` is still the
   * legacy bundled default `pi`, rewrite to `envoy-harness` once. After this
   * marker is set, a manual re-select of Pi persists.
   */
  extAgentOotbCutover: z.string().optional(),
});

export type BridgeConfig = z.infer<typeof BridgeConfigSchema>;

export const DEFAULT_BRIDGE_CONFIG: BridgeConfig = {
  enabled: true,
  agentUrl: "http://127.0.0.1:8030/message",
  assistantAgentUrl: "http://127.0.0.1:18789/webhook/envoymesh",
  listenPort: 3031,
  agentName: "Envoy",
  activeExtAgent: "envoy-harness",
  extAgents: DEFAULT_EXT_AGENTS,
  extAgentOotbCutover: EXT_AGENT_OOTB_CUTOVER,
};

/**
 * One-shot hard-cut: legacy `activeExtAgent=pi` → `envoy-harness` when the
 * cutover marker is absent. Re-selecting Pi after the marker is set sticks.
 * Missing `activeExtAgent` is only treated as legacy Pi when agentUrl/name
 * still look like the old bundled-Pi defaults (not Hermes/HomeClaw/etc.).
 */
export function applyExtAgentOotbCutover(cfg: BridgeConfig): {
  cfg: BridgeConfig;
  changed: boolean;
} {
  if (cfg.extAgentOotbCutover === EXT_AGENT_OOTB_CUTOVER) {
    return { cfg, changed: false };
  }
  const active = cfg.activeExtAgent?.trim() ?? "";
  const url = cfg.agentUrl?.trim() ?? "";
  const name = (cfg.agentName ?? "").trim().toLowerCase();
  const looksLikeLegacyPi =
    active === "pi" ||
    (!active && (url.includes(":8022/") || name === "pi"));
  const next: BridgeConfig = {
    ...cfg,
    extAgentOotbCutover: EXT_AGENT_OOTB_CUTOVER,
    ...(looksLikeLegacyPi ? { activeExtAgent: "envoy-harness" } : {}),
  };
  return { cfg: next, changed: true };
}

/** Built-in OpenClaw webhook URL for EnvoyAI / H2A turns. */
export function resolveAssistantAgentUrl(cfg: {
  assistantAgentUrl?: string;
  agentUrl?: string;
}): string {
  const explicit = cfg.assistantAgentUrl?.trim();
  if (explicit) return explicit;
  const agentUrl = cfg.agentUrl?.trim();
  if (agentUrl?.includes("/webhook/envoymesh")) return agentUrl;
  // Use the actual gateway port from service-ports.ts (respects
  // ENVOYMESH_GATEWAY_PORT env var, not a hardcoded 18789).
  return openClawGatewayWebhookUrl();
}

export function normalizeBridgeExtAgents(cfg: BridgeConfig): ExtAgentDefinition[] {
  return mergeExtAgentPresets(cfg.extAgents);
}

/** Apply the active external agent to agentUrl / agentName on the bridge config. */
export function applyActiveExtAgent(cfg: BridgeConfig): BridgeConfig {
  const extAgents = normalizeBridgeExtAgents(cfg);
  const active = resolveActiveExtAgent(extAgents, cfg.activeExtAgent);
  if (!active) {
    return { ...cfg, extAgents };
  }
  return {
    ...cfg,
    extAgents,
    activeExtAgent: active.id,
    agentUrl: active.url,
    agentName: active.name,
  };
}

export function bridgeConfigToStatusFields(cfg: BridgeConfig): {
  activeExtAgentId: string | undefined;
  extAgents: ExtAgentDefinition[];
  agentUrl: string;
  agentName: string;
  listenPort: number;
} {
  const applied = applyActiveExtAgent(cfg);
  return {
    activeExtAgentId: applied.activeExtAgent,
    extAgents: applied.extAgents ?? [],
    agentUrl: applied.agentUrl,
    agentName: applied.agentName,
    listenPort: applied.listenPort,
  };
}

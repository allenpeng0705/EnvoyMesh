/**
 * Build OpenClaw gateway config fragments for web search + skill keys.
 *
 * Skill API keys in bridge-config serve two roles:
 * - Web search providers (tavily, brave, …) → the node's own web search only
 * - ClawHub skills → skills.entries
 */

import type { ModelProviderConfig } from "@envoymesh/api"
import { inferModelProviderPreset, resolveOpenClawModelConfig } from "@envoymesh/api"

const WEB_SEARCH_PROVIDER_SLUGS = new Set([
  "brave",
  "duckduckgo",
  "exa",
  "firecrawl",
  "gemini",
  "google",
  "grok",
  "xai",
  "kimi",
  "moonshot",
  "minimax",
  "ollama",
  "perplexity",
  "searxng",
  "tavily",
]);

/** Map bridge skill slug → OpenClaw web_search provider id + plugin entry id. */
export function resolveWebSearchProviderFromSkillSlug(slug: string): {
  providerId: string;
  pluginId: string;
  envVar?: string;
} | null {
  const normalized = slug.trim().toLowerCase();
  if (!normalized || !WEB_SEARCH_PROVIDER_SLUGS.has(normalized)) {
    return null;
  }
  if (normalized === "google" || normalized === "gemini") {
    return { providerId: "gemini", pluginId: "google", envVar: "GEMINI_API_KEY" };
  }
  if (normalized === "grok" || normalized === "xai") {
    return { providerId: "grok", pluginId: "xai", envVar: "XAI_API_KEY" };
  }
  if (normalized === "kimi" || normalized === "moonshot") {
    return { providerId: "kimi", pluginId: "moonshot", envVar: "KIMI_API_KEY" };
  }
  const envVar = `${normalized.toUpperCase()}_API_KEY`;
  return { providerId: normalized, pluginId: normalized, envVar };
}

export function buildOpenClawGatewaySkillEntries(
  skillApiKeys?: Record<string, string>,
): Record<string, { enabled: boolean; apiKey?: string }> {
  const entries: Record<string, { enabled: boolean; apiKey?: string }> = {};
  for (const [slug, key] of Object.entries(skillApiKeys ?? {})) {
    if (typeof key !== "string") continue;
    const trimmed = key.trim();
    if (!trimmed) continue;
    // Search goes through the shared web_search tool so its access rules apply.
    entries[slug] = resolveWebSearchProviderFromSkillSlug(slug) ? { enabled: false } : { enabled: true, apiKey: trimmed };
  }
  return entries;
}

/** Prefer explicit provider order when multiple search keys are configured. */
const WEB_SEARCH_PROVIDER_PRIORITY = [
  "tavily",
  "brave",
  "perplexity",
  "gemini",
  "firecrawl",
  "exa",
  "kimi",
  "minimax",
  "searxng",
  "duckduckgo",
] as const;

export function pickConfiguredWebSearchProvider(
  skillApiKeys: Record<string, string>,
  chosen?: string,
): { slug: string; key: string; providerId: string; pluginId: string; envVar?: string } | null {
  if (chosen === "duckduckgo") return null;
  const normalized = new Map<string, { slug: string; key: string }>();
  for (const [slug, key] of Object.entries(skillApiKeys)) {
    const trimmed = key?.trim();
    if (!trimmed) continue;
    const resolved = resolveWebSearchProviderFromSkillSlug(slug);
    if (!resolved) continue;
    normalized.set(resolved.providerId, { slug, key: trimmed });
  }
  if (chosen) {
    const hit = normalized.get(chosen);
    const resolved = hit ? resolveWebSearchProviderFromSkillSlug(hit.slug) : null;
    return hit && resolved ? { ...hit, ...resolved } : null;
  }
  for (const providerId of WEB_SEARCH_PROVIDER_PRIORITY) {
    const hit = normalized.get(providerId);
    if (!hit) continue;
    const resolved = resolveWebSearchProviderFromSkillSlug(hit.slug);
    if (!resolved) continue;
    return { ...hit, providerId: resolved.providerId, pluginId: resolved.pluginId, envVar: resolved.envVar };
  }
  const first = [...normalized.entries()][0];
  if (!first) return null;
  const [providerId, hit] = first;
  const resolved = resolveWebSearchProviderFromSkillSlug(hit.slug);
  if (!resolved) return null;
  return { ...hit, providerId, pluginId: resolved.pluginId, envVar: resolved.envVar };
}

/** Provider id registered by OpenClawExtension for the node's web search. */
export const ENVOYMESH_WEB_SEARCH_PROVIDER = "envoymesh";

export function resolveActiveWebSearchProvider(params: {
  webSearchEnabled: boolean;
  skillApiKeys?: Record<string, string>;
  provider?: string;
}): { enabled: boolean; provider?: string } {
  if (!params.webSearchEnabled) {
    return { enabled: false };
  }
  const picked = pickConfiguredWebSearchProvider(params.skillApiKeys ?? {}, params.provider);
  return { enabled: true, provider: picked?.providerId ?? "duckduckgo" };
}

/** True when POST to the webhook hits the EnvoyMesh route (bare gateway returns 404). */
export function isOpenClawEnvoymeshWebhookReady(httpStatus: number): boolean {
  return httpStatus !== 404;
}

/** OpenClaw tools + plugins section for the embedded gateway config. */
export function buildOpenClawGatewayAgentSection(params: {
  webSearchEnabled: boolean;
  skillApiKeys?: Record<string, string>;
}): {
  tools: Record<string, unknown>;
  plugins: Record<string, unknown>;
  browser: { enabled: false };
} {
  // Search runs in the node for every provider, so the gateway only needs the EnvoyMesh provider.
  const webSearch = params.webSearchEnabled
    ? { enabled: true, provider: ENVOYMESH_WEB_SEARCH_PROVIDER }
    : { enabled: false };

  return {
    tools: {
      // "coding" profile includes web_search/web_fetch; "full" allows everything.
      profile: "full",
      deny: ["browser"],
      web: { search: webSearch },
    },
    plugins: {
      allow: ["envoymesh"],
      entries: { envoymesh: { enabled: true } },
    },
    // EnvoyAI browses through mesh.browser / Oasis, not Chromium.
    browser: { enabled: false },
  };
}

/** @deprecated Use buildOpenClawGatewayAgentSection */
export function buildOpenClawGatewayWebSearchSection(params: {
  webSearchEnabled: boolean;
  skillApiKeys?: Record<string, string>;
}): Record<string, unknown> {
  const section = buildOpenClawGatewayAgentSection(params);
  return {
    tools: section.tools,
    plugins: section.plugins,
    browser: section.browser,
  };
}

/**
 * Map EnvoyMesh Settings → AI into OpenClaw `agents.defaults.model` +
 * `models.providers` fragments. Uses curated presets so Anthropic gets
 * `anthropic-messages` and MiniMax gets a clean provider id (not
 * `openai-compatible/...`).
 *
 * When the effective provider is Envoy Local, pass `contextWindow` from
 * llama `-c` so OpenClaw does not overstuff session history.
 */
export function buildOpenClawGatewayModelSection(
  modelProviders: ModelProviderConfig | null | undefined,
  opts?: { contextWindow?: number },
): {
  defaultsModel?: string
  models?: {
    providers: Record<
      string,
      {
        api: string
        baseUrl?: string
        apiKey?: string
        models?: Array<{
          id: string
          name: string
          api: string
          contextWindow?: number
        }>
      }
    >
  }
} {
  const resolved = resolveOpenClawModelConfig(modelProviders ?? undefined)
  if (!resolved) return {}
  const preset = inferModelProviderPreset(modelProviders ?? undefined)
  const contextWindow =
    preset.id === "envoy-local" &&
    typeof opts?.contextWindow === "number" &&
    opts.contextWindow > 0
      ? Math.floor(opts.contextWindow)
      : undefined
  return {
    defaultsModel: `${resolved.providerId}/${resolved.model}`,
    models: {
      providers: {
        [resolved.providerId]: {
          api: resolved.api,
          ...(resolved.baseUrl ? { baseUrl: resolved.baseUrl } : {}),
          ...(resolved.apiKey ? { apiKey: resolved.apiKey } : {}),
          models: [
            {
              id: resolved.model,
              name: resolved.model,
              api: resolved.api,
              ...(contextWindow != null ? { contextWindow } : {}),
            },
          ],
        },
      },
    },
  }
}

import { describe, expect, it } from "vitest";
import {
  buildOpenClawGatewayAgentSection,
  buildOpenClawGatewayModelSection,
  buildOpenClawGatewaySkillEntries,
  buildOpenClawGatewayWebSearchSection,
  isOpenClawEnvoymeshWebhookReady,
  resolveActiveWebSearchProvider,
  resolveWebSearchProviderFromSkillSlug,
} from "../src/openclaw-gateway-config.js";
import { resolveAssistantAgentUrl } from "../src/bridge/config.js";

describe("openclaw-gateway-config web search", () => {
  it("routes every search provider through the EnvoyMesh provider", () => {
    const section = buildOpenClawGatewayWebSearchSection({
      webSearchEnabled: true,
      skillApiKeys: { perplexity: "pplx-test-key" },
    });
    expect(section).toEqual({
      tools: {
        profile: "full",
        deny: ["browser"],
        web: { search: { enabled: true, provider: "envoymesh" } },
      },
      plugins: {
        allow: ["envoymesh"],
        entries: { envoymesh: { enabled: true } },
      },
      browser: { enabled: false },
    });
  });

  it("sets tools.profile full and plugins.allow for the EnvoyMesh provider", () => {
    const section = buildOpenClawGatewayAgentSection({
      webSearchEnabled: true,
      skillApiKeys: {},
    });
    expect(section.tools).toEqual({
      profile: "full",
      deny: ["browser"],
      web: { search: { enabled: true, provider: "envoymesh" } },
    });
    expect(section.plugins).toEqual({
      allow: ["envoymesh"],
      entries: { envoymesh: { enabled: true } },
    });
    expect(section.browser).toEqual({ enabled: false });
  });

  it("resolveActiveWebSearchProvider reports tavily when configured", () => {
    expect(resolveActiveWebSearchProvider({
      webSearchEnabled: true,
      skillApiKeys: { tavily: "tvly-x" },
    })).toEqual({ enabled: true, provider: "tavily" });
  });

  it("uses the EnvoyMesh provider when enabled and no provider keys", () => {
    const section = buildOpenClawGatewayWebSearchSection({
      webSearchEnabled: true,
      skillApiKeys: {},
    });
    expect(section).toEqual({
      tools: {
        profile: "full",
        deny: ["browser"],
        web: { search: { enabled: true, provider: "envoymesh" } },
      },
      plugins: {
        allow: ["envoymesh"],
        entries: { envoymesh: { enabled: true } },
      },
      browser: { enabled: false },
    });
  });

  it("disables search when toggle is off even with tavily key", () => {
    const section = buildOpenClawGatewayWebSearchSection({
      webSearchEnabled: false,
      skillApiKeys: { tavily: "tvly-test-key" },
    });
    expect(section).toEqual({
      tools: {
        profile: "full",
        deny: ["browser"],
        web: { search: { enabled: false } },
      },
      plugins: {
        allow: ["envoymesh"],
        entries: { envoymesh: { enabled: true } },
      },
      browser: { enabled: false },
    });
  });

  it("prefers tavily over duckduckgo when both keys exist", () => {
    expect(resolveActiveWebSearchProvider({
      webSearchEnabled: true,
      skillApiKeys: { duckduckgo: "unused", tavily: "tvly-priority" },
    })).toEqual({ enabled: true, provider: "tavily" });
  });

  it("routes node-supported API providers through the EnvoyMesh provider", () => {
    const section = buildOpenClawGatewayAgentSection({
      webSearchEnabled: true,
      skillApiKeys: { tavily: "tvly-test-key" },
    });
    expect((section.tools as any).web.search.provider).toBe("envoymesh");
    expect((section.plugins as any).allow).toEqual(["envoymesh"]);
  });

  it("honors the provider chosen in Settings", () => {
    const skillApiKeys = { perplexity: "pplx", brave: "brv" };
    expect(resolveActiveWebSearchProvider({ webSearchEnabled: true, skillApiKeys, provider: "duckduckgo" }))
      .toEqual({ enabled: true, provider: "duckduckgo" });
    expect(resolveActiveWebSearchProvider({ webSearchEnabled: true, skillApiKeys, provider: "brave" }))
      .toEqual({ enabled: true, provider: "brave" });
  });

  it("keeps search keys out of the gateway and passes other skill keys", () => {
    expect(buildOpenClawGatewaySkillEntries({ tavily: "tvly-env", weather: "w-1" })).toEqual({
      tavily: { enabled: false },
      weather: { enabled: true, apiKey: "w-1" },
    });
  });

  it("resolves google slug to gemini provider", () => {
    expect(resolveWebSearchProviderFromSkillSlug("google")).toEqual({
      providerId: "gemini",
      pluginId: "google",
      envVar: "GEMINI_API_KEY",
    });
  });

  it("treats 404 as webhook not ready and 400 as ready", () => {
    expect(isOpenClawEnvoymeshWebhookReady(404)).toBe(false);
    expect(isOpenClawEnvoymeshWebhookReady(400)).toBe(true);
    expect(isOpenClawEnvoymeshWebhookReady(200)).toBe(true);
  });

  it("resolveAssistantAgentUrl falls back to agentUrl when it targets envoymesh", () => {
    expect(resolveAssistantAgentUrl({
      agentUrl: "http://127.0.0.1:18789/webhook/envoymesh",
    })).toBe("http://127.0.0.1:18789/webhook/envoymesh");
    expect(resolveAssistantAgentUrl({
      agentUrl: "http://127.0.0.1:8080/webhook/homeclaw",
    })).toBe("http://127.0.0.1:18789/webhook/envoymesh");
  });
});

describe("buildOpenClawGatewayModelSection", () => {
  it("sets contextWindow for Envoy Local from llama -c", () => {
    const section = buildOpenClawGatewayModelSection(
      {
        mode: "openai-compatible",
        presetId: "envoy-local",
        endpoint: "http://127.0.0.1:18790/v1",
        modelName: "gemma-4-e4b-it-q4_k_m",
      },
      { contextWindow: 32768 },
    );
    expect(section.defaultsModel).toBe("openai-compatible/gemma-4-e4b-it-q4_k_m");
    const models = section.models?.providers["openai-compatible"]?.models;
    expect(models?.[0]?.contextWindow).toBe(32768);
  });

  it("does not set contextWindow for cloud providers even if passed", () => {
    const section = buildOpenClawGatewayModelSection(
      {
        mode: "openai-compatible",
        presetId: "minimax",
        endpoint: "https://api.minimaxi.com/v1",
        modelName: "MiniMax-M3",
        apiKey: "sk-test",
      },
      { contextWindow: 32768 },
    );
    const models = section.models?.providers?.["minimax"]?.models
      ?? section.models?.providers?.["openai-compatible"]?.models;
    expect(models?.[0]?.contextWindow).toBeUndefined();
  });
});

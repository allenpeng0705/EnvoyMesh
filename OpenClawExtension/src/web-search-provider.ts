import { wrapWebContent } from "openclaw/plugin-sdk/provider-web-search";
import type { WebSearchProviderPlugin } from "openclaw/plugin-sdk/provider-web-search-contract";
import { listAccountIds, resolveAccount } from "./accounts.js";
import { executeBridgeMeshTool } from "./bridge-client.js";

type NodeSearchResult = {
  title: string;
  url: string;
  snippet: string;
  siteName?: string;
  content?: string;
};

type NodeSearchOutput = {
  query: string;
  engine: string;
  tookMs: number;
  researched: number;
  results: NodeSearchResult[];
};

export function createEnvoymeshWebSearchProvider(): WebSearchProviderPlugin {
  return {
    id: "envoymesh",
    label: "EnvoyMesh Web Search",
    hint: "Web search run by the EnvoyMesh node",
    requiresCredential: false,
    envVars: [],
    placeholder: "(configured in EnvoyMesh)",
    signupUrl: "https://duckduckgo.com/",
    autoDetectOrder: 1000,
    credentialPath: "",
    getCredentialValue: () => undefined,
    setCredentialValue: () => {},
    createTool: (ctx) => {
      const cfg = ctx.config;
      const accountId = cfg ? listAccountIds(cfg)[0] : undefined;
      if (!cfg || !accountId) return null;
      const account = resolveAccount(cfg, accountId);
      if (!account.enabled || !account.bridgeUrl.trim()) return null;
      return {
        description: "Search the web and read the most relevant pages.",
        parameters: {
          type: "object",
          required: ["query"],
          properties: {
            query: { type: "string", description: "Search query." },
            count: { type: "integer", minimum: 1, maximum: 10, description: "Number of results (1-10)." },
          },
        },
        execute: async (args) => {
          const query = typeof args.query === "string" ? args.query.trim() : "";
          if (!query) throw new Error("query is required");
          const reply = (await executeBridgeMeshTool({
            bridgeUrl: account.bridgeUrl,
            bridgeSecret: account.bridgeSecret,
            toolName: "envoy.web_search",
            params: { query, ...(typeof args.count === "number" ? { count: args.count } : {}) },
          })) as { result?: NodeSearchOutput };
          const output = reply?.result;
          if (!output || !Array.isArray(output.results)) throw new Error("Web search returned no results.");
          const wrap = (text: string | undefined) => (text ? wrapWebContent(text, "web_search") : "");
          return {
            query: output.query,
            engine: output.engine,
            count: output.results.length,
            tookMs: output.tookMs,
            researched: output.researched,
            externalContent: { untrusted: true, source: "web_search", provider: "envoymesh", wrapped: true },
            results: output.results.map((result) => ({
              title: wrap(result.title),
              url: result.url,
              snippet: wrap(result.snippet),
              siteName: result.siteName,
              ...(result.content ? { content: wrap(result.content) } : {}),
            })),
          };
        },
      };
    },
  };
}

import { ApiHttpError, bearer, collect, list, requestJson, text, type ApiCall } from "./api-common.js";
import { searchWithGemini, searchWithGrok, searchWithKimi, searchWithPerplexity } from "./model-providers.js";
import type { ApiSearchProvider, WebSearchHit } from "./types.js";

type Searcher = (call: ApiCall) => Promise<WebSearchHit[]>;

const SEARCHERS: Record<ApiSearchProvider, Searcher> = {
  tavily: async (call) => {
    const data = await requestJson(call, "https://api.tavily.com/search", bearer(call.key), {
      query: call.query,
      max_results: call.count,
      search_depth: "basic",
    });
    return collect(list(data.results), "content");
  },
  exa: async (call) => {
    const data = await requestJson(call, "https://api.exa.ai/search", { "x-api-key": call.key }, {
      query: call.query,
      numResults: call.count,
      type: "auto",
      contents: { text: { maxCharacters: 500 } },
    });
    return collect(list(data.results), "text");
  },
  firecrawl: async (call) => {
    const data = await requestJson(call, "https://api.firecrawl.dev/v2/search", bearer(call.key), { query: call.query, limit: call.count });
    return collect(list(Array.isArray(data.data) ? data.data : data.data?.web), "description");
  },
  brave: async (call) => {
    const url = new URL("https://api.search.brave.com/res/v1/web/search");
    url.searchParams.set("q", call.query);
    url.searchParams.set("count", String(call.count));
    const data = await requestJson(call, url.href, { "X-Subscription-Token": call.key });
    return collect(list(data.web?.results), "description");
  },
  ollama: async (call) => {
    const data = await requestJson(call, "https://ollama.com/api/web_search", bearer(call.key), { query: call.query, max_results: call.count });
    return collect(list(data.results), "content");
  },
  minimax: async (call) => {
    const hosts = process.env.MINIMAX_API_HOST?.includes("minimaxi.com")
      ? ["api.minimaxi.com", "api.minimax.io"]
      : ["api.minimax.io", "api.minimaxi.com"];
    let failure: unknown;
    for (const host of hosts) {
      try {
        const data = await requestJson(call, `https://${host}/v1/coding_plan/search`, bearer(call.key), { q: call.query });
        const status = data.base_resp?.status_code;
        if (status) throw new ApiHttpError(call.provider, Number(status));
        return collect(list(data.organic), "snippet", "link");
      } catch (error) {
        failure = error;
        if (call.signal.aborted) break;
      }
    }
    throw failure;
  },
  // SearXNG is the user's own server, often on their home network, so it is trusted as configured.
  searxng: async (call) => {
    const base = /^https?:\/\//i.test(call.key) ? call.key : process.env.SEARXNG_BASE_URL ?? "";
    const url = new URL(base);
    if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("searxng needs a server address");
    url.pathname = `${url.pathname.replace(/\/+$/, "")}/search`;
    url.search = new URLSearchParams({ q: call.query, format: "json" }).toString();
    url.hash = "";
    const auth: Record<string, string> = url.username
      ? { Authorization: `Basic ${Buffer.from(`${decodeURIComponent(url.username)}:${decodeURIComponent(url.password)}`).toString("base64")}` }
      : {};
    url.username = "";
    url.password = "";
    const data = await requestJson(call, url.href, auth);
    return collect(list(data.results).filter((item) => text(item.url)), "content").slice(0, call.count);
  },
  perplexity: searchWithPerplexity,
  gemini: searchWithGemini,
  grok: searchWithGrok,
  kimi: searchWithKimi,
};

export async function searchWithApi(
  provider: ApiSearchProvider,
  key: string,
  query: string,
  count: number,
  timeoutMs: number,
  fetchImpl: typeof fetch = fetch,
): Promise<WebSearchHit[]> {
  const signal = AbortSignal.timeout(Math.max(1, Math.floor(timeoutMs)));
  return SEARCHERS[provider]({ provider, key, query, count, signal, fetchImpl });
}

import { searchWithApi } from "./api-providers.js";
import { assertPublicUrl, fetchPublicPage } from "./fetch-public.js";
import { siteOf } from "./html.js";
import { isCjkQuery, rankHits } from "./rank.js";
import { htmlToReadable, looksLikeScriptShell, plainToReadable } from "./readable.js";
import { baiduUrl, parseBaiduSerp } from "./serp-baidu.js";
import { bingUrl, parseBingSerp } from "./serp-bing.js";
import { duckDuckGoUrl, parseDuckDuckGoSerp } from "./serp-duckduckgo.js";
import { googleUrl, parseGoogleSerp } from "./serp-google.js";
import type { ApiSearchProvider, PageFetcher, PageRenderer, SerpEngine, WebPage, WebSearchHit } from "./types.js";

export const WEB_SEARCH_BUDGET_MS = 60_000;
const SEARCH_BUDGET_MS = 40_000;
const API_TIMEOUT_MS = 10_000;
const MODEL_API_TIMEOUT_MS = 25_000;
const MODEL_APIS = new Set<ApiSearchProvider>(["gemini", "grok", "kimi", "perplexity"]);
const PLAIN_SERP_TIMEOUT_MS = 5_000;
const RENDER_SERP_TIMEOUT_MS = 15_000;
const PAGE_TIMEOUT_MS = 8_000;
const PAGE_RENDER_TIMEOUT_MS = 15_000;
const RESEARCH_PAGES = 3;
const PAGE_CHARS = 3_000;
const DOWN_MS = 30 * 60_000;

interface Engine {
  url: (query: string) => string;
  parse: (html: string) => WebSearchHit[];
  /** These engines need JavaScript, so the plain request only checks they are reachable. */
  renderOnly?: boolean;
}

const ENGINES: Record<SerpEngine, Engine> = {
  duckduckgo: { url: duckDuckGoUrl, parse: parseDuckDuckGoSerp },
  bing: { url: bingUrl, parse: parseBingSerp },
  google: { url: googleUrl, parse: parseGoogleSerp, renderOnly: true },
  baidu: { url: baiduUrl, parse: parseBaiduSerp, renderOnly: true },
};

export function engineOrder(query: string, locale?: string): SerpEngine[] {
  const cjk = isCjkQuery(query) && !/[\u3040-\u30ff]/.test(query) && !locale?.toLowerCase().startsWith("ja");
  if (cjk || locale?.toLowerCase().startsWith("zh")) return ["bing", "baidu", "duckduckgo", "google"];
  return ["duckduckgo", "bing", "google", "baidu"];
}

export interface WebSearchOptions {
  query: string;
  count?: number;
  api?: { provider: ApiSearchProvider; key: string };
  research: boolean;
  locale?: string;
}

export interface WebSearchResultItem extends WebSearchHit {
  siteName: string;
  content?: string;
}

export interface WebSearchOutput {
  query: string;
  engine: string;
  tookMs: number;
  results: WebSearchResultItem[];
  researched: number;
}

export interface WebSearchDeps {
  fetchPage?: PageFetcher;
  renderPage: PageRenderer;
  apiFetch?: typeof fetch;
  now?: () => number;
}

class Unreachable extends Error {}

function within<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("timed out")), Math.max(1, ms));
    timer.unref?.();
  });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
}

function ok(page: WebPage): boolean {
  return page.status >= 200 && page.status < 300;
}

export function createWebSearchService(deps: WebSearchDeps) {
  const fetchPage = deps.fetchPage ?? ((url, ms) => fetchPublicPage(url, ms));
  const now = deps.now ?? Date.now;
  const downUntil = new Map<string, number>();

  const render = (url: string, ms: number) => within(deps.renderPage(url, ms), ms + 1_000);

  async function serp(name: SerpEngine, query: string, deadline: number): Promise<WebSearchHit[]> {
    const engine = ENGINES[name];
    const url = engine.url(query);
    const left = (cap: number) => Math.min(cap, deadline - now());
    let page: WebPage;
    try {
      const lang = isCjkQuery(query) ? "zh-CN,zh;q=0.9,en;q=0.8" : undefined;
      const ms = left(PLAIN_SERP_TIMEOUT_MS);
      page = await within(deps.fetchPage ? fetchPage(url, ms) : fetchPublicPage(url, ms, lang), ms + 500);
    } catch (error) {
      throw new Unreachable(error instanceof Error ? error.message : String(error));
    }
    if (!engine.renderOnly) {
      const hits = ok(page) ? engine.parse(page.body) : [];
      if (hits.length) return hits;
      if (name === "duckduckgo") return [];
    }
    const target = name === "bing" ? page.url : url;
    if (left(RENDER_SERP_TIMEOUT_MS) < 3_000) return [];
    let rendered: WebPage;
    try {
      rendered = await render(target, left(RENDER_SERP_TIMEOUT_MS));
    } catch (error) {
      // Keep trying plain Bing on later searches even if rendering failed this time.
      if (name === "bing") throw error;
      throw new Unreachable(error instanceof Error ? error.message : String(error));
    }
    return ok(rendered) ? engine.parse(rendered.body) : [];
  }

  async function findHits(opts: WebSearchOptions, deadline: number): Promise<{ engine: string; hits: WebSearchHit[] }> {
    const failures: string[] = [];
    if (opts.api) {
      try {
        const ms = Math.min(MODEL_APIS.has(opts.api.provider) ? MODEL_API_TIMEOUT_MS : API_TIMEOUT_MS, deadline - now());
        const hits = await searchWithApi(opts.api.provider, opts.api.key, opts.query, 10, ms, deps.apiFetch);
        if (hits.length) return { engine: opts.api.provider, hits };
        failures.push(`${opts.api.provider}: no results`);
      } catch (error) {
        failures.push(`${opts.api.provider}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    const order = engineOrder(opts.query, opts.locale);
    const live = order.filter((name) => (downUntil.get(name) ?? 0) <= now());
    // If everything is marked down, try again rather than failing without asking.
    for (const name of live.length ? live : order) {
      if (deadline - now() < 1_500) break;
      try {
        const hits = await serp(name, opts.query, deadline);
        if (hits.length) {
          downUntil.delete(name);
          return { engine: name, hits };
        }
        failures.push(`${name}: no results`);
      } catch (error) {
        failures.push(`${name}: ${error instanceof Error ? error.message : String(error)}`);
        if (error instanceof Unreachable) downUntil.set(name, now() + DOWN_MS);
      }
    }
    console.warn(`[web-search] no results: ${failures.join("; ")}`);
    throw new Error("Couldn't search the web right now. The search engines didn't respond. Try again later.");
  }

  async function readPage(url: string, deadline: number): Promise<string> {
    assertPublicUrl(url);
    const left = (cap: number) => Math.min(cap, deadline - now());
    let page: WebPage | undefined;
    try {
      const ms = left(PAGE_TIMEOUT_MS);
      page = await within(fetchPage(url, ms), ms + 500);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (/blocked|unsupported page type/.test(message)) return "";
    }
    if (page && ok(page)) {
      const isHtml = !page.contentType || /html/i.test(page.contentType);
      if (!isHtml) return plainToReadable(page.body, PAGE_CHARS);
      if (!looksLikeScriptShell(page.body)) {
        const text = htmlToReadable(page.body, PAGE_CHARS);
        if (text.length >= 200) return text;
      }
    }
    const ms = left(PAGE_RENDER_TIMEOUT_MS);
    if (ms < 3_000) return "";
    const rendered = await render(page?.url ?? url, ms);
    return ok(rendered) ? htmlToReadable(rendered.body, PAGE_CHARS) : "";
  }

  return async function search(opts: WebSearchOptions): Promise<WebSearchOutput> {
    const started = now();
    const deadline = started + WEB_SEARCH_BUDGET_MS;
    const count = Math.min(10, Math.max(1, Math.floor(Number.isFinite(opts.count) ? opts.count! : 6)));
    const found = await findHits(opts, started + (opts.research ? SEARCH_BUDGET_MS : WEB_SEARCH_BUDGET_MS));
    const results: WebSearchResultItem[] = rankHits(opts.query, found.hits, count).map((hit) => ({
      ...hit,
      siteName: siteOf(hit.url),
    }));
    let researched = 0;
    if (opts.research) {
      await Promise.all(
        results.slice(0, RESEARCH_PAGES).map(async (result) => {
          const content = await readPage(result.url, deadline).catch(() => "");
          if (content.length < 200) return;
          result.content = content;
          researched += 1;
        }),
      );
    }
    return { query: opts.query, engine: found.engine, tookMs: now() - started, results, researched };
  };
}

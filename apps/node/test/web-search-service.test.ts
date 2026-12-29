import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadBridgeConfigWebSearchEnabled, saveWebSearchEnabledViaRuntime } from "../src/node-service-clawhub.js";
import { assertPublicUrl, fetchPublicPage, isBlockedAddress } from "../src/web-search/fetch-public.js";
import { createWebSearchService, engineOrder, type WebSearchOutput } from "../src/web-search/service.js";
import { loadWebSearchSettings, parseWebSearchOptions, saveWebSearchSettings } from "../src/web-search/settings.js";
import { appendWebSources, createWebSearchTurn, executeWebSearchBridgeTool, runInWebSearchTurn } from "../src/web-search/turn.js";
import type { WebPage } from "../src/web-search/types.js";

const page = (url: string, body: string, status = 200): WebPage => ({ url, status, contentType: "text/html", body });
const ddg = `<a class="result__a" href="https://one.example/p">Rust guide</a><a class="result__snippet">rust</a>
  <a class="result__a" href="https://two.example/p">Rust docs</a><a class="result__snippet">rust</a>`;
const bing = `<li class="b_algo"><h2><a href="https://three.example/">Rust on Bing</a></h2><p>rust</p></li>`;
const google = `<a href="https://four.example/"><h3>Rust on Google</h3></a>`;
const article = `<body><h1>Guide</h1><p>${"Readable page text. ".repeat(20)}</p></body>`;

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe("public page fetching", () => {
  it("blocks private and local addresses", () => {
    for (const ip of ["127.0.0.1", "10.0.0.1", "192.168.1.1", "172.16.0.1", "169.254.169.254", "::1", "fd00::1", "::ffff:127.0.0.1"]) {
      expect(isBlockedAddress(ip), ip).toBe(true);
    }
    expect(isBlockedAddress("8.8.8.8")).toBe(false);
    expect(isBlockedAddress("2606:4700::1111")).toBe(false);
    for (const url of ["http://localhost:3000", "http://127.0.0.1/", "http://[::1]/", "http://printer/", "http://nas.local/", "file:///etc/passwd", "https://u:p@example.com/"]) {
      expect(() => assertPublicUrl(url), url).toThrow();
    }
    expect(assertPublicUrl("https://example.com/").hostname).toBe("example.com");
  });

  it("refuses to fetch private pages", async () => {
    await expect(fetchPublicPage("http://169.254.169.254/latest", 1000)).rejects.toThrow(/blocked/);
  });
});

describe("web search service", () => {
  it("orders engines by language", () => {
    expect(engineOrder("rust")[0]).toBe("duckduckgo");
    expect(engineOrder("天气")[0]).toBe("bing");
    expect(engineOrder("rust", "zh-CN")[0]).toBe("bing");
    expect(engineOrder("東京の天気")[0]).toBe("duckduckgo");
  });

  it("uses the API provider first and falls back when it fails", async () => {
    const fetchPage = vi.fn(async (url: string) => page(url, ddg));
    const renderPage = vi.fn(async (url: string) => page(url, ""));
    const okApi = (async () => new Response(JSON.stringify({ results: [{ title: "Rust", url: "https://api.example/", content: "rust" }] }))) as typeof fetch;
    const api = { provider: "tavily" as const, key: "k" };
    const first = await createWebSearchService({ fetchPage, renderPage, apiFetch: okApi })({ query: "rust", api, research: false });
    expect(first.engine).toBe("tavily");
    expect(fetchPage).not.toHaveBeenCalled();

    const badApi = (async () => new Response("", { status: 500 })) as typeof fetch;
    const second = await createWebSearchService({ fetchPage, renderPage, apiFetch: badApi })({ query: "rust", api, research: false });
    expect(second.engine).toBe("duckduckgo");
  });

  it("falls back to plain Bing and skips an unreachable engine next time", async () => {
    const fetchPage = vi.fn(async (url: string) => {
      if (url.includes("duckduckgo")) throw new Error("ECONNRESET");
      return page(url, bing);
    });
    const renderPage = vi.fn(async (url: string) => page(url, ""));
    const search = createWebSearchService({ fetchPage, renderPage });
    expect((await search({ query: "rust", research: false })).engine).toBe("bing");
    fetchPage.mockClear();
    await search({ query: "rust", research: false });
    expect(fetchPage.mock.calls.some(([url]) => url.includes("duckduckgo"))).toBe(false);
    expect(renderPage).not.toHaveBeenCalled();
  });

  it("renders blocked search pages in the browser", async () => {
    const fetchPage = async (url: string) => page(url.includes("bing") ? "https://cn.bing.com/search?q=rust" : url, "", 403);
    const renderPage = vi.fn(async (url: string) => page(url, url.includes("google") ? google : ""));
    const out = await createWebSearchService({ fetchPage, renderPage })({ query: "rust", research: false });
    expect(out.engine).toBe("google");
    expect(renderPage.mock.calls[0]![0]).toBe("https://cn.bing.com/search?q=rust");
  });

  it("tries every engine again when all were marked down", async () => {
    let online = false;
    const fetchPage = async (url: string) => {
      if (!online) throw new Error("offline");
      return page(url, ddg);
    };
    const search = createWebSearchService({ fetchPage, renderPage: async (url) => page(url, "") });
    await expect(search({ query: "rust", research: false })).rejects.toThrow("Couldn't search the web right now");
    online = true;
    expect((await search({ query: "rust", research: false })).engine).toBe("duckduckgo");
  });

  it("reads top pages together and renders only when needed", async () => {
    let inFlight = 0;
    let peak = 0;
    const fetchPage = async (url: string) => {
      if (url.includes("duckduckgo")) return page(url, ddg);
      peak = Math.max(peak, ++inFlight);
      await new Promise((r) => setTimeout(r, 5));
      inFlight--;
      return page(url, url.includes("one.example") ? article : `<div id="app"></div><script>boot()</script>`);
    };
    const renderPage = vi.fn(async (url: string) => page(url, article));
    const out = await createWebSearchService({ fetchPage, renderPage })({ query: "rust", research: true });
    expect(out.researched).toBe(2);
    expect(peak).toBe(2);
    expect(out.results[0]!.content).toContain("# Guide");
    expect(renderPage).toHaveBeenCalledTimes(1);
    expect(renderPage.mock.calls[0]![0]).toBe("https://two.example/p");
  });

  it("never opens results that point at a private network", async () => {
    const apiFetch = (async () => new Response(JSON.stringify({ results: [{ title: "x", url: "http://192.168.0.1/", content: "" }] }))) as typeof fetch;
    const fetchPage = vi.fn(async (url: string) => page(url, article));
    const renderPage = vi.fn(async (url: string) => page(url, article));
    const out = await createWebSearchService({ fetchPage, renderPage, apiFetch })({
      query: "x",
      api: { provider: "tavily", key: "k" },
      research: true,
    });
    expect(out.researched).toBe(0);
    expect(fetchPage).not.toHaveBeenCalled();
    expect(renderPage).not.toHaveBeenCalled();
  });
});

describe("web search settings and turns", () => {
  let dir: string;
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "web-search-"));
  });
  afterEach(() => rm(dir, { recursive: true, force: true }));

  const output: WebSearchOutput = {
    query: "rust",
    engine: "bing",
    tookMs: 1,
    researched: 1,
    results: [
      { title: "Guide", url: "https://one.example/", snippet: "", siteName: "one.example", content: "text" },
      { title: "Other", url: "https://two.example/", snippet: "", siteName: "two.example" },
    ],
  };

  it("stores settings in the active profile and keeps other keys", async () => {
    await writeFile(join(dir, "bridge-config.json"), JSON.stringify({ skillApiKeys: { other: "x" }, clawhubToken: "t" }));
    expect(await loadWebSearchSettings(dir)).toEqual({ enabled: true, research: true, background: false, peers: false, provider: "duckduckgo" });
    await saveWebSearchSettings(dir, { enabled: false, provider: "brave", research: false, apiKey: " brv " });
    expect(await loadBridgeConfigWebSearchEnabled(dir)).toBe(false);
    expect(await loadWebSearchSettings(dir)).toEqual({ enabled: false, research: false, background: false, peers: false, provider: "brave", apiKey: "brv" });
    await saveWebSearchSettings(dir, { enabled: true, provider: "brave", apiKey: "" });
    const saved = JSON.parse(await readFile(join(dir, "bridge-config.json"), "utf8"));
    expect(saved.skillApiKeys).toEqual({ other: "x" });
    expect(saved.clawhubToken).toBe("t");
    expect(() => parseWebSearchOptions({ provider: "nope" })).toThrow();
  });

  it("restarts EnvoyAI only when the gateway setup changes", async () => {
    const ctx = {
      resolveOpenClawWorkspaceDir: () => dir,
      loadBridgeConfigClawhubToken: async () => undefined,
      stopOpenClaw: vi.fn(async () => {}),
      startOpenClaw: vi.fn(async () => true),
      getProfileDir: () => dir,
    };
    expect(await saveWebSearchEnabledViaRuntime(ctx, true, { research: false })).toEqual({ ok: true });
    expect(ctx.startOpenClaw).not.toHaveBeenCalled();
    await saveWebSearchEnabledViaRuntime(ctx, false);
    expect(ctx.startOpenClaw).toHaveBeenCalledTimes(1);
  });

  it("refuses searches outside a user chat turn", async () => {
    const search = vi.fn(async () => output);
    const res = await executeWebSearchBridgeTool({ query: "rust" }, search);
    expect(res.ok).toBe(false);
    expect(search).not.toHaveBeenCalled();
  });

  it("collects sources during a turn and respects settings", async () => {
    await saveWebSearchSettings(dir, { enabled: true, provider: "exa", apiKey: "exa-key" });
    const search = vi.fn(async (_opts: unknown) => output);
    const turn = createWebSearchTurn("en");
    await runInWebSearchTurn(turn, dir, async () => {
      for (let i = 0; i < 3; i++) expect((await executeWebSearchBridgeTool({ query: "rust", count: 4 }, search)).ok).toBe(true);
    });
    expect(search.mock.calls[0]![0]).toMatchObject({ query: "rust", count: 4, research: true, locale: "en", api: { provider: "exa", key: "exa-key" } });
    expect(search.mock.calls[2]![0]).toMatchObject({ research: false });
    expect(turn.sources).toEqual([{ title: "Guide", url: "https://one.example/" }]);
    expect((await executeWebSearchBridgeTool({ query: "rust" }, search)).ok).toBe(false);

    await saveWebSearchSettings(dir, { enabled: false });
    await runInWebSearchTurn(createWebSearchTurn(), dir, async () => {
      expect((await executeWebSearchBridgeTool({ query: "rust" }, search)).ok).toBe(false);
    });
  });

  it("closes overlapping turns cleanly", async () => {
    let release!: () => void;
    const first = runInWebSearchTurn(createWebSearchTurn(), dir, () => new Promise<void>((r) => (release = r)));
    let releaseSecond!: () => void;
    const second = runInWebSearchTurn(createWebSearchTurn(), dir, () => new Promise<void>((r) => (releaseSecond = r)));
    release();
    await first;
    releaseSecond();
    await second;
    expect((await executeWebSearchBridgeTool({ query: "rust" }, async () => output)).ok).toBe(false);
  });

  it("appends sources that the reply doesn't already cite", () => {
    const sources = [{ title: "Guide", url: "https://one.example/" }];
    expect(appendWebSources("Answer", sources)).toBe("Answer\n\nSources:\n- [Guide](https://one.example/)");
    expect(appendWebSources("See https://one.example/", sources)).toBe("See https://one.example/");
  });
});

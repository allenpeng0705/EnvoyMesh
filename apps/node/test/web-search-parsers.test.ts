import { describe, expect, it } from "vitest";
import { searchWithApi } from "../src/web-search/api-providers.js";
import { rankHits } from "../src/web-search/rank.js";
import { htmlToReadable, looksLikeScriptShell } from "../src/web-search/readable.js";
import { parseBaiduSerp } from "../src/web-search/serp-baidu.js";
import { parseBingSerp } from "../src/web-search/serp-bing.js";
import { parseDuckDuckGoSerp } from "../src/web-search/serp-duckduckgo.js";
import { parseGoogleSerp } from "../src/web-search/serp-google.js";

describe("search result parsers", () => {
  it("parses DuckDuckGo and unwraps redirect links", () => {
    const html = `
      <div class="result">
        <a rel="nofollow" class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fexample.com%2Fa&amp;rut=1">Alpha &amp; <b>Beta</b></a>
        <a class="result__snippet" href="#">First <b>snippet</b></a>
      </div>
      <div class="result">
        <a rel="nofollow" class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fduckduckgo.com%2Fy.js">Ad</a>
      </div>`;
    expect(parseDuckDuckGoSerp(html)).toEqual([{ title: "Alpha & Beta", url: "https://example.com/a", snippet: "First snippet" }]);
  });

  it("parses Bing and decodes wrapped links", () => {
    const wrapped = Buffer.from("https://example.org/b").toString("base64url");
    const html = `
      <li class="b_algo"><h2><a href="https://www.bing.com/ck/a?!&amp;&amp;u=a1${wrapped}">Gamma</a></h2>
        <div class="b_caption"><p class="b_lineclamp2">Bing snippet</p></div></li>
      <li class="b_algo"><h2><a href="https://example.net/">Delta</a></h2><p>Second</p></li>`;
    expect(parseBingSerp(html)).toEqual([
      { title: "Gamma", url: "https://example.org/b", snippet: "Bing snippet" },
      { title: "Delta", url: "https://example.net/", snippet: "Second" },
    ]);
  });

  it("parses Google results and skips Google's own links", () => {
    const html = `
      <div><a href="https://example.com/g"><br><h3>Google hit</h3></a><div class="VwiC3b yXK7lf">Some <em>text</em></div></div>
      <div><a href="/url?q=https://example.org/h&amp;sa=U"><h3>Wrapped</h3></a><span class="st">Old style</span></div>
      <div><a href="https://maps.google.com/x"><h3>Maps</h3></a></div>`;
    expect(parseGoogleSerp(html)).toEqual([
      { title: "Google hit", url: "https://example.com/g", snippet: "Some text" },
      { title: "Wrapped", url: "https://example.org/h", snippet: "Old style" },
    ]);
  });

  it("parses Baidu results using the real URL", () => {
    const html = `
      <div class="result c-container xpath-log" mu="https://example.cn/news"><h3 class="t"><a href="http://www.baidu.com/link?url=abc">新闻<em>标题</em></a></h3>
        <span class="summary-text_15QGa">摘要内容</span></div>
      <div class="result c-container"><h3><a href="http://www.baidu.com/link?url=def">No real link</a></h3></div>
      <div class="c-container result-op" mu="https://baike.baidu.com/item/x"><h3><a href="https://www.baidu.com/link?url=1">百科</a></h3></div>`;
    expect(parseBaiduSerp(html)).toEqual([
      { title: "新闻标题", url: "https://example.cn/news", snippet: "摘要内容" },
      { title: "百科", url: "https://baike.baidu.com/item/x", snippet: "" },
    ]);
  });
});

describe("API search providers", () => {
  const cases = [
    ["tavily", "api.tavily.com", "Authorization", "Bearer k", { results: [{ title: "T", url: "https://a.com/", content: "S" }] }],
    ["exa", "api.exa.ai", "x-api-key", "k", { results: [{ title: "T", url: "https://a.com/", text: "S" }] }],
    ["firecrawl", "api.firecrawl.dev", "Authorization", "Bearer k", { data: { web: [{ title: "T", url: "https://a.com/", description: "S" }] } }],
    ["brave", "api.search.brave.com", "X-Subscription-Token", "k", { web: { results: [{ title: "T", url: "https://a.com/", description: "<strong>S</strong>" }] } }],
  ] as const;

  it.each(cases)("%s sends the key and maps results", async (provider, host, header, value, body) => {
    let seen: { url: string; init?: RequestInit } | undefined;
    const fake = (async (url: string, init?: RequestInit) => {
      seen = { url, init };
      return new Response(JSON.stringify(body));
    }) as typeof fetch;
    expect(await searchWithApi(provider, "k", "query", 5, 1000, fake)).toEqual([{ title: "T", url: "https://a.com/", snippet: "S" }]);
    expect(new URL(seen!.url).host).toBe(host);
    expect((seen!.init!.headers as Record<string, string>)[header]).toBe(value);
    expect(seen!.init!.redirect).toBe("error");
  });

  it("reports HTTP failures without exposing the key", async () => {
    const fake = (async () => new Response("no", { status: 401 })) as typeof fetch;
    await expect(searchWithApi("tavily", "secret", "q", 5, 1000, fake)).rejects.toThrow(/^tavily returned HTTP 401$/);
  });
});

describe("ranking and reading", () => {
  it("dedupes and prefers distinct sites", () => {
    const hit = (url: string, title = "rust async") => ({ title, url, snippet: "rust" });
    const ranked = rankHits("rust async", [hit("https://a.com/1"), hit("https://www.a.com/1/"), hit("https://a.com/2"), hit("https://b.com/")], 5);
    expect(ranked.map((r) => r.url)).toEqual(["https://a.com/1", "https://b.com/", "https://a.com/2"]);
  });

  it("keeps headings in document order and drops page chrome", () => {
    const text = htmlToReadable(
      `<html><head><title>x</title></head><body><nav>Menu</nav><h1>Intro</h1><p>One</p><h2>Details</h2><ul><li>Item</li></ul><script>bad()</script><footer>Foot</footer></body></html>`,
      1000,
    );
    expect(text).toBe("# Intro\nOne\n## Details\n- Item");
  });

  it("spots pages that need JavaScript", () => {
    expect(looksLikeScriptShell(`<body><div id="root"></div><script src="/app.js"></script></body>`)).toBe(true);
    expect(looksLikeScriptShell(`<body><p>${"word ".repeat(80)}</p><script></script></body>`)).toBe(false);
  });
});

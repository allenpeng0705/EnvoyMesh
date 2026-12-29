import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { linksIn } from "../src/web-search/api-common.js";
import { searchWithApi } from "../src/web-search/api-providers.js";
import { htmlToText } from "../src/web-search/html.js";
import { htmlToReadable } from "../src/web-search/readable.js";
import { parseBaiduSerp } from "../src/web-search/serp-baidu.js";
import { parseBingSerp } from "../src/web-search/serp-bing.js";
import { parseDuckDuckGoSerp } from "../src/web-search/serp-duckduckgo.js";
import { parseGoogleSerp } from "../src/web-search/serp-google.js";
import { loadWebSearchSettings, saveWebSearchSettings } from "../src/web-search/settings.js";
import { API_SEARCH_PROVIDERS, type ApiSearchProvider } from "../src/web-search/types.js";

type Call = { url: string; headers: Record<string, string>; body: any };

function fakeFetch(...replies: Array<unknown | Response | ((call: Call) => unknown)>) {
  const calls: Call[] = [];
  const impl = (async (url: string, init: RequestInit) => {
    const call = { url, headers: (init.headers ?? {}) as Record<string, string>, body: init.body ? JSON.parse(String(init.body)) : undefined };
    calls.push(call);
    const next = replies.length > 1 ? replies.shift() : replies[0];
    const reply = typeof next === "function" ? next(call) : next;
    return reply instanceof Response ? reply : new Response(JSON.stringify(reply));
  }) as unknown as typeof fetch;
  return { calls, impl };
}

const run = (provider: ApiSearchProvider, impl: typeof fetch, key = "key") => searchWithApi(provider, key, "rust", 5, 5_000, impl);
const hit = { title: "Rust", url: "https://rust.example/", snippet: "s", content: "s" };

describe("search services", () => {
  it("reads Perplexity and OpenRouter replies", async () => {
    const direct = fakeFetch({ results: [hit] });
    expect(await run("perplexity", direct.impl, "pplx-1")).toEqual([{ title: "Rust", url: hit.url, snippet: "s" }]);
    expect(direct.calls[0]!.url).toBe("https://api.perplexity.ai/search");
    const routed = fakeFetch({ choices: [{ message: { content: "", annotations: [{ type: "url_citation", url_citation: { url: hit.url, title: "Rust" } }] } }] });
    expect((await run("perplexity", routed.impl, "sk-or-1"))[0]!.url).toBe(hit.url);
    expect(routed.calls[0]!.url).toContain("openrouter.ai");
  });

  it("unwraps Gemini's cited pages", async () => {
    const reply = {
      candidates: [{
        content: { parts: [{ text: "answer" }] },
        groundingMetadata: {
          groundingChunks: [{ web: { uri: "https://vertexaisearch.cloud.google.com/grounding-api-redirect/abc", title: "rust.example" } }],
          groundingSupports: [{ segment: { text: "Rust is safe." }, groundingChunkIndices: [0] }],
        },
      }],
    };
    const api = fakeFetch((call: Call) =>
      call.url.includes("vertexaisearch") ? new Response(null, { status: 302, headers: { location: hit.url } }) : reply,
    );
    expect(await run("gemini", api.impl)).toEqual([{ title: "rust.example", url: hit.url, snippet: "Rust is safe." }]);
    expect(api.calls[1]!.headers["x-goog-api-key"]).toBeUndefined();
  });

  it("reads Grok citations", async () => {
    const api = fakeFetch({ output: [{ type: "message", content: [{ type: "output_text", text: "x", annotations: [{ type: "url_citation", url: hit.url, title: "1" }] }] }] });
    expect(await run("grok", api.impl)).toEqual([{ title: "rust.example", url: hit.url, snippet: "" }]);
    expect(api.calls[0]!.body.tools).toEqual([{ type: "web_search" }]);
  });

  it("completes Kimi's search rounds and retries the China endpoint", async () => {
    const api = fakeFetch(
      new Response("", { status: 401 }),
      { choices: [{ finish_reason: "tool_calls", message: { content: "", tool_calls: [{ id: "1", function: { name: "$web_search", arguments: "{\"search_result\":{}}" } }] } }] },
      { choices: [{ finish_reason: "stop", message: { content: `See [Rust](${hit.url}).` } }] },
    );
    expect((await run("kimi", api.impl))[0]).toMatchObject({ title: "Rust", url: hit.url });
    expect(api.calls[1]!.url).toContain("moonshot.cn");
    expect(api.calls[2]!.body.messages[2]).toMatchObject({ role: "tool", tool_call_id: "1" });
  });

  it("reads Ollama and falls back to MiniMax's other region", async () => {
    expect((await run("ollama", fakeFetch({ results: [hit] }).impl))[0]!.url).toBe(hit.url);
    const api = fakeFetch({ base_resp: { status_code: 1004 } }, { organic: [{ title: "Rust", link: hit.url, snippet: "s" }] });
    expect((await run("minimax", api.impl))[0]!.url).toBe(hit.url);
    expect(api.calls[0]!.body).toEqual({ q: "rust" });
    expect(new URL(api.calls[1]!.url).host).not.toBe(new URL(api.calls[0]!.url).host);
  });

  it("queries a SearXNG server and moves credentials into a header", async () => {
    const api = fakeFetch({ results: [hit] });
    expect((await run("searxng", api.impl, "http://me:pw@nas.local:8080/sx/"))[0]!.url).toBe(hit.url);
    expect(api.calls[0]!.url).toBe("http://nas.local:8080/sx/search?q=rust&format=json");
    expect(api.calls[0]!.headers.Authorization).toBe(`Basic ${Buffer.from("me:pw").toString("base64")}`);
  });

  it("accepts every service in settings and replaces older key names", async () => {
    const dir = await mkdtemp(join(tmpdir(), "web-search-providers-"));
    try {
      for (const provider of API_SEARCH_PROVIDERS) {
        const apiKey = provider === "searxng" ? "https://search.example" : "k";
        await saveWebSearchSettings(dir, { enabled: true, provider, apiKey });
        expect(await loadWebSearchSettings(dir)).toMatchObject({ provider, apiKey });
      }
      await expect(saveWebSearchSettings(dir, { enabled: true, provider: "searxng", apiKey: "file:///etc" })).rejects.toThrow();
      await writeFile(join(dir, "bridge-config.json"), JSON.stringify({ skillApiKeys: { xai: "old" } }));
      expect((await loadWebSearchSettings(dir)).provider).toBe("grok");
      await saveWebSearchSettings(dir, { enabled: true, provider: "grok", apiKey: "new" });
      expect((await loadWebSearchSettings(dir)).apiKey).toBe("new");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("keeps links from model answers tidy", () => {
    expect(linksIn("[Docs](https://a.example/x) and https://b.example/y。").map((h) => h.url)).toEqual([
      "https://a.example/x",
      "https://b.example/y",
    ]);
  });
});

describe("malformed pages", () => {
  it("parses unclosed markup quickly", () => {
    const parsers = [parseBaiduSerp, parseBingSerp, parseDuckDuckGoSerp, parseGoogleSerp, (h: string) => htmlToReadable(h, 1000)];
    const started = Date.now();
    for (const unit of ["<", "<a ", "<h1>", "<button>", "<article>", "<!--"]) {
      const page = unit.repeat(Math.floor(300_000 / unit.length));
      for (const parse of parsers) parse(page);
    }
    expect(Date.now() - started).toBeLessThan(5_000);
  });

  it("keeps text around scripts that mention comments", () => {
    expect(htmlToText(`<script>const x = "<!--";</script><p>2 < 3</p>`)).toBe("2 < 3");
  });
});

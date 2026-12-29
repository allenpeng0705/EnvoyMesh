/** Search services that answer through a model and report the pages it used. */
import { ApiHttpError, bearer, collect, linksIn, list, requestJson, text, type ApiCall, type Rec } from "./api-common.js";
import { htmlToText, httpUrl, pushHit } from "./html.js";
import type { WebSearchHit } from "./types.js";

const ASK = (query: string) => `Search the web for this and answer briefly with source links: ${query}`;

function hitsOrLinks(hits: WebSearchHit[], answer: string): WebSearchHit[] {
  return hits.length ? hits : linksIn(answer);
}

export async function searchWithPerplexity(call: ApiCall): Promise<WebSearchHit[]> {
  if (call.key.toLowerCase().startsWith("sk-or-")) {
    const data = await requestJson(call, "https://openrouter.ai/api/v1/chat/completions", bearer(call.key), {
      model: "perplexity/sonar-pro",
      messages: [{ role: "user", content: call.query }],
    });
    const message = list(data.choices)[0]?.message ?? {};
    const hits: WebSearchHit[] = [];
    for (const item of list(data.search_results)) pushHit(hits, httpUrl(text(item.url)), htmlToText(text(item.title)), htmlToText(text(item.snippet)));
    for (const note of list(message.annotations)) {
      if (note.type !== "url_citation") continue;
      const cite = note.url_citation ?? note;
      pushHit(hits, httpUrl(text(cite.url)), htmlToText(text(cite.title)), htmlToText(text(cite.content)));
    }
    for (const url of Array.isArray(data.citations) ? data.citations : []) pushHit(hits, httpUrl(text(url)), "", "");
    return hitsOrLinks(hits, text(message.content));
  }
  const data = await requestJson(call, "https://api.perplexity.ai/search", bearer(call.key), { query: call.query, max_results: call.count });
  return collect(list(data.results), "snippet");
}

/** Gemini cites pages through Google redirect links. */
async function unwrapGeminiLink(call: ApiCall, url: string): Promise<string> {
  const parsed = httpUrl(url);
  if (!parsed || new URL(parsed).hostname !== "vertexaisearch.cloud.google.com") return parsed ?? "";
  try {
    const res = await call.fetchImpl(parsed, {
      method: "HEAD",
      redirect: "manual",
      signal: AbortSignal.any([call.signal, AbortSignal.timeout(4_000)]),
    });
    await res.body?.cancel().catch(() => undefined);
    const location = res.headers.get("location");
    return (location && httpUrl(location, parsed)) || parsed;
  } catch {
    return parsed;
  }
}

export async function searchWithGemini(call: ApiCall): Promise<WebSearchHit[]> {
  const data = await requestJson(
    call,
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
    { "x-goog-api-key": call.key },
    { contents: [{ parts: [{ text: ASK(call.query) }] }], tools: [{ google_search: {} }] },
  );
  const candidate = list(data.candidates)[0] ?? {};
  const grounding = candidate.groundingMetadata ?? {};
  const chunks = list(grounding.groundingChunks).slice(0, call.count);
  const snippets = new Map<number, string>();
  for (const support of list(grounding.groundingSupports)) {
    const segment = text(support.segment?.text);
    for (const index of Array.isArray(support.groundingChunkIndices) ? support.groundingChunkIndices : []) {
      if (segment && !snippets.has(index)) snippets.set(index, segment);
    }
  }
  const urls = await Promise.all(chunks.map((chunk) => unwrapGeminiLink(call, text(chunk.web?.uri))));
  const hits: WebSearchHit[] = [];
  chunks.forEach((chunk, i) => pushHit(hits, urls[i] || undefined, htmlToText(text(chunk.web?.title)), htmlToText(snippets.get(i) ?? "")));
  return hitsOrLinks(hits, list(candidate.content?.parts).map((part) => text(part.text)).join("\n"));
}

export async function searchWithGrok(call: ApiCall): Promise<WebSearchHit[]> {
  const data = await requestJson(call, "https://api.x.ai/v1/responses", bearer(call.key), {
    model: "grok-4-1-fast",
    input: [{ role: "user", content: ASK(call.query) }],
    tools: [{ type: "web_search" }],
  });
  const hits: WebSearchHit[] = [];
  const blocks = list(data.output).flatMap((item) => [item, ...list(item.content)]);
  for (const block of blocks) {
    for (const note of list(block.annotations)) {
      if (note.type !== "url_citation") continue;
      const title = text(note.title);
      pushHit(hits, httpUrl(text(note.url)), /^\d+$/.test(title) ? "" : htmlToText(title), "");
    }
  }
  for (const url of Array.isArray(data.citations) ? data.citations : []) pushHit(hits, httpUrl(text(url)), "", "");
  return hitsOrLinks(hits, text(data.output_text) || blocks.map((block) => text(block.text)).join("\n"));
}

async function kimiRounds(call: ApiCall, base: string): Promise<WebSearchHit[]> {
  const messages: Rec[] = [{ role: "user", content: ASK(call.query) }];
  const hits: WebSearchHit[] = [];
  const add = (items: unknown) => {
    for (const item of list(items)) pushHit(hits, httpUrl(text(item.url)), htmlToText(text(item.title)), htmlToText(text(item.content ?? item.snippet)));
  };
  for (let round = 0; round < 3; round++) {
    const data = await requestJson(call, `${base}/chat/completions`, bearer(call.key), {
      model: "kimi-k2.6",
      thinking: { type: "disabled" },
      messages,
      tools: [{ type: "builtin_function", function: { name: "$web_search" } }],
    });
    add(data.search_results);
    const choice = list(data.choices)[0] ?? {};
    const message = choice.message ?? {};
    const toolCalls = list(message.tool_calls);
    for (const toolCall of toolCalls) {
      try {
        const args = JSON.parse(text(toolCall.function?.arguments)) as Rec;
        add(args.search_results);
        add(args.search_result?.search_results);
        if (args.url) add([args]);
      } catch {
        // Ignore malformed tool arguments.
      }
    }
    if (hits.length) return hits;
    if (choice.finish_reason !== "tool_calls" || toolCalls.length === 0) return linksIn(text(message.content));
    messages.push({ role: "assistant", content: text(message.content), tool_calls: toolCalls });
    for (const toolCall of toolCalls) {
      messages.push({ role: "tool", tool_call_id: toolCall.id, name: toolCall.function?.name, content: text(toolCall.function?.arguments) });
    }
  }
  return hits;
}

export async function searchWithKimi(call: ApiCall): Promise<WebSearchHit[]> {
  try {
    return await kimiRounds(call, "https://api.moonshot.ai/v1");
  } catch (error) {
    if (error instanceof ApiHttpError && error.status === 401) return kimiRounds(call, "https://api.moonshot.cn/v1");
    throw error;
  }
}

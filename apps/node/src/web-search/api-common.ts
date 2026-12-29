import { htmlToText, httpUrl, pushHit } from "./html.js";
import type { ApiSearchProvider, WebSearchHit } from "./types.js";

export type Rec = Record<string, any>;

export function list(value: unknown): Rec[] {
  return Array.isArray(value) ? value.filter((item): item is Rec => !!item && typeof item === "object") : [];
}

export function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export function collect(items: Rec[], snippetKey: string, urlKey = "url"): WebSearchHit[] {
  const hits: WebSearchHit[] = [];
  for (const item of items) pushHit(hits, httpUrl(text(item[urlKey])), htmlToText(text(item.title)), htmlToText(text(item[snippetKey])));
  return hits;
}

export class ApiHttpError extends Error {
  constructor(provider: string, readonly status: number) {
    super(`${provider} returned HTTP ${status}`);
  }
}

export interface ApiCall {
  provider: ApiSearchProvider;
  key: string;
  query: string;
  count: number;
  signal: AbortSignal;
  fetchImpl: typeof fetch;
}

export function bearer(key: string): Record<string, string> {
  return { Authorization: `Bearer ${key}` };
}

export async function requestJson(call: ApiCall, url: string, headers: Record<string, string>, body?: Rec): Promise<Rec> {
  const res = await call.fetchImpl(url, {
    method: body ? "POST" : "GET",
    headers: { Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}), ...headers },
    ...(body ? { body: JSON.stringify(body) } : {}),
    redirect: "error",
    signal: call.signal,
  });
  if (!res.ok) {
    await res.body?.cancel().catch(() => undefined);
    throw new ApiHttpError(call.provider, res.status);
  }
  const data: unknown = await res.json();
  if (!data || typeof data !== "object") throw new Error(`${call.provider} returned an unreadable reply`);
  return data as Rec;
}

/** Web links written in a model's answer. */
export function linksIn(answer: string): WebSearchHit[] {
  const hits: WebSearchHit[] = [];
  const seen = new Set<string>();
  const add = (raw: string, title: string) => {
    const url = httpUrl(raw);
    if (!url || seen.has(url) || hits.length >= 20) return;
    seen.add(url);
    pushHit(hits, url, title, "");
  };
  const source = answer.slice(0, 50_000);
  for (const match of source.matchAll(/\[([^\[\]\n]{1,200})\]\((https?:\/\/[^\s()]{1,2000})\)/g)) {
    add(match[2]!, match[1]!.replace(/^\d+$/, ""));
  }
  for (const match of source.matchAll(/https?:\/\/[^\s<>()"'[\]`]{1,2000}/g)) {
    add(match[0].replace(/[.,;:!?*。，；：！？）】」』]+$/, ""), "");
  }
  return hits;
}

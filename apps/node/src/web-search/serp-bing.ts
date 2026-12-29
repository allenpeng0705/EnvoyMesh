import { attr, firstGroup, hostMatches, htmlToText, httpUrl, prepareHtml, pushHit, splitBlocks } from "./html.js";
import type { WebSearchHit } from "./types.js";

export function bingUrl(query: string): string {
  return `https://www.bing.com/search?q=${encodeURIComponent(query)}`;
}

/** Bing wraps some results in /ck/a?u=a1<base64url>. */
function target(href: string): string | undefined {
  const url = httpUrl(href, "https://www.bing.com/");
  if (!url) return undefined;
  if (!hostMatches(url, "bing.com")) return url;
  const wrapped = new URL(url).searchParams.get("u");
  if (!wrapped?.startsWith("a1")) return undefined;
  return httpUrl(Buffer.from(wrapped.slice(2), "base64url").toString("utf8"));
}

export function parseBingSerp(page: string): WebSearchHit[] {
  const html = prepareHtml(page);
  const hits: WebSearchHit[] = [];
  for (const block of splitBlocks(html, /<li\b[^<>]*class="[^"<>]*\bb_algo\b/gi)) {
    const heading = firstGroup(block, /<h2\b[^<>]*>([\s\S]*?)<\/h2>/i);
    const link = /(<a\b[^<>]*>)([\s\S]*?)<\/a>/i.exec(heading);
    if (!link) continue;
    const snippet =
      firstGroup(block, /<div\b[^<>]*class="[^"<>]*\bb_caption\b[^"<>]*"[^<>]*>[\s\S]*?<p\b[^<>]*>([\s\S]*?)<\/p>/i) ||
      firstGroup(block, /<p\b[^<>]*>([\s\S]*?)<\/p>/i);
    pushHit(hits, target(attr(link[1] ?? "", "href") ?? ""), htmlToText(link[2] ?? ""), htmlToText(snippet));
  }
  return hits;
}

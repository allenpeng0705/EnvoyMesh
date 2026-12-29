import { attr, hostMatches, htmlToText, httpUrl, prepareHtml, pushHit } from "./html.js";
import type { WebSearchHit } from "./types.js";

export function duckDuckGoUrl(query: string): string {
  return `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
}

function target(href: string): string | undefined {
  const url = httpUrl(href, "https://duckduckgo.com/");
  if (!url) return undefined;
  if (!hostMatches(url, "duckduckgo.com")) return url;
  const inner = new URL(url).searchParams.get("uddg");
  const resolved = inner ? httpUrl(inner) : undefined;
  return resolved && !hostMatches(resolved, "duckduckgo.com") ? resolved : undefined;
}

export function parseDuckDuckGoSerp(page: string): WebSearchHit[] {
  const html = prepareHtml(page);
  const hits: WebSearchHit[] = [];
  const links = [...html.matchAll(/(<a\b[^<>]*class="[^"<>]*\bresult__a\b[^"<>]*"[^<>]*>)([\s\S]*?)<\/a>/gi)];
  links.forEach((link, i) => {
    const start = (link.index ?? 0) + link[0].length;
    const rest = html.slice(start, Math.min(links[i + 1]?.index ?? html.length, start + 8_000));
    const snippet = /class="[^"<>]*\bresult__snippet\b[^"<>]*"[^<>]*>([\s\S]*?)<\/(?:a|td|div)>/i.exec(rest)?.[1] ?? "";
    pushHit(hits, target(attr(link[1] ?? "", "href") ?? ""), htmlToText(link[2] ?? ""), htmlToText(snippet));
  });
  return hits;
}

import { attr, firstGroup, htmlToText, httpUrl, prepareHtml, pushHit, siteOf } from "./html.js";
import type { WebSearchHit } from "./types.js";

export function googleUrl(query: string): string {
  return `https://www.google.com/search?q=${encodeURIComponent(query)}&hl=en`;
}

function isGoogle(url: string): boolean {
  return /(?:^|\.)google\.[a-z.]+$/.test(siteOf(url));
}

function target(href: string): string | undefined {
  const url = httpUrl(href, "https://www.google.com/");
  if (!url) return undefined;
  if (!isGoogle(url)) return url;
  const parsed = new URL(url);
  if (parsed.pathname !== "/url") return undefined;
  const inner = httpUrl(parsed.searchParams.get("q") ?? parsed.searchParams.get("url") ?? "");
  return inner && !isGoogle(inner) ? inner : undefined;
}

const SNIPPET =
  /<(?:div|span)\b[^<>]*(?:data-sncf=|class="[^"<>]*(?:VwiC3b|aCOpRe|IsZvec|st)\b)[^<>]*>([\s\S]*?)<\/(?:div|span)>/i;

export function parseGoogleSerp(page: string): WebSearchHit[] {
  const html = prepareHtml(page);
  const hits: WebSearchHit[] = [];
  const anchors = [...html.matchAll(/(<a\b[^<>]*>)((?:(?!<a\b)[\s\S])*?)<\/a>/gi)].filter((m) => /<h3\b/i.test(m[2] ?? ""));
  anchors.forEach((anchor, i) => {
    const start = (anchor.index ?? 0) + anchor[0].length;
    const rest = html.slice(start, Math.min(anchors[i + 1]?.index ?? html.length, start + 8_000));
    const title = htmlToText(firstGroup(anchor[2] ?? "", /<h3\b[^<>]*>([\s\S]*?)<\/h3>/i));
    const snippet = htmlToText(firstGroup(rest, SNIPPET));
    pushHit(hits, target(attr(anchor[1] ?? "", "href") ?? ""), title, snippet);
  });
  return hits;
}

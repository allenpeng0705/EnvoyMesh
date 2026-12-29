import { attr, firstGroup, hostMatches, htmlToText, httpUrl, prepareHtml, pushHit, splitBlocks } from "./html.js";
import type { WebSearchHit } from "./types.js";

export function baiduUrl(query: string): string {
  return `https://www.baidu.com/s?wd=${encodeURIComponent(query)}`;
}

function target(href: string | undefined): string | undefined {
  const url = href ? httpUrl(href) : undefined;
  if (!url) return undefined;
  if (!hostMatches(url, "baidu.com")) return url;
  const parsed = new URL(url);
  // Redirect and search-internal links are not usable sources.
  if (parsed.pathname === "/link" || /^(?:www|m|top|nourl\.ubs|fakeurl)\.baidu\.com$/.test(parsed.hostname)) return undefined;
  return url;
}

export function parseBaiduSerp(page: string): WebSearchHit[] {
  const html = prepareHtml(page);
  const hits: WebSearchHit[] = [];
  const blocks = splitBlocks(html, /<div\b[^<>]*class="(?:[^"<>]*\s)?(?:c-container|result-op|result)(?=[\s"])/gi);
  for (const block of blocks) {
    const tag = /^<div\b[^<>]*>/i.exec(block)?.[0] ?? "";
    const heading = firstGroup(block, /<h3\b[^<>]*>([\s\S]*?)<\/h3>/i);
    if (!heading) continue;
    const link = /<a\b[^<>]*>/i.exec(heading)?.[0] ?? "";
    const url = target(attr(tag, "mu")) ?? target(attr(link, "href"));
    const snippet = firstGroup(
      block,
      /<(?:span|div|p)\b[^<>]*class="[^"<>]*(?:c-abstract|content-right|summary-text|cosc-card-abstract)[^"<>]*"[^<>]*>([\s\S]*?)<\/(?:span|div|p)>/i,
    );
    pushHit(hits, url, htmlToText(heading), htmlToText(snippet));
  }
  return hits;
}

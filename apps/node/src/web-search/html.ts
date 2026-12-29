import type { WebSearchHit } from "./types.js";

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ensp: " ",
  emsp: " ",
  thinsp: " ",
  mdash: "—",
  ndash: "–",
  hellip: "…",
  middot: "·",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  copy: "©",
  reg: "®",
  trade: "™",
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
    if (code[0] !== "#") return NAMED_ENTITIES[code.toLowerCase()] ?? whole;
    const hex = code[1] === "x" || code[1] === "X";
    const point = Number.parseInt(code.slice(hex ? 2 : 1), hex ? 16 : 10);
    return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : "";
  });
}

/**
 * Escape any `<` that doesn't open a closed tag. Every tag pattern below can
 * then use `[^<>]` and stay linear on malformed pages.
 */
export function closeTags(html: string): string {
  const parts: string[] = [];
  let from = 0;
  let end = -1;
  for (let at = html.indexOf("<"); at >= 0; ) {
    if (end < at) {
      end = html.indexOf(">", at);
      if (end < 0) end = Infinity;
    }
    const next = html.indexOf("<", at + 1);
    if (end === Infinity || (next >= 0 && next < end)) {
      parts.push(html.slice(from, at), "&lt;");
      from = at + 1;
    }
    at = next;
  }
  return parts.length ? parts.join("") + html.slice(from) : html;
}

/** Remove comments. An unclosed comment hides the rest of the document. */
export function stripComments(html: string): string {
  const parts: string[] = [];
  let from = 0;
  for (let at = html.indexOf("<!--"); at >= 0; at = html.indexOf("<!--", from)) {
    parts.push(html.slice(from, at));
    const end = html.indexOf("-->", at + 4);
    if (end < 0) return parts.join(" ");
    from = end + 3;
  }
  return parts.length ? parts.join(" ") + " " + html.slice(from) : html;
}

/** Remove elements and their contents in one pass. Unclosed elements are kept. */
export function stripElements(html: string, tags: string): string {
  const open = new RegExp(`<(${tags})\\b`, "gi");
  const closers = new Map<string, RegExp | null>();
  const parts: string[] = [];
  let from = 0;
  for (let match = open.exec(html); match; match = open.exec(html)) {
    const tag = match[1]!.toLowerCase();
    let closer = closers.get(tag);
    if (closer === null) continue;
    if (!closer) {
      closer = new RegExp(`</${tag}\\s*>`, "gi");
      closers.set(tag, closer);
    }
    closer.lastIndex = open.lastIndex;
    if (!closer.exec(html)) {
      closers.set(tag, null);
      continue;
    }
    parts.push(html.slice(from, match.index), " ");
    from = open.lastIndex = closer.lastIndex;
  }
  return parts.length ? parts.join("") + html.slice(from) : html;
}

/** Normalize a page so tag patterns run in linear time. */
export function prepareHtml(html: string, hidden = "script|style|svg|noscript|template"): string {
  return closeTags(stripElements(stripComments(stripElements(html, "script|style")), hidden));
}

/** Plain text of an HTML fragment. Inline tags are dropped without adding spaces. */
export function htmlToText(fragment: string): string {
  const stripped = prepareHtml(fragment)
    .replace(/<\/?(?:br|p|div|li)\b[^<>]*>/gi, " ")
    .replace(/<[^<>]*>/g, "");
  return decodeEntities(stripped).replace(/\s+/g, " ").trim();
}

export function attr(tag: string, name: string): string | undefined {
  const match = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(tag);
  if (!match) return undefined;
  return decodeEntities(match[1] ?? match[2] ?? match[3] ?? "");
}

export function firstGroup(source: string, pattern: RegExp): string {
  return pattern.exec(source)?.[1] ?? "";
}

/** Split a document at each start marker so nested closing tags cannot end a block early. */
export function splitBlocks(html: string, marker: RegExp, maxLength = 12_000): string[] {
  const starts = [...html.matchAll(marker)].map((match) => match.index ?? 0);
  return starts.map((start, i) => html.slice(start, Math.min(starts[i + 1] ?? html.length, start + maxLength)));
}

export function httpUrl(raw: string, base?: string): string | undefined {
  const value = raw.trim();
  if (!value) return undefined;
  try {
    const url = new URL(value, base);
    if (url.protocol !== "http:" && url.protocol !== "https:") return undefined;
    if (url.username || url.password) return undefined;
    return url.href;
  } catch {
    return undefined;
  }
}

export function siteOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function hostMatches(url: string, domain: string): boolean {
  const host = siteOf(url);
  return host === domain || host.endsWith(`.${domain}`);
}

export function pushHit(hits: WebSearchHit[], url: string | undefined, title: string, snippet: string): void {
  if (!url || hits.some((hit) => hit.url === url)) return;
  hits.push({
    title: (title || siteOf(url) || url).slice(0, 200),
    url,
    snippet: snippet.slice(0, 500),
  });
}

import { decodeEntities, htmlToText, prepareHtml } from "./html.js";

function region(html: string, tag: string): string | undefined {
  const open = new RegExp(`<${tag}\\b[^<>]*>`, "i").exec(html);
  if (!open) return undefined;
  const start = open.index + open[0].length;
  const closer = new RegExp(`</${tag}\\s*>`, "gi");
  let end = -1;
  closer.lastIndex = start;
  for (let close = closer.exec(html); close; close = closer.exec(html)) end = close.index;
  return end < 0 ? undefined : html.slice(start, end);
}

function mainContent(html: string): string {
  const cleaned = prepareHtml(html, "noscript|template|svg|iframe|head|nav|footer|aside|button|select");
  for (const tag of ["article", "main"]) {
    const inner = region(cleaned, tag);
    if (inner && htmlToText(inner).length > 400) return inner;
  }
  return region(cleaned, "body") ?? cleaned;
}

/** Visible text length used to spot pages that only render with JavaScript. */
export function looksLikeScriptShell(html: string): boolean {
  const visible = htmlToText(prepareHtml(html, "head|noscript|template|svg"));
  return visible.length < 200 && /<script\b/i.test(html);
}

/** Readable Markdown-ish text with headings kept where they appear on the page. */
export function htmlToReadable(html: string, maxChars: number): string {
  const marked = mainContent(html)
    .replace(/\s+/g, " ")
    .replace(/<h([1-6])\b[^<>]*>((?:(?!<h[1-6]\b)[\s\S])*?)<\/h\1\s*>/gi, (_m, level: string, inner: string) => {
      const title = htmlToText(inner);
      return title ? `\n\n${"#".repeat(Math.min(Number(level), 3))} ${title.replace(/&/g, "&amp;").replace(/</g, "&lt;")}\n\n` : "\n";
    })
    .replace(/<li\b[^<>]*>/gi, "\n- ")
    .replace(/<\/?(?:p|div|section|ul|ol|table|tr|blockquote|pre|br|header|dl|dt|dd)\b[^<>]*>|<\/li>/gi, "\n")
    .replace(/<\/t[dh]>/gi, " | ")
    .replace(/<[^<>]*>/g, "");

  const lines: string[] = [];
  for (const raw of decodeEntities(marked).split("\n")) {
    const line = raw.replace(/\s+/g, " ").trim();
    if (!line || line === "-" || line === "|" || line === lines[lines.length - 1]) continue;
    lines.push(line);
  }
  const text = lines.join("\n");
  return text.length > maxChars ? `${text.slice(0, maxChars).trimEnd()}…` : text;
}

export function plainToReadable(text: string, maxChars: number): string {
  const trimmed = text.replace(/[ \t]+/g, " ").replace(/\n{2,}/g, "\n").trim();
  return trimmed.length > maxChars ? `${trimmed.slice(0, maxChars).trimEnd()}…` : trimmed;
}

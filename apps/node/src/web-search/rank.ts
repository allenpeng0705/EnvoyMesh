import { siteOf } from "./html.js";
import type { WebSearchHit } from "./types.js";

const STOP_WORDS = new Set(["the", "a", "an", "of", "to", "in", "on", "for", "and", "or", "is", "what", "how", "with"]);

export function isCjkQuery(query: string): boolean {
  return /[\u3400-\u9fff\uf900-\ufaff]/.test(query);
}

export function queryTerms(query: string): string[] {
  const terms = new Set<string>();
  for (const word of query.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []) {
    if (isCjkQuery(word)) {
      for (let i = 0; i + 1 < word.length; i++) terms.add(word.slice(i, i + 2));
      if (word.length === 1) terms.add(word);
    } else if (!STOP_WORDS.has(word)) {
      terms.add(word);
    }
  }
  return [...terms];
}

function canonical(url: string): string {
  const parsed = new URL(url);
  return `${siteOf(url)}${parsed.pathname.replace(/\/+$/, "")}${parsed.search}`;
}

/**
 * Keep the engine's order as the main signal, lift results that mention more of
 * the query, and put one result per site ahead of repeats.
 */
export function rankHits(query: string, hits: WebSearchHit[], count: number): WebSearchHit[] {
  const terms = queryTerms(query).filter((term) => term !== "site");
  const seen = new Set<string>();
  const scored: Array<{ hit: WebSearchHit; score: number }> = [];
  hits.forEach((hit, index) => {
    const key = canonical(hit.url);
    if (seen.has(key)) return;
    seen.add(key);
    const title = hit.title.toLowerCase();
    const body = `${hit.snippet} ${hit.url}`.toLowerCase();
    let matched = 0;
    for (const term of terms) matched += title.includes(term) ? 1 : body.includes(term) ? 0.6 : 0;
    const coverage = terms.length ? matched / terms.length : 0;
    scored.push({ hit, score: coverage * 4 - index * 0.6 + (hit.snippet ? 0.3 : 0) });
  });
  scored.sort((a, b) => b.score - a.score);

  const sites = new Set<string>();
  const distinct: WebSearchHit[] = [];
  const repeats: WebSearchHit[] = [];
  for (const { hit } of scored) {
    const site = siteOf(hit.url);
    (sites.has(site) ? repeats : distinct).push(hit);
    sites.add(site);
  }
  return [...distinct, ...repeats].slice(0, count);
}

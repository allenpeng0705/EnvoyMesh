export interface WebSearchHit {
  title: string;
  url: string;
  snippet: string;
}

export const API_SEARCH_PROVIDERS = [
  "tavily",
  "brave",
  "exa",
  "firecrawl",
  "perplexity",
  "gemini",
  "grok",
  "kimi",
  "minimax",
  "ollama",
  "searxng",
] as const;
export type ApiSearchProvider = (typeof API_SEARCH_PROVIDERS)[number];
export type SerpEngine = "duckduckgo" | "bing" | "google" | "baidu";

export function isApiSearchProvider(id: string | undefined): id is ApiSearchProvider {
  return (API_SEARCH_PROVIDERS as readonly string[]).includes(id ?? "");
}

export interface WebPage {
  url: string;
  status: number;
  contentType: string;
  body: string;
}

export type PageFetcher = (url: string, timeoutMs: number) => Promise<WebPage>;
export type PageRenderer = (url: string, timeoutMs: number) => Promise<WebPage>;

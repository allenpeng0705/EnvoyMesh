/**
 * Who may use web search: the user's own EnvoyAI chats always, and background
 * jobs or requests from other people only when allowed in Settings.
 */
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";

import type { WebSource } from "@envoymesh/api";

import type { ToolResult } from "../tool-registry.js";
import { createWebSearchService, type WebSearchOutput } from "./service.js";
import { loadWebSearchSettings, type WebSearchSettings } from "./settings.js";
import { isApiSearchProvider } from "./types.js";

export const WEB_SEARCH_BRIDGE_TOOL = "envoy.web_search";
const MAX_SOURCES = 5;
const SEARCHES_PER_TURN = 6;
const TURN_BUDGET_MS = 150_000;

export type WebSearchScope = "chat" | "background" | "peers";

export interface WebSearchTurn {
  scope: WebSearchScope;
  locale?: string;
  sources: WebSource[];
  profileDir?: string;
  searches: number;
  startedAt?: number;
  envoyAi?: import("../envoy-ai/turn.js").EnvoyAiTurn;
  /** Work for a team job another person started. */
  teamJob?: boolean;
}

let webSearchProfileDir: string | undefined;
const active = new Set<WebSearchTurn>();
const peerScope = new AsyncLocalStorage<"peer" | "team">();
let idleTurn = createWebSearchTurn(undefined, "background");

export function initWebSearch(profileDir: string): void {
  webSearchProfileDir = profileDir;
}

export function getWebSearchProfileDir(): string | undefined {
  return webSearchProfileDir;
}

/** Marks EnvoyAI work started inside `run` as a request from another person. */
export function asPeerWebSearchScope<T>(run: () => T, kind: "peer" | "team" = "peer"): T {
  return peerScope.run(kind, run);
}

export function createWebSearchTurn(locale?: string, scope: WebSearchScope = "chat"): WebSearchTurn {
  return { scope, locale, sources: [], searches: 0 };
}

export function webSearchAllowed(settings: WebSearchSettings, scope: WebSearchScope): boolean {
  if (!settings.enabled) return false;
  if (scope === "chat") return true;
  return settings[scope];
}

/** The turn for an EnvoyAI request; requests without one are background or peer requests. */
export function webSearchTurnFor(context?: {
  webSearchTurn?: WebSearchTurn;
  retrievedContext?: { contactThreadOwnerId?: string };
}): WebSearchTurn {
  if (context?.webSearchTurn) return context.webSearchTurn;
  const peer = peerScope.getStore() || context?.retrievedContext?.contactThreadOwnerId;
  const turn = createWebSearchTurn(undefined, peer ? "peers" : "background");
  if (peerScope.getStore() === "team") turn.teamJob = true;
  return turn;
}

export async function runInWebSearchTurn<T>(turn: WebSearchTurn, profileDir: string, run: () => Promise<T>): Promise<T> {
  turn.profileDir = profileDir;
  turn.startedAt = Date.now();
  active.add(turn);
  try {
    return await run();
  } finally {
    active.delete(turn);
  }
}

const nodeSearch = createWebSearchService({
  renderPage: async (url, timeoutMs) => {
    const { renderAnonymousPage } = await import("../harness-oasis-bridge.js");
    const page = await renderAnonymousPage(url, timeoutMs);
    return { url: page.url, status: 200, contentType: "text/html", body: page.html };
  },
});

export function runConfiguredSearch(
  settings: WebSearchSettings,
  request: { query: string; count?: number; research?: boolean; locale?: string },
  search = nodeSearch,
): Promise<WebSearchOutput> {
  return search({
    query: request.query.trim().slice(0, 400),
    count: request.count,
    research: request.research ?? settings.research,
    locale: request.locale ?? Intl.DateTimeFormat().resolvedOptions().locale,
    ...(isApiSearchProvider(settings.provider) && settings.apiKey
      ? { api: { provider: settings.provider, key: settings.apiKey } }
      : {}),
  });
}

function remember(turn: WebSearchTurn, output: WebSearchOutput): void {
  const researched = output.results.filter((result) => result.content);
  for (const result of researched.length ? researched : output.results.slice(0, 3)) {
    if (turn.sources.length >= MAX_SOURCES) return;
    if (!turn.sources.some((source) => source.url === result.url)) {
      turn.sources.push({ title: result.title, url: result.url });
    }
  }
}

async function currentTurn(): Promise<{ turn: WebSearchTurn; settings: WebSearchSettings } | undefined> {
  if (active.size === 0) {
    // EnvoyAI's own scheduled jobs run outside any turn the node started.
    if (!webSearchProfileDir) return undefined;
    if (Date.now() - (idleTurn.startedAt ?? 0) > TURN_BUDGET_MS) {
      idleTurn = { ...createWebSearchTurn(undefined, "background"), startedAt: Date.now() };
    }
    return { turn: idleTurn, settings: await loadWebSearchSettings(webSearchProfileDir) };
  }
  // The bridge call doesn't say which turn sent it, so overlapping turns must all be allowed.
  const turns = [...active];
  const turn = turns.at(-1)!;
  const settings = await loadWebSearchSettings(turn.profileDir);
  const blocked = turns.find((other) => !webSearchAllowed(settings, other.scope));
  return { turn: blocked ?? turn, settings };
}

export async function executeWebSearchBridgeTool(
  params: Record<string, unknown>,
  search: typeof nodeSearch = nodeSearch,
): Promise<ToolResult> {
  const started = Date.now();
  const done = (outcome: { ok: boolean; result?: unknown; error?: string }): ToolResult => ({
    ...outcome,
    toolName: "web_search",
    correlationId: randomUUID(),
    latencyMs: Date.now() - started,
  });
  const unavailable = "Web search isn't available for this request. It can be allowed in Settings.";
  const found = await currentTurn();
  if (!found) return done({ ok: false, error: unavailable });
  const { turn, settings } = found;
  if (!settings.enabled) return done({ ok: false, error: "Web search is turned off in Settings." });
  if (!webSearchAllowed(settings, turn.scope)) return done({ ok: false, error: unavailable });
  const query = typeof params.query === "string" ? params.query.trim() : "";
  if (!query) return done({ ok: false, error: "Please give a search query." });
  if (turn.searches >= SEARCHES_PER_TURN || (turn.searches > 0 && Date.now() - (turn.startedAt ?? 0) > TURN_BUDGET_MS)) {
    return done({ ok: false, error: "That's enough web searches for this reply. Answer with what you have found." });
  }
  turn.searches += 1;
  try {
    const output = await runConfiguredSearch(
      settings,
      {
        query,
        count: typeof params.count === "number" ? params.count : undefined,
        // Later searches in the same reply skip page reading to stay within the turn's time limit.
        research: settings.research && turn.searches <= 2,
        locale: turn.locale,
      },
      search,
    );
    remember(turn, output);
    return done({ ok: true, result: output });
  } catch (error) {
    return done({ ok: false, error: error instanceof Error ? error.message : String(error) });
  }
}

/** Source list for clients that only show the reply text. */
export function appendWebSources(answer: string, sources: WebSource[]): string {
  if (!answer.trim() || sources.length === 0) return answer;
  const missing = sources.filter((source) => !answer.includes(source.url));
  if (missing.length === 0) return answer;
  const lines = missing.map((source) => `- [${source.title.replace(/[[\]\n]/g, " ").trim() || source.url}](${source.url.replace(/\(/g, "%28").replace(/\)/g, "%29")})`);
  return `${answer.trimEnd()}\n\nSources:\n${lines.join("\n")}`;
}

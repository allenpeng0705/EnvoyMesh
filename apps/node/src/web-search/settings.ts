import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

import type { WebSearchSettingsOptions } from "@envoymesh/api";

import { DEFAULT_BRIDGE_CONFIG } from "../bridge/config.js";
import { pickConfiguredWebSearchProvider, resolveWebSearchProviderFromSkillSlug } from "../openclaw-gateway-config.js";
import { hasProfileDir } from "../product-store-availability.js";
import { isApiSearchProvider, type ApiSearchProvider } from "./types.js";

type Rec = Record<string, unknown>;

export interface WebSearchSettings {
  enabled: boolean;
  research: boolean;
  background: boolean;
  peers: boolean;
  provider: ApiSearchProvider | "duckduckgo";
  apiKey?: string;
}

export function legacyBridgeConfigFile(cwd = process.cwd()): string {
  return join(resolve(cwd), "data", "default", "bridge-config.json");
}

/** bridge-config.json in the active profile, matching the OpenClaw gateway. */
export function bridgeConfigFile(profileDir: string | undefined, cwd = process.cwd()): string {
  return hasProfileDir(profileDir) ? join(resolve(cwd, profileDir), "bridge-config.json") : legacyBridgeConfigFile(cwd);
}

export async function readJsonRecord(path: string): Promise<Rec | undefined> {
  try {
    const parsed: unknown = JSON.parse(await readFile(path, "utf-8"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Rec) : undefined;
  } catch {
    return undefined;
  }
}

export async function readBridgeConfigFile(profileDir: string | undefined): Promise<Rec> {
  return (await readJsonRecord(bridgeConfigFile(profileDir))) ?? {};
}

let patchQueue: Promise<unknown> = Promise.resolve();

export function patchBridgeConfigFile(
  profileDir: string | undefined,
  patch: Rec | ((current: Rec) => Rec),
): Promise<void> {
  const run = patchQueue.then(() => writePatch(bridgeConfigFile(profileDir), patch));
  patchQueue = run.catch(() => undefined);
  return run;
}

async function writePatch(path: string, patch: Rec | ((current: Rec) => Rec)): Promise<void> {
  let current: Rec;
  try {
    current = JSON.parse(await readFile(path, "utf-8")) as Rec;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    current = { ...DEFAULT_BRIDGE_CONFIG };
    await mkdir(dirname(path), { recursive: true });
  }
  const next = typeof patch === "function" ? patch(current) : patch;
  const tmp = `${path}.${randomUUID()}.tmp`;
  try {
    await writeFile(tmp, JSON.stringify({ ...current, ...next }, null, 2) + "\n", { encoding: "utf-8", mode: 0o600 });
    await rename(tmp, path);
  } catch (error) {
    await rm(tmp, { force: true }).catch(() => undefined);
    throw error;
  }
}

export function skillKeysOf(cfg: Rec): Record<string, string> {
  const keys = cfg.skillApiKeys;
  if (!keys || typeof keys !== "object" || Array.isArray(keys)) return {};
  return Object.fromEntries(Object.entries(keys).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
}

export function webSearchSettingsFrom(cfg: Rec): WebSearchSettings {
  const chosen = typeof cfg.webSearchProvider === "string" ? cfg.webSearchProvider : undefined;
  const picked = pickConfiguredWebSearchProvider(skillKeysOf(cfg), chosen);
  const base = {
    enabled: cfg.webSearchEnabled !== false,
    research: cfg.webSearchResearch !== false,
    background: cfg.webSearchBackground === true,
    peers: cfg.webSearchPeers === true,
  };
  return picked && isApiSearchProvider(picked.providerId)
    ? { ...base, provider: picked.providerId, apiKey: picked.key }
    : { ...base, provider: "duckduckgo" };
}

export async function loadWebSearchSettings(profileDir: string | undefined): Promise<WebSearchSettings> {
  return webSearchSettingsFrom(await readBridgeConfigFile(profileDir));
}

export type WebSearchSettingsPatch = WebSearchSettingsOptions & { enabled: boolean };

export async function saveWebSearchSettings(profileDir: string | undefined, patch: WebSearchSettingsPatch): Promise<void> {
  const { provider, apiKey } = patch;
  if (provider !== undefined && provider !== "duckduckgo" && !isApiSearchProvider(provider)) {
    throw new Error(`unknown search provider: ${provider}`);
  }
  const address = apiKey?.trim();
  if (provider === "searxng" && address && (!/^https?:\/\/\S+$/i.test(address) || !URL.canParse(address))) {
    throw new Error("SearXNG needs a server address starting with http:// or https://");
  }
  await patchBridgeConfigFile(profileDir, (current) => {
    const next: Rec = { webSearchEnabled: patch.enabled };
    if (typeof patch.research === "boolean") next.webSearchResearch = patch.research;
    if (typeof patch.background === "boolean") next.webSearchBackground = patch.background;
    if (typeof patch.peers === "boolean") next.webSearchPeers = patch.peers;
    if (provider === undefined) return next;
    next.webSearchProvider = provider;
    if (apiKey !== undefined && isApiSearchProvider(provider)) {
      const keys = Object.fromEntries(
        Object.entries(skillKeysOf(current)).filter(([slug]) => resolveWebSearchProviderFromSkillSlug(slug)?.providerId !== provider),
      );
      const key = apiKey.trim();
      if (key) keys[provider] = key;
      else next.webSearchProvider = "duckduckgo";
      next.skillApiKeys = Object.keys(keys).length ? keys : undefined;
    }
    return next;
  });
}

export function parseWebSearchOptions(raw: unknown): WebSearchSettingsOptions {
  if (!raw || typeof raw !== "object") throw new Error("web search options must be an object");
  const { provider, research, background, peers, apiKey } = raw as Rec;
  if (provider !== undefined && provider !== "duckduckgo" && !isApiSearchProvider(typeof provider === "string" ? provider : "")) {
    throw new Error("unknown search provider");
  }
  return {
    ...(provider !== undefined ? { provider: provider as ApiSearchProvider | "duckduckgo" } : {}),
    ...(typeof research === "boolean" ? { research } : {}),
    ...(typeof background === "boolean" ? { background } : {}),
    ...(typeof peers === "boolean" ? { peers } : {}),
    ...(typeof apiKey === "string" ? { apiKey } : {}),
  };
}

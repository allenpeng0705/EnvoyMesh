import type { EnvoyAiMcpFailure, EnvoyAiMcpServer, EnvoyAiMcpServerInput } from "@envoymesh/api";

import {
  createMcpConsumerManager,
  validateMcpConsumerConfigs,
  type McpConsumerConfig,
  type McpConsumerManager,
} from "../mcp-client-adapter.js";
import type { PersistedNodeConfig } from "../node-config-store.js";

export interface McpConfigStore {
  load(): Promise<PersistedNodeConfig | undefined>;
  save(config: PersistedNodeConfig): Promise<void>;
}

let shared: { key: string; manager: McpConsumerManager } | undefined;

/** One manager for the current servers, so each tool call doesn't start new processes. */
export function sharedMcpManager(configs: McpConsumerConfig[] | undefined): McpConsumerManager | undefined {
  const key = JSON.stringify(configs ?? []);
  if (shared && shared.key !== key) {
    void shared.manager.dispose().catch(() => undefined);
    shared = undefined;
  }
  if (!configs?.length) return undefined;
  shared ??= { key, manager: createMcpConsumerManager(configs) };
  return shared.manager;
}

function view(config: McpConsumerConfig): EnvoyAiMcpServer {
  return {
    name: config.name,
    transport: config.transport,
    ...(config.command ? { command: config.command } : {}),
    ...(config.args?.length ? { args: config.args } : {}),
    ...(config.url ? { url: config.url } : {}),
    ...(config.bearerToken ? { hasToken: true } : {}),
    ...(config.allowRemoteHttp ? { allowRemoteHttp: true } : {}),
    ...(config.transport === "stdio" && config.env && Object.keys(config.env).length ? { envKeys: Object.keys(config.env) } : {}),
  };
}

export async function listMcpServers(store: McpConfigStore): Promise<EnvoyAiMcpServer[]> {
  return ((await store.load())?.mcpConsumers ?? []).map(view);
}

export async function saveMcpServer(store: McpConfigStore, input: EnvoyAiMcpServerInput): Promise<EnvoyAiMcpServer[]> {
  const config = await store.load();
  if (!config) throw new Error("Settings aren't ready yet. Try again in a moment.");
  const servers = config.mcpConsumers ?? [];
  const name = typeof input.name === "string" ? input.name.trim() : "";
  if (!/^[\p{L}\p{M}\p{N}_ .-]{1,60}$/u.test(name)) throw new Error("Use letters, numbers, spaces, dots or dashes for the name.");
  const previous = servers.find((s) => s.name === name);
  const sameTarget = previous?.transport === input.transport &&
    (input.transport !== "http" || previous.url === (typeof input.url === "string" ? input.url.trim() : ""));
  const kept = {
    ...(sameTarget && previous?.env ? { env: previous.env } : {}),
    ...(previous?.requestTimeoutMs ? { requestTimeoutMs: previous.requestTimeoutMs } : {}),
  };
  let next: McpConsumerConfig;
  if (input.transport === "stdio") {
    const command = typeof input.command === "string" ? input.command.trim() : "";
    if (!command) throw new Error("Enter the command that starts this server.");
    const args = Array.isArray(input.args) ? input.args.filter((a) => typeof a === "string" && a) : [];
    next = { name, transport: "stdio", command, ...(args.length ? { args } : {}), ...kept };
    if (input.env && typeof input.env === "object") {
      const env: Record<string, string> = {};
      for (const [key, value] of Object.entries(input.env).slice(0, 50)) {
        const saved = value === null ? kept.env?.[key] : value;
        if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key) || typeof saved !== "string") throw new Error("Check the environment variables and try again.");
        env[key] = saved;
      }
      if (Object.keys(env).length) next.env = env;
      else delete next.env;
    }
  } else if (input.transport === "http") {
    const url = typeof input.url === "string" ? input.url.trim() : "";
    if (!url) throw new Error("Enter the server address.");
    const token = typeof input.bearerToken === "string"
      ? input.bearerToken.trim()
      : previous?.url === url ? previous.bearerToken : undefined;
    next = {
      name,
      transport: "http",
      url,
      ...(token ? { bearerToken: token } : {}),
      ...(input.allowRemoteHttp === true ? { allowRemoteHttp: true } : {}),
      ...kept,
    };
  } else {
    throw new Error("Choose how to connect to this server.");
  }
  const list = previous ? servers.map((s) => (s.name === name ? next : s)) : [...servers, next];
  const check = validateMcpConsumerConfigs(list);
  if (!check.ok) throw new Error(friendly(check.errors[0] ?? ""));
  await store.save({ ...config, mcpConsumers: list });
  return list.map(view);
}

export async function removeMcpServer(store: McpConfigStore, name: string): Promise<EnvoyAiMcpServer[]> {
  const config = await store.load();
  if (!config) return [];
  const list = (config.mcpConsumers ?? []).filter((s) => s.name !== name);
  await store.save({ ...config, mcpConsumers: list });
  sharedMcpManager(list);
  return list.map(view);
}

export async function testMcpServer(store: McpConfigStore, name: string): Promise<{ ok: boolean; tools: string[]; error?: string; reason?: EnvoyAiMcpFailure }> {
  const server = (await store.load())?.mcpConsumers?.find((s) => s.name === name);
  if (!server) return { ok: false, tools: [], error: "That server no longer exists." };
  const manager = createMcpConsumerManager([{ ...server, requestTimeoutMs: 15_000 }]);
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const listed = await Promise.race([
      manager.listMcpTools(name),
      new Promise<{ ok: false; error: string; tools?: undefined }>((done) => {
        timer = setTimeout(() => done({ ok: false, error: "The server took too long to answer." }), 20_000);
      }),
    ]);
    if (listed.ok) return { ok: true, tools: (listed.tools ?? []).map((t) => t.toolName) };
    const error = listed.error ?? "Couldn't connect to this server.";
    console.warn(`[envoy-ai] MCP test for ${name} failed:`, error);
    return { ok: false, tools: [], error, reason: failureOf(error) };
  } finally {
    clearTimeout(timer);
    void manager.dispose().catch(() => undefined);
  }
}

function friendly(error: string): string {
  if (error.includes("allowRemoteHttp")) return "Allow remote servers to use an address outside this computer.";
  if (error.includes("https")) return "Remote servers need an address that starts with https://.";
  if (error.includes("valid URL")) return "Enter a full address, such as https://example.com/mcp.";
  return "Check the server details and try again.";
}

export function failureOf(error: string): EnvoyAiMcpFailure {
  if (/time(d)? ?out|too long/i.test(error)) return "timeout";
  if (/\b40[13]\b|unauthori[sz]ed|forbidden|invalid token/i.test(error)) return "auth";
  if (/ENOENT|not found|\b404\b|no such file/i.test(error)) return "notFound";
  if (/ECONNREFUSED|ENOTFOUND|EHOSTUNREACH|fetch failed|ECONNRESET|network/i.test(error)) return "unreachable";
  return "other";
}

/**
 * MCP Streamable HTTP transport for the knowledge client.
 *
 * The client historically spoke to simple POST bridges: one stateless
 * `tools/call` POST, one JSON body back. Official MCP servers (e.g. Notion's
 * hosted MCP) instead require the Streamable HTTP transport:
 *
 * 1. `initialize` handshake (protocol version + client info); the server may
 *    return an `Mcp-Session-Id` header that must ride on every later request.
 * 2. `notifications/initialized` notification.
 * 3. Requests accept `application/json` OR `text/event-stream` responses;
 *    SSE bodies carry JSON-RPC messages as `data:` events.
 *
 * Strategy: try the handshake once per server and cache the outcome. Servers
 * that don't speak it (JSON-RPC error / 4xx / unusable 2xx) are treated as
 * simple POST bridges (`stateless` mode) — the pre-handshake behavior.
 */

import type { AiKnowledgeBaseSettings } from "@envoymesh/api/core";
import { resolveAiKnowledgeBaseSettings } from "@envoymesh/api/core";

/** Hard cap on a single MCP HTTP response body — a buggy or hostile server
 * must not be able to OOM the node with an unbounded JSON payload. Snippets
 * are individually sliced to 2 000 chars, so 4 MiB is generous. */
export const MAX_MCP_RESPONSE_BYTES = 4 * 1024 * 1024;

/** Protocol version advertised in the initialize handshake. */
const MCP_PROTOCOL_VERSION = "2025-03-26";

interface McpSessionState {
  /** `streamable` = full handshake done; `stateless` = simple POST bridge. */
  mode: "streamable" | "stateless";
  sessionId?: string;
}

/** Per-server handshake result, keyed `url|apiKey` so key rotation re-handshakes. */
const mcpSessionCache = new Map<string, McpSessionState>();

export function clearMcpSessionCacheForTests(): void {
  mcpSessionCache.clear();
}

interface JsonRpcWireMessage {
  id?: unknown;
  result?: unknown;
  error?: { code?: number; message?: string };
}

export interface McpToolCallTransportResult {
  textBlocks: string[];
  error?: string;
}

/** Parse an SSE body into its JSON-RPC messages (`data:` payloads only). */
function parseSseJsonRpcMessages(text: string): JsonRpcWireMessage[] {
  const messages: JsonRpcWireMessage[] = [];
  let dataLines: string[] = [];
  const flush = () => {
    if (dataLines.length === 0) return;
    const data = dataLines.join("\n");
    dataLines = [];
    try {
      messages.push(JSON.parse(data) as JsonRpcWireMessage);
    } catch {
      // Non-JSON event payload — ignore.
    }
  };
  for (const line of text.split(/\r?\n/)) {
    if (line === "") {
      flush(); // event boundary
      continue;
    }
    if (line.startsWith(":")) continue; // heartbeat comment
    if (line.startsWith("data:")) {
      dataLines.push(line.slice(5).replace(/^ /, ""));
    }
    // event:/id:/retry: fields carry no payload for request/response calls.
  }
  flush();
  return messages;
}

interface McpPostOutcome {
  /** HTTP status (0 when the fetch itself failed). */
  status: number;
  payload?: JsonRpcWireMessage;
  sessionId?: string;
  /** Machine error code: mcp_too_large | mcp_fetch:* (aborts rethrow). */
  error?: string;
}

/** One POST to the MCP endpoint, decoding JSON or SSE responses. */
async function postMcpRpc(opts: {
  url: string;
  apiKey?: string;
  fetchImplementation: typeof fetch;
  signal: AbortSignal;
  message: { id?: string; method: string; params?: unknown };
  sessionId?: string;
}): Promise<McpPostOutcome> {
  let response: Response;
  try {
    response = await opts.fetchImplementation(opts.url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        ...(opts.apiKey ? { authorization: `Bearer ${opts.apiKey}` } : {}),
        ...(opts.sessionId ? { "mcp-session-id": opts.sessionId } : {}),
      },
      body: JSON.stringify({ jsonrpc: "2.0", ...opts.message }),
      signal: opts.signal,
    });
  } catch (err) {
    if (isAbortError(err)) throw err; // caller maps aborts to mcp_timeout_*
    const message = err instanceof Error ? err.message : String(err);
    return { status: 0, error: `mcp_fetch: ${message}` };
  }

  // Error paths carry no usable session id — check status before headers.
  if (!response.ok) return { status: response.status };
  const outcome: McpPostOutcome = {
    status: response.status,
    sessionId: response.headers.get("mcp-session-id") ?? undefined,
  };
  // Notifications (no id) have no response body to parse.
  if (opts.message.id === undefined) return outcome;

  const text = await readResponseTextCapped(response);
  if (text === undefined) return { ...outcome, error: "mcp_too_large" };
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("text/event-stream")) {
    const messages = parseSseJsonRpcMessages(text);
    const match = messages.find((m) => m && (m.result !== undefined || m.error !== undefined));
    if (!match) {
      return { ...outcome, error: "mcp_fetch: no JSON-RPC response in event stream" };
    }
    return { ...outcome, payload: match };
  }
  try {
    return { ...outcome, payload: JSON.parse(text) as JsonRpcWireMessage };
  } catch {
    return { ...outcome, error: "mcp_fetch: invalid JSON in response" };
  }
}

/**
 * Resolve the transport mode for a server, performing and caching the
 * initialize handshake on first contact. Returns an error code string when
 * the handshake fails at transport level (caller should surface it).
 */
async function ensureMcpSession(opts: {
  cacheKey: string;
  url: string;
  apiKey?: string;
  fetchImplementation: typeof fetch;
  signal: AbortSignal;
}): Promise<McpSessionState | string> {
  const cached = mcpSessionCache.get(opts.cacheKey);
  if (cached) return cached;

  const init = await postMcpRpc({
    url: opts.url,
    apiKey: opts.apiKey,
    fetchImplementation: opts.fetchImplementation,
    signal: opts.signal,
    message: {
      id: `rag-init-${Date.now()}`,
      method: "initialize",
      params: {
        protocolVersion: MCP_PROTOCOL_VERSION,
        capabilities: {},
        clientInfo: { name: "envoymesh-node", version: "0.1" },
      },
    },
  });

  if (init.error) return init.error;
  if (init.payload?.result !== undefined) {
    const session: McpSessionState = { mode: "streamable", sessionId: init.sessionId };
    mcpSessionCache.set(opts.cacheKey, session);
    // Spec-required initialized notification; aborts propagate as timeouts.
    await postMcpRpc({
      url: opts.url,
      apiKey: opts.apiKey,
      fetchImplementation: opts.fetchImplementation,
      signal: opts.signal,
      message: { method: "notifications/initialized" },
      sessionId: session.sessionId,
    });
    return session;
  }
  if (init.status >= 500) {
    return `mcp_http_${init.status}`;
  }
  // JSON-RPC error, 4xx, or a 2xx without a usable result: a simple POST
  // bridge without the handshake — proceed stateless and cache that.
  const session: McpSessionState = { mode: "stateless" };
  mcpSessionCache.set(opts.cacheKey, session);
  return session;
}

/**
 * Shared transport for MCP `tools/call`: session handshake, JSON/SSE decode,
 * one re-handshake when the server 404s an expired session. Soft-fails with
 * machine error codes (never throws for network/parse failures).
 */
export async function executeMcpToolCall(opts: {
  knowledgeBase: AiKnowledgeBaseSettings | null | undefined;
  url: string;
  toolName: string;
  args: Record<string, unknown>;
  fetchImplementation: typeof fetch;
  timeoutMs: number;
}): Promise<McpToolCallTransportResult> {
  const kb = resolveAiKnowledgeBaseSettings(opts.knowledgeBase);
  const cacheKey = `${opts.url}|${kb.mcpApiKey ?? ""}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs);
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      const session = await ensureMcpSession({
        cacheKey,
        url: opts.url,
        apiKey: kb.mcpApiKey,
        fetchImplementation: opts.fetchImplementation,
        signal: controller.signal,
      });
      if (typeof session === "string") {
        return { textBlocks: [], error: session };
      }
      const outcome = await postMcpRpc({
        url: opts.url,
        apiKey: kb.mcpApiKey,
        fetchImplementation: opts.fetchImplementation,
        signal: controller.signal,
        message: {
          id: `rag-${Date.now()}-${attempt}`,
          method: "tools/call",
          params: { name: opts.toolName, arguments: opts.args },
        },
        sessionId: session.sessionId,
      });
      // Session expired (spec: server 404s it) → drop and re-handshake once.
      if (outcome.status === 404 && session.mode === "streamable" && attempt === 0) {
        mcpSessionCache.delete(cacheKey);
        continue;
      }
      if (outcome.error) {
        return { textBlocks: [], error: outcome.error };
      }
      if (!outcome.payload) {
        return { textBlocks: [], error: `mcp_http_${outcome.status}` };
      }
      if (outcome.payload.error?.message) {
        return { textBlocks: [], error: `mcp_rpc: ${outcome.payload.error.message}` };
      }
      const result = outcome.payload.result as
        | { content?: Array<{ type?: string; text?: string }> }
        | undefined;
      const textBlocks =
        result?.content
          ?.map((block) => block.text?.trim())
          .filter((text): text is string => Boolean(text)) ?? [];
      return { textBlocks };
    }
    return { textBlocks: [], error: "mcp_fetch: session re-handshake failed" };
  } catch (err) {
    if (isAbortError(err)) {
      return { textBlocks: [], error: `mcp_timeout_${opts.timeoutMs}ms` };
    }
    const message = err instanceof Error ? err.message : String(err);
    return { textBlocks: [], error: `mcp_fetch: ${message}` };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Read a response body as text with a hard byte cap. Returns `undefined`
 * when the body exceeds the cap (checked via content-length when present,
 * otherwise while streaming) so callers can soft-fail with `mcp_too_large`.
 */
async function readResponseTextCapped(response: Response): Promise<string | undefined> {
  const declared = Number(response.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > MAX_MCP_RESPONSE_BYTES) return undefined;
  if (!response.body) {
    const text = await response.text();
    return text.length > MAX_MCP_RESPONSE_BYTES ? undefined : text;
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_MCP_RESPONSE_BYTES) {
        await reader.cancel().catch(() => {});
        return undefined;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const buf = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    buf.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(buf);
}

function isAbortError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const name = (err as { name?: string }).name;
  return name === "AbortError" || name === "TimeoutError";
}

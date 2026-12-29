import type { OpenClawConfig } from "openclaw/plugin-sdk/config-contracts";
import type { OpenClawPluginApi } from "openclaw/plugin-sdk/plugin-entry";
import { executeBridgeMeshTool } from "./bridge-client.js";
import type { EnvoymeshInboundMessage, ResolvedEnvoymeshAccount } from "./types.js";

/** Separate agent for requests from anyone other than the owner. */
export const RESTRICTED_AGENT_ID = "guest";
const RESTRICTED_TOOLS = new Set(["web_search"]);
const PROGRESS_INTERVAL_MS = 200;

type TurnState = {
  active: Map<string, AbortController>;
  stoppedEarly: Set<string>;
  sessions: Map<string, string>;
  fetchSessions: Map<string, number>;
};
// Hooks can be loaded in a separate copy of this module, so the state is process-wide.
const shared = globalThis as typeof globalThis & { __envoymeshTurns?: TurnState };
const { active, stoppedEarly, sessions, fetchSessions } = (shared.__envoymeshTurns ??= {
  active: new Map(),
  stoppedEarly: new Set(),
  sessions: new Map(),
  fetchSessions: new Map(),
});
const FETCHES_PER_TURN = 8;

/** Which EnvoyAI request a tool call belongs to; undefined when the session is unknown. */
export function turnForSession(ctx: { sessionKey?: string; agentId?: string }): string | undefined {
  const key = ctx.sessionKey?.trim().toLowerCase();
  if (!key) return undefined;
  const own = sessions.get(key);
  if (own) return own;
  const agentId = ctx.agentId ?? /^agent:([^:]+):/.exec(key)?.[1];
  if (agentId === RESTRICTED_AGENT_ID) return RESTRICTED_AGENT_ID;
  if (/(^|:)subagent:/.test(key)) {
    for (const [session, cid] of sessions) {
      if (session.startsWith(`agent:${agentId}:`)) return cid;
    }
  }
  return "background";
}

export function restrictedAgentId(cfg: OpenClawConfig): string {
  if (!cfg.agents?.list?.some((agent) => agent.id === RESTRICTED_AGENT_ID)) {
    throw new Error("EnvoyAI has no separate agent for this request. Restart EnvoyAI and try again.");
  }
  return RESTRICTED_AGENT_ID;
}

export function registerEnvoymeshToolGuard(api: OpenClawPluginApi): void {
  api.on("before_tool_call", (event, ctx) => {
    const agentId = ctx.agentId ?? /^agent:([^:]+):/.exec(ctx.sessionKey ?? "")?.[1];
    if (agentId !== RESTRICTED_AGENT_ID || RESTRICTED_TOOLS.has(event.toolName)) return;
    const key = ctx.sessionKey?.toLowerCase() ?? "";
    const fetches = fetchSessions.get(key);
    if (event.toolName === "web_fetch" && fetches !== undefined && fetches < FETCHES_PER_TURN) {
      fetchSessions.set(key, fetches + 1);
      return;
    }
    return { block: true, blockReason: "This tool isn't available for this request." };
  });
}

export function stopEnvoymeshTurn(correlationId: string): void {
  const controller = active.get(correlationId);
  if (controller) {
    controller.abort();
    return;
  }
  stoppedEarly.add(correlationId);
  setTimeout(() => stoppedEarly.delete(correlationId), 30_000).unref?.();
}

export function beginEnvoymeshTurn(account: ResolvedEnvoymeshAccount, msg: EnvoymeshInboundMessage, sessionKey = "") {
  const correlationId = msg.correlationId;
  const controller = new AbortController();
  const session = sessionKey.toLowerCase();
  if (correlationId) {
    active.set(correlationId, controller);
    if (session) sessions.set(session, correlationId);
    if (session && msg.webFetch) fetchSessions.set(session, 0);
    if (stoppedEarly.delete(correlationId)) controller.abort();
  }

  let lastSent = 0;
  let pending: { tool?: string; text?: string } | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let chain: Promise<unknown> = Promise.resolve();

  const send = (params: Record<string, unknown>) => {
    chain = chain
      .then(() =>
        executeBridgeMeshTool({
          bridgeUrl: account.bridgeUrl,
          bridgeSecret: account.bridgeSecret,
          toolName: "envoy.progress",
          params: { correlationId, ...params },
        }),
      )
      .catch(() => undefined);
  };
  const flush = () => {
    timer = undefined;
    if (!pending || controller.signal.aborted) return;
    lastSent = Date.now();
    send(pending);
    pending = undefined;
  };
  const report = (update: { tool?: string; text?: string }) => {
    pending = { ...pending, ...update };
    if (update.tool) {
      if (timer) clearTimeout(timer);
      flush();
    } else if (!timer) {
      timer = setTimeout(flush, Math.max(0, PROGRESS_INTERVAL_MS - (Date.now() - lastSent)));
    }
  };

  const replyOptions = {
    abortSignal: controller.signal,
    // Without a correlation id the node can't tell whose search this is.
    ...(msg.restricted && !correlationId ? { disableTools: true } : {}),
    ...(msg.progress && correlationId
      ? {
          suppressDefaultToolProgressMessages: true,
          onPartialReply: (payload: { text?: string }) => {
            if (payload.text) report({ text: payload.text.slice(-20_000) });
          },
          onToolStart: (payload: { name?: string; phase?: string; args?: Record<string, unknown> }) => {
            if (payload.phase && payload.phase !== "start") return;
            const inner = payload.args?.toolName;
            const tool = typeof inner === "string" ? inner : payload.name;
            if (tool) report({ tool });
          },
        }
      : {}),
  };

  return {
    replyOptions,
    aborted: () => controller.signal.aborted,
    async attach(paths: string[]): Promise<boolean> {
      if (!correlationId || msg.restricted || paths.length === 0) return false;
      send({ files: paths });
      const reply = (await chain) as { result?: { attached?: boolean } } | undefined;
      return reply?.result?.attached === true;
    },
    end() {
      if (timer) clearTimeout(timer);
      pending = undefined;
      if (correlationId) active.delete(correlationId);
      if (correlationId && sessions.get(session) === correlationId) {
        sessions.delete(session);
        fetchSessions.delete(session);
      }
    },
  };
}

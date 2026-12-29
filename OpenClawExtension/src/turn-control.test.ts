import { describe, expect, it } from "vitest";
import { beginEnvoymeshTurn, registerEnvoymeshToolGuard, turnForSession } from "./turn-control.js";
import type { EnvoymeshInboundMessage, ResolvedEnvoymeshAccount } from "./types.js";

const account = { bridgeUrl: "http://127.0.0.1:3031/bridge/send" } as ResolvedEnvoymeshAccount;
const msg = (extra: Partial<EnvoymeshInboundMessage>) =>
  ({ from: "envoy_a", fromOwnerId: "envoy:owner:a", fromName: "A", text: "hi", messageId: "m", ...extra }) as EnvoymeshInboundMessage;

describe("turn control", () => {
  it("attributes tool calls to the session's request", () => {
    const key = "agent:main:envoymesh:default:direct:a";
    const turn = beginEnvoymeshTurn(account, msg({ correlationId: "oc-ask-1" }), key);
    expect(turnForSession({ sessionKey: key })).toBe("oc-ask-1");
    expect(turnForSession({ sessionKey: "agent:main:subagent:x", agentId: "main" })).toBe("oc-ask-1");
    expect(turnForSession({ sessionKey: "agent:main:cron:y" })).toBe("background");
    expect(turnForSession({ sessionKey: "agent:guest:envoymesh:default:direct:b" })).toBe("guest");
    expect(turnForSession({})).toBeUndefined();
    turn.end();
    expect(turnForSession({ sessionKey: key })).toBe("background");
  });

  it("only allows web_fetch for flagged guest requests", () => {
    let guard!: (event: { toolName: string }, ctx: { sessionKey: string }) => unknown;
    registerEnvoymeshToolGuard({ on: (_: string, fn: typeof guard) => (guard = fn) } as never);
    const key = "agent:guest:envoymesh:default:direct:once-1";
    const plain = beginEnvoymeshTurn(account, msg({ correlationId: "oc-ask-2", restricted: true }), key);
    expect(guard({ toolName: "web_fetch" }, { sessionKey: key })).toMatchObject({ block: true });
    plain.end();
    const team = beginEnvoymeshTurn(account, msg({ correlationId: "oc-ask-3", restricted: true, webFetch: true }), key);
    expect(guard({ toolName: "web_fetch" }, { sessionKey: key })).toBeUndefined();
    expect(guard({ toolName: "exec" }, { sessionKey: key })).toMatchObject({ block: true });
    team.end();
    expect(guard({ toolName: "web_fetch" }, { sessionKey: key })).toMatchObject({ block: true });
  });
});

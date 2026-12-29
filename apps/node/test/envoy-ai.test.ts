import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { ApprovalQueue, createApprovalItem, ENVOY_AI_THREAD_KEY, envoyAiConversationThreadKey, type ChatMessage, type EnvoyAiProgress } from "@envoymesh/api";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { approvalPushBody, approvalStatus, approvalSummary, decideApproval, describeToolApproval, persistApprovalQueue, toolApprovalItem } from "../src/envoy-ai/approvals.js";
import { ConversationStore } from "../src/envoy-ai/conversations.js";
import { runEnvoyAiBridgeTool } from "../src/envoy-ai/bridge.js";
import { envoyAiCancelSignal, onEnvoyAiCancel, unlessEnvoyAiCancelled } from "../src/envoy-ai/cancel.js";
import { FileStore } from "../src/envoy-ai/files.js";
import { allowTeamWebFetch, envoyAiGatewayAgents, gatewayTurnFields, gatewayTurnFor, shouldRememberTurn } from "../src/envoy-ai/gateway.js";
import { envoyAiStoredKeys, removeEnvoyAiFiles } from "../src/envoy-ai/history.js";
import { failureOf, listMcpServers, removeMcpServer, saveMcpServer, type McpConfigStore } from "../src/envoy-ai/mcp.js";
import { nextCronTime, parseDelay, Scheduler } from "../src/envoy-ai/schedules.js";
import { EnvoyAiService } from "../src/envoy-ai/service.js";
import { ENVOY_AI_STOPPED, EnvoyAiTurn, sessionIdFor, withGatewayTurn } from "../src/envoy-ai/turn.js";
import { openClawWorkspaceDir } from "../src/openclaw-workspace.js";
import { createWebSearchTurn, WEB_SEARCH_BRIDGE_TOOL, type WebSearchTurn } from "../src/web-search/turn.js";

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "envoy-ai-test-"));
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
  rmSync(dir, { recursive: true, force: true });
});

function setup(opts: { profile?: string; ready?: boolean; ask?: (turn: EnvoyAiTurn) => Promise<string> } = {}) {
  const profile = opts.profile ?? "owner";
  const stored: Array<{ key: string; msg: ChatMessage }> = [];
  const progress: EnvoyAiProgress[] = [];
  const queue = new ApprovalQueue();
  const turns: EnvoyAiTurn[] = [];
  const deps = {
    getProfile: () => ({ owner: { ownerId: "envoy:owner:me" } }),
    getReachableMesh: () => ({ peerId: "envoy_me" }),
    getChatLogStore: () => ({}),
    getHumanProfileStore: () => ({ loadHumanProfile: async () => ({ displayName: "Me" }) }),
    getBridgeStatus: () => undefined,
    persistChatMessage: (key: string, msg: ChatMessage) => stored.push({ key, msg }),
    emitChatMessage: () => undefined,
    getCallerFamilyProfileId: () => profile,
    isCallerOwnerProfile: () => profile === "owner",
  };
  const ctx = {
    recordOwnerActivity: vi.fn(),
    ensureOpenClawReady: async () => opts.ready ?? true,
    beginOpenClawToolTracking: () => undefined,
    endOpenClawToolTracking: () => [],
    buildOpenClawTurnContext: async () => ({}),
    askOpenClaw: async (_: string, context: { webSearchTurn: WebSearchTurn }) => {
      const turn = gatewayTurnFor(context.webSearchTurn, { isOwner: profile === "owner", profileId: profile });
      turns.push(turn);
      return withGatewayTurn(turn, () => (opts.ask ? opts.ask(turn) : Promise.resolve("Hello")));
    },
    isEnvoyHarnessReady: () => false,
    askEnvoyHarness: vi.fn(async () => "harness"),
    askEnvoyHarnessSkill: vi.fn(async () => "skill"),
    signalOptIn: "disabled",
    getNodeManifest: () => undefined,
    persistEnvoyAiChatExchange: vi.fn(),
    recordEnvoyAiHumanOutgoing: vi.fn(),
    maybeIngestTerminalAssistantReply: vi.fn(),
    getRagService: () => ({}),
    getTaskStore: () => ({}),
    runDocumentAgentTurnCore: vi.fn(async () => ({ answer: "native", domain: "knowledge", intent: "knowledge", toolsUsed: [], approvalItems: [] })),
    getApprovalQueue: () => queue,
  };
  const clearThread = vi.fn(async () => undefined);
  const service = new EnvoyAiService({
    dir,
    deps: () => deps as never,
    state: {} as never,
    turnContext: () => ctx as never,
    approvals: () => queue,
    config: { load: async () => undefined, save: async () => undefined },
    emitProgress: (p) => progress.push(p),
    clearThread,
  });
  return { service, stored, progress, queue, turns, ctx, clearThread };
}

const ok = async () => ({ ok: true, toolName: "x", correlationId: "c", latencyMs: 0 });

describe("EnvoyAI isolation", () => {
  it("puts peer and family requests on the limited agent", () => {
    const peer = gatewayTurnFor(createWebSearchTurn(undefined, "peers"), { isOwner: true, contactId: "bob" });
    expect(gatewayTurnFields(peer)).toMatchObject({ restricted: true, session: expect.stringMatching(/^peer-/) });
    const family = gatewayTurnFor(createWebSearchTurn(), { isOwner: false, profileId: "kid" });
    expect(gatewayTurnFields(family)).toEqual({ restricted: true, session: sessionIdFor("kid", "") });
    expect(gatewayTurnFields(gatewayTurnFor(createWebSearchTurn(), { isOwner: true }))).toEqual({});
    const guest = envoyAiGatewayAgents(dir).find((a) => a.id === "guest") as { tools: { allow: string[] } };
    expect(guest.tools.allow).toEqual(["web_search", "web_fetch"]);
  });

  it("lets only peer team jobs read web pages", () => {
    const peer = createWebSearchTurn(undefined, "peers");
    gatewayTurnFor(peer, { isOwner: true });
    expect(allowTeamWebFetch(peer, true)).toBe(false);
    const team = { ...createWebSearchTurn(undefined, "peers"), teamJob: true };
    const turn = gatewayTurnFor(team, { isOwner: true });
    expect(allowTeamWebFetch(team, false)).toBe(false);
    expect(allowTeamWebFetch(team, true)).toBe(true);
    expect(gatewayTurnFields(turn)).toMatchObject({ restricted: true, webFetch: true, session: expect.stringMatching(/^once-/) });
  });

  it("only remembers the owner's own chats", () => {
    expect(shouldRememberTurn(createWebSearchTurn(), true)).toBe(true);
    expect(shouldRememberTurn(createWebSearchTurn(), false)).toBe(false);
    expect(shouldRememberTurn(createWebSearchTurn(undefined, "peers"), true)).toBe(false);
    expect(shouldRememberTurn(createWebSearchTurn(undefined, "background"), true)).toBe(false);
  });

  it("refuses owner tools during a restricted request", async () => {
    const { service } = setup();
    const turn = new EnvoyAiTurn("t");
    turn.restricted = true;
    await withGatewayTurn(turn, async () => {
      expect((await runEnvoyAiBridgeTool(service, "mesh.send_chat", {}, ok)).ok).toBe(false);
      expect((await runEnvoyAiBridgeTool(service, "envoy.schedule", { action: "list" }, ok)).ok).toBe(false);
      expect((await runEnvoyAiBridgeTool(service, WEB_SEARCH_BRIDGE_TOOL, {}, ok)).ok).toBe(true);
    });
  });

  it("keeps family members in their own thread and away from owner features", async () => {
    const { service, stored, turns, ctx } = setup({ profile: "kid" });
    await service.runTurn("hi");
    expect(turns[0]!.restricted).toBe(true);
    expect(new Set(stored.map((s) => s.key))).toEqual(new Set([envoyAiConversationThreadKey("kid", "")]));
    expect(ctx.recordOwnerActivity).not.toHaveBeenCalled();
    await expect(service.handle("listSchedules", {})).rejects.toThrow(/owner/);
    await expect(service.handle("listMcpServers", {})).rejects.toThrow(/owner/);
    await expect(service.handle("readFile", { id: "x" })).rejects.toThrow(/owner/);
  });

  it("never runs the owner's planner for a family member", async () => {
    const { service, ctx } = setup({ profile: "kid", ready: false });
    await expect(service.runTurn("hi")).rejects.toThrow(/isn't available/);
    expect(ctx.runDocumentAgentTurnCore).not.toHaveBeenCalled();
  });

  it("only exposes a profile's own threads", () => {
    expect(envoyAiStoredKeys("envoyai", "owner")).toEqual([ENVOY_AI_THREAD_KEY, "__envoy_ai__:owner"]);
    expect(envoyAiStoredKeys("envoyai", "kid")).toEqual(["__envoy_ai__:kid"]);
    expect(envoyAiStoredKeys("__envoy_ai__:owner#abc", "kid")).toEqual([]);
    expect(envoyAiStoredKeys("__envoy_ai__:kid#abc", "kid")).toEqual(["__envoy_ai__:kid#abc"]);
    expect(envoyAiStoredKeys("envoy:owner:bob", "owner")).toBeUndefined();
  });
});

describe("EnvoyAI turns", () => {
  it("stores conversations separately", async () => {
    const { service, stored, turns, clearThread } = setup();
    const convo = await service.handle("createConversation", {});
    await service.runTurn("Plan a trip", { conversationId: convo.id });
    const key = envoyAiConversationThreadKey("owner", convo.id);
    expect(stored.map((s) => s.key)).toEqual([key, key]);
    expect(turns[0]!.session).toBe(sessionIdFor("owner", convo.id));
    expect((await service.handle("listConversations", {}))[0]!.title).toBe("Plan a trip");
    await service.handle("addSchedule", { kind: "reminder", text: "x", cron: "0 8 * * *", conversationId: convo.id });
    await service.handle("deleteConversation", { id: convo.id });
    expect(clearThread).toHaveBeenCalledWith(key);
    expect(await service.handle("listSchedules", {})).toEqual([]);
    await expect(service.runTurn("again", { conversationId: convo.id })).rejects.toThrow(/no longer exists/);
  });

  it("keeps approvals and files with the reply", async () => {
    let env!: ReturnType<typeof setup>;
    env = setup({
      ask: async () => {
        const item = createApprovalItem("tool_call", "Send chat", "to bob", "{}");
        env.queue.add(item);
        const result = await runEnvoyAiBridgeTool(env.service, "mesh.send_chat", {}, async () => ({
          ...(await ok()), ok: false, approvalRequired: true, approvalItemId: item.id,
        }));
        expect(result.error).toMatch(/approval/);
        await runEnvoyAiBridgeTool(env.service, "envoy.document", { title: "Notes", format: "md", content: "# Hi" }, ok);
        return "Done";
      },
    });
    const reply = await env.service.runTurn("go");
    expect(reply.approvalItems).toHaveLength(1);
    expect(reply.files?.[0]?.name).toBe("Notes.md");
    const saved = env.stored.at(-1)!.msg.metadata.assistantTurn;
    expect(saved?.approvalItems?.[0]?.title).toBe("Send chat");
    expect(saved?.files).toHaveLength(1);
  });

  it("reports progress and stops a running reply", async () => {
    let env!: ReturnType<typeof setup>;
    env = setup({
      ask: (turn) => new Promise((_, fail) => {
        turn.correlationId = "cid";
        turn.abort = () => fail(new Error(ENVOY_AI_STOPPED));
        void (async () => {
          await runEnvoyAiBridgeTool(env.service, "envoy.progress", { correlationId: "cid", tool: "web_search" }, ok);
          await runEnvoyAiBridgeTool(env.service, "envoy.progress", { correlationId: "cid", text: "Half" }, ok);
          expect(await env.service.handle("stop", {})).toEqual({ stopped: true });
        })();
      }),
    });
    const reply = await env.service.runTurn("go", { humanMessageId: "m1" });
    expect(reply).toMatchObject({ stopped: true, answer: "Half" });
    expect(env.ctx.runDocumentAgentTurnCore).not.toHaveBeenCalled();
    expect(env.progress.map((p) => p.stage)).toEqual(["thinking", "searching", "writing", "done"]);
    expect(env.progress[0]!.turnId).toBe("m1");
    expect(env.stored.at(-1)!.msg.metadata.assistantTurn?.stopped).toBe(true);
  });

  it("stops the fallback planner too", async () => {
    const env = setup({ ready: false });
    env.ctx.runDocumentAgentTurnCore.mockImplementation(() => {
      queueMicrotask(() => void env.service.handle("stop", {}));
      return new Promise(() => undefined);
    });
    expect(await env.service.runTurn("go")).toMatchObject({ stopped: true, answer: "Stopped." });
  });

  it("cancels fallback work and refuses later steps", async () => {
    const env = setup({ ready: false });
    const cancel = vi.fn();
    let step!: () => Promise<string>;
    env.ctx.runDocumentAgentTurnCore.mockImplementation(() => {
      expect(envoyAiCancelSignal()?.aborted).toBe(false);
      onEnvoyAiCancel(cancel);
      step = unlessEnvoyAiCancelled(async () => "ran");
      queueMicrotask(() => void env.service.handle("stop", {}));
      return new Promise(() => undefined);
    });
    await env.service.runTurn("go");
    await vi.waitFor(() => expect(cancel).toHaveBeenCalled());
    await expect(step()).rejects.toThrow(/stopped/);
  });

  it("stops while context is still being gathered", async () => {
    const env = setup();
    env.ctx.buildOpenClawTurnContext = () => {
      queueMicrotask(() => void env.service.handle("stop", {}));
      return new Promise(() => undefined);
    };
    expect(await env.service.runTurn("go")).toMatchObject({ stopped: true });
    expect(env.turns).toHaveLength(0);
  });

  it("drops a reply whose conversation was deleted", async () => {
    let env!: ReturnType<typeof setup>;
    let fileId = "";
    env = setup({
      ask: async (turn) => {
        await runEnvoyAiBridgeTool(env.service, "envoy.document", { title: "A", format: "md", content: "x" }, ok);
        fileId = turn.files[0]!.id;
        await env.service.handle("deleteConversation", { id: turn.conversationId });
        throw new Error(ENVOY_AI_STOPPED);
      },
    });
    const convo = await env.service.handle("createConversation", {});
    await env.service.runTurn("go", { conversationId: convo.id });
    expect(env.stored).toHaveLength(1);
    await expect(env.service.files.read(fileId)).rejects.toThrow();
  });

  it("credits tool calls to the request that made them", async () => {
    const { service } = setup();
    const turn = new EnvoyAiTurn("t");
    turn.inChat = true;
    turn.correlationId = "oc-ask-1";
    const doc = { title: "A", format: "md", content: "x" };
    await withGatewayTurn(turn, async () => {
      expect((await runEnvoyAiBridgeTool(service, "envoy.document", doc, ok, "background")).ok).toBe(false);
      expect((await runEnvoyAiBridgeTool(service, "mesh.x", {}, ok, "oc-ask-0")).ok).toBe(false);
      expect((await runEnvoyAiBridgeTool(service, "mesh.x", {}, ok, "guest")).ok).toBe(false);
      expect((await runEnvoyAiBridgeTool(service, "envoy.document", doc, ok, "oc-ask-1")).ok).toBe(true);
    });
    expect(turn.files).toHaveLength(1);
  });

  it("keeps background work out of chat files and inline approvals", async () => {
    const { service } = setup();
    const turn = new EnvoyAiTurn("");
    await withGatewayTurn(turn, async () => {
      expect((await runEnvoyAiBridgeTool(service, "envoy.document", { title: "A", format: "md", content: "x" }, ok)).ok).toBe(false);
      const result = await runEnvoyAiBridgeTool(service, "mesh.x", {}, async () => ({
        ...(await ok()), ok: false, approvalRequired: true, approvalItemId: "a1",
      }));
      expect(result.error).toMatch(/approvals list/);
    });
    expect(turn.approvalIds).toEqual([]);
  });
});

describe("EnvoyAI approvals", () => {
  it("survive a restart until decided", () => {
    const first = new ApprovalQueue();
    persistApprovalQueue(first, dir);
    const item = createApprovalItem("tool_call", "t", "d", "{}");
    first.add(item);
    first.add({ ...createApprovalItem("tool_call", "old", "d", "{}"), expiresAt: new Date(0).toISOString() });
    const second = new ApprovalQueue();
    persistApprovalQueue(second, dir);
    expect(second.listPending().map((i) => i.id)).toEqual([item.id]);
    second.reject(item.id);
    const third = new ApprovalQueue();
    persistApprovalQueue(third, dir);
    expect(third.listPending()).toEqual([]);
  });

  it("describe actions in plain words", () => {
    expect(describeToolApproval("mesh.send_chat", { to: "bob" })).toEqual({ title: "Send chat", description: "To: bob" });
  });

  it("name the contact and keep every detail", async () => {
    const text = "x".repeat(500);
    const item = await toolApprovalItem("chat.send", { targetOwnerId: "envoy:owner:bob", text }, async () => [{ peerOwnerId: "envoy:owner:bob", displayName: "Bob" } as never]);
    expect(item.title).toBe("Send a message (Bob)");
    expect(approvalPushBody(item)).toBe("Send a message (Bob)");
    const summary = approvalSummary(item);
    expect(summary.draftContent).toBe("");
    expect(summary.tool).toEqual({ name: "chat.send", details: [{ key: "text", value: text }] });
    expect(describeToolApproval("mesh.notes_export_mcp", { relativePaths: ["a.md", "b.md"] }).description).toBe("Files: a.md, b.md");
  });

  it("remember decisions and keep failed approvals open", async () => {
    const queue = new ApprovalQueue();
    persistApprovalQueue(queue, dir);
    const item = createApprovalItem("tool_call", "t", "d", "{}");
    queue.add(item);
    const fail = await decideApproval(queue, item.id, true, async (id) => { queue.approve(id); return { ok: false, error: "down" }; });
    expect(fail).toEqual({ ok: false, status: "pending" });
    expect(await decideApproval(queue, item.id, true, async (id) => { queue.approve(id); return { ok: true }; })).toEqual({ ok: true, status: "approved" });
    const later = new ApprovalQueue();
    persistApprovalQueue(later, dir);
    expect(approvalStatus(later, item.id)).toBe("approved");
    expect(approvalStatus(later, "missing")).toBe("expired");
  });

  it("title conversations from the user's words", () => {
    const store = new ConversationStore(dir);
    const a = store.create("owner");
    store.touch("owner", a.id, "[correlationId=abc]\nPlan trip\n\nAttached files (on home node):\n--- file: map.pdf (application/pdf) ---");
    expect(store.get("owner", a.id).title).toBe("Plan trip");
    const b = store.create("owner");
    store.touch("owner", b.id, "Attached files (on home node):\n--- file: map.pdf (application/pdf) ---");
    expect(store.get("owner", b.id).title).toBe("map.pdf");
  });
});

describe("EnvoyAI schedules", () => {
  it("parses delays and cron times", () => {
    expect(parseDelay("1h30m")).toBe(90 * 60_000);
    expect(parseDelay("soon")).toBeUndefined();
    const next = nextCronTime("0 8 * * 1-5", new Date(2026, 11, 26, 9));
    expect([next.getDay(), next.getHours(), next.getMinutes()]).toEqual([1, 8, 0]);
    expect(() => nextCronTime("0 0 31 2 *", new Date())).toThrow();
  });

  it("runs due schedules once and keeps repeating ones", async () => {
    const run = vi.fn(async () => undefined);
    const now = new Date(2026, 11, 29, 7, 0);
    const scheduler = new Scheduler(dir, run);
    scheduler.add({ kind: "reminder", text: "water", at: new Date(2026, 11, 29, 7, 30).toISOString() }, now);
    scheduler.add({ kind: "task", text: "news", cron: "0 8 * * *" }, now);
    expect(() => scheduler.add({ kind: "task", text: "x", cron: "* * * * *" }, now)).toThrow(/5 minutes/);
    expect(() => scheduler.add({ kind: "task", text: "x", at: now.toISOString() }, now)).toThrow(/future/);
    const reloaded = new Scheduler(dir, run);
    await reloaded.tick(new Date(2026, 11, 29, 8, 0, 10));
    await reloaded.tick(new Date(2026, 11, 29, 8, 0, 20));
    expect(run).toHaveBeenCalledTimes(2);
    expect(reloaded.list().map((s) => s.text)).toEqual(["news"]);
  });

  it("posts reminders into the chat", async () => {
    const { service, stored } = setup();
    const added = await runEnvoyAiBridgeTool(service, "envoy.schedule", { action: "add", content: "stretch", time: "5m" }, ok);
    expect(added.ok).toBe(true);
    await service.schedules.tick(new Date(Date.now() + 6 * 60_000));
    expect(stored.map((s) => [s.key, s.msg.content.text])).toEqual([[ENVOY_AI_THREAD_KEY, "⏰ stretch"]]);
    expect(stored[0]!.msg.metadata.assistantTurn?.scheduled).toBe(true);
    expect(stored[0]!.msg.metadata.assistantTurn?.modelUsed).toBeUndefined();
    expect(await service.handle("listUnread", {})).toMatchObject([{ conversationId: "", text: "⏰ stretch" }]);
    expect(await service.handle("markSeen", { conversationId: "" })).toEqual([]);
  });

  it("edits a schedule in place", async () => {
    const { service } = setup();
    const at = new Date(Date.now() + 3_600_000).toISOString();
    const added = await service.handle("addSchedule", { kind: "reminder", text: "a", at });
    const edited = await service.handle("updateSchedule", { id: added.id, kind: "task", text: "b", at });
    expect(edited).toMatchObject({ id: added.id, kind: "task", text: "b", createdAt: added.createdAt });
    expect(service.schedules.list()).toHaveLength(1);
    await expect(service.handle("updateSchedule", { id: "nope", kind: "task", text: "b", at })).rejects.toThrow(/no longer/);
  });

  it("honors the start date and the client's time zone", () => {
    const scheduler = new Scheduler(dir, async () => undefined);
    const now = new Date("2026-12-29T00:00:00Z");
    const added = scheduler.add({ kind: "reminder", text: "x", cron: "0 8 * * *", at: "2027-01-04T00:00:00Z", timeZone: "Asia/Shanghai" }, now);
    expect(added.nextAt).toBe("2027-01-04T00:00:00.000Z");
    const offset = -new Date(now).getTimezoneOffset() === 330 ? 345 : 330;
    const phone = scheduler.add({ kind: "reminder", text: "y", cron: "0 8 * * *", utcOffsetMinutes: offset }, now);
    expect(new Date(Date.parse(phone.nextAt) + offset * 60_000).getUTCHours()).toBe(8);
  });

  it("doesn't let a long task hold up reminders", async () => {
    const seen: string[] = [];
    let finish!: () => void;
    const scheduler = new Scheduler(dir, async (s) => {
      seen.push(s.text);
      if (s.kind === "task") await new Promise<void>((done) => (finish = done));
    });
    const now = new Date(2026, 11, 29, 7, 0);
    const at = new Date(2026, 11, 29, 7, 1).toISOString();
    scheduler.add({ kind: "task", text: "slow", at }, now);
    scheduler.add({ kind: "reminder", text: "water", at: new Date(2026, 11, 29, 7, 3).toISOString() }, now);
    await scheduler.tick(new Date(2026, 11, 29, 7, 2));
    await scheduler.tick(new Date(2026, 11, 29, 7, 4));
    expect(seen).toEqual(["slow", "water"]);
    finish();
    await scheduler.idle();
  });
});

describe("EnvoyAI files", () => {
  it("exports every document format", async () => {
    const files = new FileStore(dir);
    const content = "# Plan\n\n- one\n- two\n\n| A | B |\n| --- | --- |\n| 1 | 2 |";
    for (const format of ["docx", "xlsx", "pptx", "pdf", "csv", "md", "html", "txt"]) {
      const file = await files.export({ title: "Plan", format, content }, async () => Buffer.from("%PDF"));
      expect(file.name).toBe(`Plan.${format}`);
      expect((await files.read(file.id)).contentBase64.length).toBeGreaterThan(0);
    }
    await expect(files.export({ title: "x", format: "exe", content }, async () => Buffer.alloc(0))).rejects.toThrow();
  });

  it("only imports files from EnvoyAI's own folders", async () => {
    const files = new FileStore(dir);
    const root = openClawWorkspaceDir(dir);
    mkdirSync(root, { recursive: true });
    writeFileSync(join(root, "a.txt"), "a");
    writeFileSync(join(dir, "secret.txt"), "s");
    symlinkSync(join(dir, "secret.txt"), join(root, "link.txt"));
    expect((await files.import("a.txt", [root]))?.name).toBe("a.txt");
    const media = "pic---5e127f7e-bd7a-4496-b1eb-e061530df23f.png";
    writeFileSync(join(root, media), "p");
    expect((await files.import(media, [root]))?.name).toBe("pic.png");
    expect((await files.save("song.mp3", "m")).mimeType).toBe("audio/mpeg");
    expect(await files.import(join(dir, "secret.txt"), [root])).toBeUndefined();
    expect(await files.import("link.txt", [root])).toBeUndefined();
    await expect(files.read("../x")).rejects.toThrow();
  });

  it("reads files in chunks and removes them with their messages", async () => {
    const files = new FileStore(dir);
    const data = Buffer.alloc(600 * 1024, 7);
    const file = await files.save("big.txt", data);
    const first = await files.read(file.id, 0, 10 * 1024 * 1024);
    expect(first.size).toBe(data.length);
    expect(Buffer.from(first.contentBase64, "base64")).toHaveLength(256 * 1024);
    const rest = await files.read(file.id, 512 * 1024);
    expect(Buffer.from(rest.contentBase64, "base64")).toHaveLength(88 * 1024);
    const store = { listThread: async () => [{ messageId: "m", metadata: { assistantTurn: { files: [file] } } }] };
    await removeEnvoyAiFiles(dir, store, "k", "other");
    await files.read(file.id, 0, 1);
    await removeEnvoyAiFiles(dir, store, "k");
    await expect(files.read(file.id)).rejects.toThrow();
  });
});

describe("EnvoyAI MCP settings", () => {
  it("saves servers without revealing tokens", async () => {
    let config: Record<string, unknown> = {};
    const store: McpConfigStore = { load: async () => config as never, save: async (c) => void (config = c as never) };
    const url = "http://127.0.0.1:9000/mcp";
    const saved = await saveMcpServer(store, { name: "docs", transport: "http", url, bearerToken: "s3cret" });
    expect(saved).toEqual([{ name: "docs", transport: "http", url, hasToken: true }]);
    expect((await saveMcpServer(store, { name: "docs", transport: "http", url }))[0]!.hasToken).toBe(true);
    expect((await saveMcpServer(store, { name: "docs", transport: "http", url: `${url}2` }))[0]!.hasToken).toBeUndefined();
    await expect(saveMcpServer(store, { name: "far", transport: "http", url: "https://example.com/mcp" })).rejects.toThrow(/remote/);
    expect(await listMcpServers(store)).toHaveLength(1);
    expect(await removeMcpServer(store, "docs")).toEqual([]);
  });

  it("keeps environment variable values private", async () => {
    let config: Record<string, any> = {};
    const store: McpConfigStore = { load: async () => config as never, save: async (c) => void (config = c as never) };
    const base = { name: "local", transport: "stdio" as const, command: "npx" };
    expect(await saveMcpServer(store, { ...base, env: { API_KEY: "s3cret" } })).toEqual([{ ...base, envKeys: ["API_KEY"] }]);
    await saveMcpServer(store, { ...base, env: { API_KEY: null, MODE: "x" } });
    expect(config.mcpConsumers[0].env).toEqual({ API_KEY: "s3cret", MODE: "x" });
    await saveMcpServer(store, { ...base, env: {} });
    expect(config.mcpConsumers[0].env).toBeUndefined();
    await expect(saveMcpServer(store, { ...base, env: { "bad key": "x" } })).rejects.toThrow();
    expect(failureOf("spawn npx ENOENT")).toBe("notFound");
    expect(failureOf("HTTP 401 Unauthorized")).toBe("auth");
  });
});

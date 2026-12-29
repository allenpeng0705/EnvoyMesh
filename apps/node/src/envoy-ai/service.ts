import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import {
  ENVOY_AI_THREAD_KEY,
  OWNER_FAMILY_PROFILE_ID,
  envoyAiConversationThreadKey,
  stripModelThinking,
  type ApprovalQueue,
  type EnvoyAiAction,
  type EnvoyAiActions,
  type EnvoyAiProgress,
  type EnvoyAiSchedule,
  type EnvoyAiUnread,
  type OwnerAgentTurnResult,
  type RunOwnerAgentTurnOptions,
} from "@envoymesh/api";

import { ensureOasisWorkspaceCwd, executeMeshOasisTool } from "../mesh-oasis-tools.js";
import { runOwnerAgentTurnViaRuntime, type RunOwnerAgentTurnContext } from "../node-service-handlers-run-owner-agent-turn.js";
import {
  askOpenClawViaRuntime,
  persistEnvoyAiChatExchangeViaRuntime,
  recordEnvoyAiHumanOutgoingViaRuntime,
  type OpenClawRuntimeDeps,
  type OpenClawRuntimeState,
} from "../node-service-openclaw-runtime.js";
import { openClawGatewayStateDir, openClawWorkspaceDir } from "../openclaw-workspace.js";
import { appendWebSources, createWebSearchTurn, type WebSearchTurn } from "../web-search/turn.js";
import { approvalStatus, approvalSummary, decideApproval } from "./approvals.js";
import { withEnvoyAiCancel } from "./cancel.js";
import { ConversationStore } from "./conversations.js";
import { FileStore } from "./files.js";
import { listMcpServers, removeMcpServer, saveMcpServer, testMcpServer, type McpConfigStore } from "./mcp.js";
import { Scheduler } from "./schedules.js";
import { JsonFile } from "./store.js";
import { ENVOY_AI_STOPPED, EnvoyAiTurn, envoyAiProgressOf, stopEnvoyAiTurn, trackEnvoyAiTurn } from "./turn.js";

export interface EnvoyAiHost {
  dir: string;
  deps(): OpenClawRuntimeDeps;
  state: OpenClawRuntimeState;
  turnContext(): RunOwnerAgentTurnContext;
  approvals(): ApprovalQueue | null | undefined;
  config: McpConfigStore;
  emitProgress(progress: EnvoyAiProgress): void;
  clearThread(threadKey: string): Promise<unknown>;
  decide?(id: string, approve: boolean): Promise<{ ok: boolean; error?: string }>;
}

const OWNER_ACTIONS = new Set<EnvoyAiAction>([
  "listSchedules", "addSchedule", "updateSchedule", "removeSchedule", "readFile", "openFile",
  "listUnread", "markSeen", "listApprovals", "approvalStates", "decideApproval",
  "listMcpServers", "saveMcpServer", "removeMcpServer", "testMcpServer",
]);

export function envoyAiThreadFor(profileId: string, conversationId = ""): string {
  if (!conversationId && profileId === OWNER_FAMILY_PROFILE_ID) return ENVOY_AI_THREAD_KEY;
  return envoyAiConversationThreadKey(profileId, conversationId);
}

function guarded(deps: OpenClawRuntimeDeps, dropped: () => boolean): OpenClawRuntimeDeps {
  return {
    ...deps,
    persistChatMessage: (key, msg) => { if (!dropped()) deps.persistChatMessage(key, msg); },
    emitChatMessage: (msg) => { if (!dropped()) deps.emitChatMessage(msg); },
  };
}

export class EnvoyAiService {
  readonly conversations: ConversationStore;
  readonly files: FileStore;
  readonly schedules: Scheduler;
  private readonly unread: JsonFile<EnvoyAiUnread[]>;

  constructor(private readonly host: EnvoyAiHost) {
    this.conversations = new ConversationStore(host.dir);
    this.files = new FileStore(host.dir);
    this.unread = new JsonFile(host.dir, "unread.json", () => []);
    this.schedules = new Scheduler(host.dir, (schedule) => this.runSchedule(schedule), () => {
      const deps = host.deps();
      return Boolean(deps.getProfile() && deps.getReachableMesh() && deps.getChatLogStore());
    });
  }

  private caller(): { profileId: string; isOwner: boolean; deps: OpenClawRuntimeDeps } {
    const deps = this.host.deps();
    const isOwner = deps.isCallerOwnerProfile?.() ?? true;
    const profileId = isOwner ? OWNER_FAMILY_PROFILE_ID : deps.getCallerFamilyProfileId?.() || "family";
    return { profileId, isOwner, deps };
  }

  async runTurn(message: string, options?: RunOwnerAgentTurnOptions, legacy = false): Promise<OwnerAgentTurnResult> {
    const { profileId, isOwner, deps } = this.caller();
    const conversationId = options?.conversationId?.trim() ?? "";
    if (conversationId) this.conversations.touch(profileId, conversationId, message);
    const threadKey = envoyAiThreadFor(profileId, conversationId);
    const turnId = options?.humanMessageId?.trim() || randomUUID();
    const turn = new EnvoyAiTurn(turnId, profileId, conversationId, (p) => this.host.emitProgress(p));
    turn.restricted = !isOwner;
    turn.inChat = true;
    const chat = guarded(deps, () => turn.discarded);
    const base = this.host.turnContext();
    const stopped = (): OwnerAgentTurnResult => ({
      answer: turn.text.trim() || "Stopped.",
      domain: "knowledge",
      intent: "knowledge",
      toolsUsed: [],
      approvalItems: [],
      modelUsed: "openclaw",
      stopped: true,
    });
    const cancellable = <T>(run: () => Promise<T>): Promise<T> =>
      turn.untilStopped(() => withEnvoyAiCancel(turn.controller.signal, run));
    const harness = (run: () => Promise<string>): Promise<string> =>
      isOwner && !conversationId ? cancellable(run) : Promise.reject(new Error("Envoy Harness isn't used for this conversation"));
    let result: OwnerAgentTurnResult | undefined;
    const ctx: RunOwnerAgentTurnContext = {
      ...base,
      recordEnvoyAiHumanOutgoing: (text, id) => recordEnvoyAiHumanOutgoingViaRuntime(chat, text, id, threadKey),
      buildOpenClawTurnContext: () => turn.untilStopped(() => base.buildOpenClawTurnContext()),
      isEnvoyHarnessReady: () => isOwner && !conversationId && base.isEnvoyHarnessReady(),
      signalOptIn: isOwner && !conversationId ? base.signalOptIn : "disabled",
      askEnvoyHarness: (text, opts) => harness(() => base.askEnvoyHarness(text, opts)),
      askEnvoyHarnessSkill: (text, skill, opts) => harness(() => base.askEnvoyHarnessSkill(text, skill, opts)),
      recordOwnerActivity: () => {
        if (isOwner) base.recordOwnerActivity();
      },
      maybeIngestTerminalAssistantReply: (sessionId, answer) => {
        if (isOwner && !turn.stopped) base.maybeIngestTerminalAssistantReply(sessionId, answer);
      },
      ensureOpenClawReady: async () => !turn.stopped && (await turn.untilStopped(() => base.ensureOpenClawReady()).catch((e) => {
        if (turn.stopped) return false;
        throw e;
      })),
      askOpenClaw: (text, context) => {
        const search = (context as { webSearchTurn?: WebSearchTurn }).webSearchTurn;
        if (search) search.envoyAi = turn;
        return base.askOpenClaw(text, context);
      },
      getScriptedTutorState: base.getScriptedTutorState && (async () => {
        if (turn.stopped) throw new Error(ENVOY_AI_STOPPED);
        return base.getScriptedTutorState!();
      }),
      getRagService: () => (turn.stopped || !isOwner ? true : base.getRagService()),
      getTaskStore: () => (turn.stopped || !isOwner ? true : base.getTaskStore()),
      runDocumentAgentTurnCore: async (text) => {
        if (turn.stopped) return stopped();
        if (!isOwner) throw new Error("EnvoyAI isn't available right now. Try again in a moment.");
        try {
          return await cancellable(() => base.runDocumentAgentTurnCore(text));
        } catch (error) {
          if (turn.stopped) return stopped();
          throw error;
        }
      },
      persistEnvoyAiChatExchange: async (text, answer, id) => {
        result = this.decorate(turn, turn.stopped && !answer.stopped ? stopped() : answer, isOwner);
        if (legacy && result.webSources?.length) result.answer = appendWebSources(result.answer, result.webSources);
        await persistEnvoyAiChatExchangeViaRuntime(chat, text, result, id, threadKey);
        if (turn.discarded) await this.files.remove(turn.files.map((f) => f.id));
      },
    };
    const release = trackEnvoyAiTurn(turn);
    turn.progress("thinking");
    try {
      const answer = await runOwnerAgentTurnViaRuntime(ctx, message, { ...options, humanMessageId: turnId });
      return result ?? answer;
    } finally {
      release();
      turn.finish();
    }
  }

  private decorate(turn: EnvoyAiTurn, answer: OwnerAgentTurnResult, isOwner: boolean): OwnerAgentTurnResult {
    const queue = this.host.approvals();
    const added = isOwner && queue
      ? turn.approvalIds.flatMap((id) => {
          const item = queue.get(id);
          return item?.status === "pending" ? [approvalSummary(item)] : [];
        })
      : [];
    const earlier = (answer.approvalItems ?? []).map((a) => {
      const item = a.actionType === "tool_call" ? queue?.get(a.id) : undefined;
      return item ? approvalSummary(item) : a;
    });
    const approvalItems = [...earlier, ...added.filter((a) => !earlier.some((b) => b.id === a.id))];
    return {
      ...answer,
      approvalItems,
      ...(added.length ? { pendingApproval: true } : {}),
      ...(turn.files.length ? { files: turn.files } : {}),
    };
  }

  async handle<A extends EnvoyAiAction>(action: A, raw: unknown): Promise<EnvoyAiActions[A]["result"]> {
    const { profileId, isOwner } = this.caller();
    if (OWNER_ACTIONS.has(action) && !isOwner) throw new Error("Only the owner of this home can do that.");
    const p = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const str = (key: string) => (typeof p[key] === "string" ? (p[key] as string) : "");
    const out = async (): Promise<unknown> => {
      switch (action) {
        case "stop":
          return { stopped: stopEnvoyAiTurn(profileId, str("conversationId")) };
        case "listConversations":
          return this.conversations.list(profileId);
        case "createConversation":
          return this.conversations.create(profileId, str("title"));
        case "renameConversation":
          return this.conversations.rename(profileId, str("id"), str("title"));
        case "deleteConversation": {
          const id = str("id");
          this.conversations.get(profileId, id);
          stopEnvoyAiTurn(profileId, id, true);
          this.conversations.remove(profileId, id);
          if (isOwner) {
            this.schedules.removeConversation(id);
            this.markSeen(id);
          }
          await this.host.clearThread(envoyAiThreadFor(profileId, id));
          return { ok: true };
        }
        case "listSchedules":
          return this.schedules.list();
        case "addSchedule":
        case "updateSchedule": {
          const conversationId = str("conversationId");
          if (conversationId) this.conversations.get(profileId, conversationId);
          const input = { kind: p.kind, text: p.text, at: p.at, cron: p.cron, timeZone: p.timeZone, utcOffsetMinutes: p.utcOffsetMinutes, conversationId };
          return action === "addSchedule" ? this.schedules.add(input) : this.schedules.update(str("id"), input);
        }
        case "listUnread":
          return this.unread.get();
        case "markSeen":
          return this.markSeen(str("conversationId"));
        case "listApprovals":
          return (this.host.approvals()?.listPending() ?? []).filter((i) => approvalStatus(this.host.approvals(), i.id) === "pending").map(approvalSummary);
        case "approvalStates": {
          const ids = Array.isArray(p.ids) ? p.ids.filter((id): id is string => typeof id === "string").slice(0, 500) : [];
          return Object.fromEntries(ids.map((id) => [id, approvalStatus(this.host.approvals(), id)]));
        }
        case "decideApproval":
          return decideApproval(this.host.approvals(), str("id"), p.approve === true, (id, approve) =>
            this.host.decide ? this.host.decide(id, approve) : Promise.resolve({ ok: false, error: "unavailable" }));
        case "progress":
          return envoyAiProgressOf(profileId, str("conversationId"));
        case "removeSchedule":
          return { ok: this.schedules.remove(str("id")) };
        case "readFile":
          return this.files.read(str("id"), typeof p.offset === "number" ? p.offset : undefined, typeof p.length === "number" ? p.length : undefined);
        case "openFile":
          return this.files.open(str("id"));
        case "listMcpServers":
          return listMcpServers(this.host.config);
        case "saveMcpServer":
          return saveMcpServer(this.host.config, p as never);
        case "removeMcpServer":
          return removeMcpServer(this.host.config, str("name"));
        case "testMcpServer":
          return testMcpServer(this.host.config, str("name"));
        default:
          throw new Error("EnvoyAI doesn't support that action.");
      }
    };
    return (await out()) as EnvoyAiActions[A]["result"];
  }

  private markSeen(conversationId: string): EnvoyAiUnread[] {
    const list = this.unread.get();
    const next = list.filter((u) => u.conversationId !== conversationId);
    if (next.length !== list.length) this.unread.set(next);
    return next;
  }

  fileRoots(): string[] {
    const dir = resolve(this.host.dir);
    const roots = [openClawWorkspaceDir(dir), resolve(openClawGatewayStateDir(dir), "media")];
    try {
      roots.push(ensureOasisWorkspaceCwd());
    } catch {
      /* Oasis isn't set up */
    }
    return roots;
  }

  async printPdf(html: string): Promise<Buffer> {
    const printed = await executeMeshOasisTool("mesh.print", { html, format: "pdf" });
    const path = (printed.result as { outputPath?: string } | undefined)?.outputPath;
    if (!printed.ok || !path) throw new Error("Couldn't create the PDF. Try a Word document instead.");
    return readFile(resolve(ensureOasisWorkspaceCwd(), path));
  }

  private async runSchedule(schedule: EnvoyAiSchedule): Promise<void> {
    const deps = guarded(this.host.deps(), () => gone());
    const threadKey = envoyAiThreadFor(OWNER_FAMILY_PROFILE_ID, schedule.conversationId);
    const gone = () => Boolean(schedule.conversationId) &&
      !this.conversations.list(OWNER_FAMILY_PROFILE_ID).some((c) => c.id === schedule.conversationId);
    if (gone()) return;
    const post = async (result: OwnerAgentTurnResult) => {
      const conversationId = schedule.conversationId;
      if (!gone()) {
        const entry = { conversationId, text: result.answer.slice(0, 200), at: new Date().toISOString() };
        this.unread.set([entry, ...this.unread.get().filter((u) => u.conversationId !== conversationId)]);
      }
      await persistEnvoyAiChatExchangeViaRuntime(deps, "", result, undefined, threadKey);
    };
    const base = (): Omit<OwnerAgentTurnResult, "answer"> => ({ domain: "knowledge", intent: "knowledge", toolsUsed: [], approvalItems: [], modelUsed: "openclaw", scheduled: true });
    if (schedule.kind === "reminder") {
      await post({ ...base(), modelUsed: undefined, answer: `⏰ ${schedule.text}` });
      return;
    }
    const search = createWebSearchTurn(undefined, "background");
    const turn = new EnvoyAiTurn(randomUUID(), OWNER_FAMILY_PROFILE_ID, schedule.conversationId);
    turn.session = `task-${schedule.id}`;
    turn.inChat = true;
    search.envoyAi = turn;
    const release = trackEnvoyAiTurn(turn);
    try {
      const answer = stripModelThinking(await askOpenClawViaRuntime(
        this.host.state,
        deps,
        `Scheduled task from the owner:\n${schedule.text}`,
        { webSearchTurn: search },
      ));
      await post(this.decorate(turn, {
        ...base(),
        answer: `🗓️ ${answer}`,
        ...(search.sources.length ? { webSources: search.sources } : {}),
      }, true));
    } catch (error) {
      console.warn("[envoy-ai] scheduled task failed:", error instanceof Error ? error.message : error);
      await post({ ...base(), answer: `🗓️ I couldn't finish this scheduled task: ${schedule.text}` });
    } finally {
      release();
      if (gone()) await this.files.remove(turn.files.map((f) => f.id));
    }
  }
}

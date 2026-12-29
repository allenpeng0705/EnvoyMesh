import { randomUUID } from "node:crypto";

import type { ToolResult } from "../tool-registry.js";
import { WEB_SEARCH_BRIDGE_TOOL } from "../web-search/turn.js";
import { RESTRICTED_AGENT_ID } from "./gateway.js";
import { parseDelay } from "./schedules.js";
import type { EnvoyAiService } from "./service.js";
import { currentEnvoyAiTurn, findEnvoyAiTurn, stageForTool } from "./turn.js";

type Params = Record<string, unknown>;

function done(toolName: string, outcome: { ok: boolean; result?: unknown; error?: string }): ToolResult {
  return { ...outcome, toolName, correlationId: randomUUID(), latencyMs: 0 };
}

const str = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** Runs a bridge tool call with EnvoyAI's turn rules, schedules and files. */
export async function runEnvoyAiBridgeTool(
  service: EnvoyAiService,
  toolName: string,
  params: Params,
  next: () => Promise<ToolResult>,
  caller?: string,
): Promise<ToolResult> {
  if (toolName === "envoy.progress") {
    const turn = findEnvoyAiTurn(str(params.correlationId));
    let attached = false;
    if (turn && !turn.stopped) {
      if (Array.isArray(params.files) && !turn.restricted && turn.inChat) {
        for (const path of params.files.slice(0, 10)) {
          const file = typeof path === "string" ? await service.files.import(path, service.fileRoots()) : undefined;
          if (!file) continue;
          attached = true;
          if (!turn.files.some((f) => f.name === file.name && f.size === file.size)) turn.files.push(file);
          else await service.files.remove([file.id]);
        }
      }
      const tool = str(params.tool);
      if (tool) turn.progress(stageForTool(tool));
      else if (typeof params.text === "string") turn.progress("writing", params.text);
    }
    return done(toolName, { ok: true, result: { attached } });
  }

  const turn = caller === undefined ? currentEnvoyAiTurn() : findEnvoyAiTurn(caller);
  if (turn?.stopped) return done(toolName, { ok: false, error: "The owner stopped this reply." });
  if ((turn?.restricted || caller === RESTRICTED_AGENT_ID) && toolName !== WEB_SEARCH_BRIDGE_TOOL) {
    return done(toolName, { ok: false, error: "This tool isn't available for this request." });
  }
  if (caller?.startsWith("oc-ask-") && !turn) {
    return done(toolName, { ok: false, error: "This reply has already ended." });
  }
  const chat = turn?.inChat ? turn : undefined;
  if (!chat && (toolName === "envoy.document" || toolName === "envoy.attach")) {
    return done(toolName, { ok: false, error: "Files can only be attached in an EnvoyAI chat. Put the content in your reply instead." });
  }

  try {
    if (toolName === "envoy.schedule") return done(toolName, { ok: true, result: schedule(service, params, turn?.conversationId ?? "") });
    if (toolName === "envoy.document") {
      const file = await service.files.export(
        { title: str(params.title), format: str(params.format), content: typeof params.content === "string" ? params.content : "" },
        (html) => service.printPdf(html),
      );
      chat!.files.push(file);
      return done(toolName, { ok: true, result: { name: file.name, attached: true, note: "The file is attached to your reply." } });
    }
    if (toolName === "envoy.attach") {
      const file = await service.files.import(str(params.path), service.fileRoots());
      if (!file) return done(toolName, { ok: false, error: "Only files inside the EnvoyAI workspace can be attached." });
      chat!.files.push(file);
      return done(toolName, { ok: true, result: { name: file.name, attached: true } });
    }
  } catch (error) {
    return done(toolName, { ok: false, error: error instanceof Error ? error.message : String(error) });
  }

  const result = await next();
  if (!chat) {
    if (result.approvalRequired && result.approvalItemId) {
      return { ...result, error: "This needs the owner's approval. It's waiting in their approvals list. Don't retry it." };
    }
    return result;
  }
  if (result.approvalRequired && result.approvalItemId) {
    chat.approvalIds.push(result.approvalItemId);
    return {
      ...result,
      error: "This needs the owner's approval. It is shown in the chat for them to approve or reject. Don't retry it; tell the owner it's waiting for their OK.",
    };
  }
  if (result.ok && (toolName === "mesh.print" || toolName === "mesh.browser")) {
    const path = (result.result as { outputPath?: unknown } | undefined)?.outputPath;
    const file = typeof path === "string" ? await service.files.import(path, service.fileRoots()) : undefined;
    if (file) chat.files.push(file);
  }
  return result;
}

function schedule(service: EnvoyAiService, params: Params, conversationId: string): unknown {
  const action = str(params.action);
  if (action === "list") return { schedules: service.schedules.list() };
  if (action === "remove") {
    if (!service.schedules.remove(str(params.jobId))) throw new Error("No schedule has that id.");
    return { removed: true };
  }
  if (action !== "add") throw new Error("Use action add, list or remove.");
  const time = str(params.time);
  const delay = parseDelay(time);
  const cron = time.split(/\s+/).length === 5 ? time : undefined;
  const at = delay !== undefined ? new Date(Date.now() + delay).toISOString() : time;
  const created = service.schedules.add({
    kind: params.kind === "task" ? "task" : "reminder",
    text: params.content,
    ...(cron ? { cron } : { at }),
    conversationId,
  });
  return { id: created.id, kind: created.kind, nextAt: new Date(created.nextAt).toString(), repeats: created.cron ?? null };
}

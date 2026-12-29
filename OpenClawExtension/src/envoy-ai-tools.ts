import type { OpenClawPluginApi } from "openclaw/plugin-sdk/core";
import { Type } from "typebox";
import { listAccountIds, resolveAccount } from "./accounts.js";
import { executeBridgeMeshTool } from "./bridge-client.js";
import { turnForSession } from "./turn-control.js";
import type { ResolvedEnvoymeshAccount } from "./types.js";

export type EnvoyAiToolSession = { sessionKey?: string; agentId?: string };

export function envoymeshBridgeAccount(api: OpenClawPluginApi): ResolvedEnvoymeshAccount | undefined {
  const cfg = api.config;
  const id = cfg ? listAccountIds(cfg)[0] : undefined;
  if (!cfg || !id) return undefined;
  const account = resolveAccount(cfg, id);
  return account.enabled && account.bridgeUrl.trim() ? account : undefined;
}

export async function callEnvoyAi(account: ResolvedEnvoymeshAccount, toolName: string, params: unknown, session: EnvoyAiToolSession = {}) {
  try {
    const reply = (await executeBridgeMeshTool({
      bridgeUrl: account.bridgeUrl,
      bridgeSecret: account.bridgeSecret,
      toolName,
      params: (params ?? {}) as Record<string, unknown>,
      turn: turnForSession(session),
    })) as { result?: unknown };
    const details = { ok: true, ...(reply?.result as object) };
    return { content: [{ type: "text" as const, text: JSON.stringify(details, null, 2) }], details };
  } catch (error) {
    const details = { ok: false, error: error instanceof Error ? error.message : String(error) };
    return { content: [{ type: "text" as const, text: JSON.stringify(details) }], details };
  }
}

export function registerEnvoyAiTools(api: OpenClawPluginApi): void {
  const account = envoymeshBridgeAccount(api);
  if (!account) return;

  api.registerTool(
    (ctx) => ({
      name: "envoymesh_create_document",
      label: "Create Document",
      description:
        "Create a Word, Excel, PowerPoint, PDF, CSV, Markdown, HTML or text file from Markdown and attach it to your reply. " +
        "Use Markdown tables for spreadsheets and one heading per slide for presentations.",
      parameters: Type.Object({
        title: Type.String({ description: "File name without extension" }),
        format: Type.String({ description: "One of docx, xlsx, pptx, pdf, csv, md, html, txt" }),
        content: Type.String({ description: "Document content in Markdown" }),
      }),
      async execute(_id, params) {
        return await callEnvoyAi(account, "envoy.document", params, ctx);
      },
    }),
    { name: "envoymesh_create_document" },
  );

  api.registerTool(
    (ctx) => ({
      name: "envoymesh_attach_file",
      label: "Attach File",
      description: "Attach a file from the EnvoyAI workspace to your reply so the owner can open it.",
      parameters: Type.Object({
        path: Type.String({ description: "Path of a file inside the workspace" }),
      }),
      async execute(_id, params) {
        return await callEnvoyAi(account, "envoy.attach", params, ctx);
      },
    }),
    { name: "envoymesh_attach_file" },
  );
}

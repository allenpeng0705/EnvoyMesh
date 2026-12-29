import {
  createApprovalItem,
  type ApprovalItem,
  type ApprovalQueue,
  type BondRecord,
  type EnvoyAiApprovalStatus,
  type OwnerAgentApprovalSummary,
} from "@envoymesh/api";

import { JsonFile } from "./store.js";

const MAX_DECISIONS = 1000;
const MAX_DETAIL = 4000;

type Decisions = Record<string, "approved" | "rejected">;
const decisionStores = new WeakMap<ApprovalQueue, JsonFile<Decisions>>();

/** Restores pending approvals saved before a restart and keeps saving them. */
export function persistApprovalQueue(queue: ApprovalQueue, dir: string): void {
  const file = new JsonFile<ApprovalItem[]>(dir, "approvals.json", () => []);
  const decisions = new JsonFile<Decisions>(dir, "approval-decisions.json", () => ({}));
  decisionStores.set(queue, decisions);
  const saved = file.get();
  const now = Date.now();
  for (const item of Array.isArray(saved) ? saved : []) {
    if (item?.status !== "pending" || typeof item.id !== "string" || !item.context) continue;
    if (item.expiresAt && Date.parse(item.expiresAt) <= now) continue;
    queue.add(item);
  }
  queue.onChange(() => {
    try {
      file.set(queue.listPending());
      const known = decisions.get();
      const next = { ...known };
      let changed = false;
      for (const item of queue.listAll()) {
        const status = item.status === "approved" || item.status === "rejected" ? item.status : undefined;
        if (next[item.id] === status) continue;
        changed = true;
        delete next[item.id];
        if (status) next[item.id] = status;
      }
      if (changed) decisions.set(Object.fromEntries(Object.entries(next).slice(-MAX_DECISIONS)));
    } catch (error) {
      console.warn("[envoy-ai] couldn't save pending approvals:", error instanceof Error ? error.message : error);
    }
  });
}

export function approvalStatus(queue: ApprovalQueue | null | undefined, id: string): EnvoyAiApprovalStatus {
  const item = queue?.get(id);
  if (item?.status === "pending") {
    return item.expiresAt && Date.parse(item.expiresAt) <= Date.now() ? "expired" : "pending";
  }
  if (item?.status === "approved" || item?.status === "rejected") return item.status;
  return (queue && decisionStores.get(queue)?.get()[id]) || "expired";
}

/** Approves or rejects; a failed approval goes back to waiting so the owner can retry. */
export async function decideApproval(
  queue: ApprovalQueue | null | undefined,
  id: string,
  approve: boolean,
  run: (id: string, approve: boolean) => Promise<{ ok: boolean; error?: string }>,
): Promise<{ ok: boolean; status: EnvoyAiApprovalStatus }> {
  const item = queue?.get(id);
  if (!queue || !item || approvalStatus(queue, id) !== "pending") return { ok: false, status: approvalStatus(queue, id) };
  let error: string | undefined;
  try {
    const result = await run(id, approve);
    if (result.ok) return { ok: true, status: approve ? "approved" : "rejected" };
    error = result.error ?? "unknown";
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  console.warn(`[envoy-ai] approval ${id} failed:`, error);
  if (queue.get(id)?.status === "approved") queue.update(id, { status: "pending", resolution: undefined, resolvedAt: undefined, resolvedBy: undefined });
  return { ok: false, status: approvalStatus(queue, id) };
}

export function approvalSummary(item: ApprovalItem): OwnerAgentApprovalSummary {
  const meta = item.actionType === "tool_call" ? item.context.metadata : undefined;
  const toolName = typeof meta?.toolName === "string" ? meta.toolName : undefined;
  const params = meta?.params && typeof meta.params === "object" ? (meta.params as Record<string, unknown>) : {};
  return {
    id: item.id,
    actionType: item.actionType,
    title: item.title,
    description: item.description,
    draftContent: item.actionType === "tool_call" ? "" : item.draftContent,
    contactOwnerId: item.context.contactOwnerId,
    contactDisplayName: item.context.contactDisplayName,
    priority: item.priority,
    requestedAt: item.requestedAt,
    ...(toolName ? { tool: { name: toolName, details: toolDetails(params, Boolean(item.context.contactDisplayName)) } } : {}),
  };
}

const TITLES: Record<string, string> = {
  "chat.send": "Send a message",
  "share.send": "Share a file",
  "mesh.notes_create": "Create a note",
  "mesh.notes_export_obsidian": "Export notes to Obsidian",
  "mesh.notes_export_mcp": "Send notes to a connected tool",
  "mesh.library_export_ipfs": "Publish a file to IPFS",
  "mesh.revoke-external-agent": "Remove an agent's access",
  "mesh.task.cancel": "Cancel a task",
  "mesh.intro.run_autopilot": "Look for new friends",
};

const LABELS: Record<string, string> = {
  targetOwnerId: "To",
  text: "Message",
  path: "File",
  filename: "File",
  content: "Content",
  subfolder: "Folder",
  sensitivity: "Who can see it",
  relativePaths: "Files",
  exportToObsidian: "Also export to Obsidian",
  exportToMcp: "Also send to a connected tool",
  targetRootLabel: "Destination",
  reason: "Reason",
  notes: "Note",
  maxResponses: "Most replies",
  mode: "Mode",
  documentId: "File",
  agentId: "Agent",
  taskId: "Task",
};

const HIDDEN = new Set(["correlationId"]);

function flatten(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) return value.map(flatten).filter(Boolean).join(", ");
  if (typeof value === "object") {
    return Object.entries(value as Record<string, unknown>)
      .map(([k, v]) => [label(k), flatten(v)])
      .filter(([, v]) => v)
      .map(([k, v]) => `${k}: ${v}`)
      .join("; ");
  }
  return String(value).trim();
}

function label(key: string): string {
  const known = LABELS[key];
  if (known) return known;
  const words = key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function toolDetails(params: Record<string, unknown>, named: boolean): Array<{ key: string; value: string }> {
  return Object.entries(params)
    .filter(([key, value]) => !HIDDEN.has(key) && value !== false && !(named && key === "targetOwnerId"))
    .map(([key, value]) => ({ key, value: flatten(value).slice(0, MAX_DETAIL) }))
    .filter((d) => d.value)
    .slice(0, 12);
}

/** Plain-language title and description for an action EnvoyAI wants to take. */
export function describeToolApproval(toolName: string, params: Record<string, unknown>, contact?: string): { title: string; description: string } {
  const action = toolName.replace(/^(mesh|bond|vault|knowledge)\./, "").replace(/[._-]+/g, " ").trim();
  const base = TITLES[toolName] ?? (action ? action[0]!.toUpperCase() + action.slice(1) : toolName);
  const title = contact ? `${base} (${contact})` : base;
  const details = toolDetails(params, Boolean(contact)).map(({ key, value }) => `${label(key)}: ${value}`);
  return { title, description: details.join("\n") || "EnvoyAI needs your OK before doing this." };
}

export async function toolApprovalItem(
  toolName: string,
  params: Record<string, unknown>,
  bonds: () => Promise<BondRecord[]>,
): Promise<ApprovalItem> {
  const target = typeof params.targetOwnerId === "string" ? params.targetOwnerId : undefined;
  const contact = target ? (await bonds().catch(() => [])).find((b) => b.peerOwnerId === target)?.displayName?.trim() || undefined : undefined;
  const shown = describeToolApproval(toolName, params, contact);
  return createApprovalItem(
    "tool_call",
    shown.title,
    shown.description,
    JSON.stringify({ toolName, params }),
    { contactOwnerId: target, ...(contact ? { contactDisplayName: contact } : {}), metadata: { toolName, params } },
    "high",
  );
}

export function approvalPushBody(item: ApprovalItem): string {
  const name = item.context?.contactDisplayName;
  const body = name && !item.title.includes(name) ? `${name}: ${item.title}` : item.title;
  return body.slice(0, 120);
}

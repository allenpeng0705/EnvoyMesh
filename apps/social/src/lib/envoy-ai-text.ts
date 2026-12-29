import type { OwnerAgentApprovalSummary } from "@envoymesh/api";
import type { TFunction } from "../context/i18n-context.js";

const K = "settings.ai.envoyAi";

const ERRORS: Array<[RegExp, string]> = [
  [/too many conversations/i, "errTooManyConversations"],
  [/conversation no longer exists/i, "errConversationGone"],
  [/too many schedules/i, "errTooManySchedules"],
  [/schedule no longer exists/i, "errScheduleGone"],
  [/time in the future/i, "futureTime"],
  [/only the owner/i, "errOwnerOnly"],
  [/allow remote servers/i, "errMcpRemote"],
  [/starts with https/i, "errMcpHttps"],
  [/full address/i, "errMcpUrl"],
  [/letters, numbers/i, "mcpNameHint"],
  [/environment variables/i, "mcpEnvInvalid"],
];

/** A localized message for an error from the home node. */
export function envoyAiError(error: unknown, t: TFunction): string {
  const text = error instanceof Error ? error.message : String(error ?? "");
  const key = ERRORS.find(([re]) => re.test(text))?.[1];
  if (!key) console.warn("[envoy-ai]", text);
  return t(`${K}.${key ?? "failed"}`);
}

const ACTIONS: Record<string, string> = {
  "chat.send": "actChatSend",
  "share.send": "actShareSend",
  "mesh.notes_create": "actNoteCreate",
  "mesh.notes_export_obsidian": "actObsidian",
  "mesh.notes_export_mcp": "actNotesMcp",
  "mesh.library_export_ipfs": "actIpfs",
  "mesh.revoke-external-agent": "actRevoke",
  "mesh.task.cancel": "actTaskCancel",
  "mesh.intro.run_autopilot": "actAutopilot",
};

const FIELDS: Record<string, string> = {
  targetOwnerId: "fTo",
  text: "fMessage",
  path: "fFile",
  filename: "fFile",
  documentId: "fFile",
  relativePaths: "fFiles",
  content: "fContent",
  subfolder: "fFolder",
  sensitivity: "fVisibility",
  exportToObsidian: "fObsidian",
  exportToMcp: "fMcp",
  targetRootLabel: "fDestination",
  reason: "fReason",
  notes: "fNote",
  maxResponses: "fMaxReplies",
  agentId: "fAgent",
  taskId: "fTask",
  mode: "fMode",
};

const VISIBILITY: Record<string, string> = { public: "vPublic", friends: "vFriends", private: "vPrivate" };

export function approvalText(item: OwnerAgentApprovalSummary, t: TFunction): { title: string; details: Array<{ label: string; value: string }> } {
  const contact = item.contactDisplayName?.trim();
  if (!item.tool) {
    return { title: item.title, details: item.description ? [{ label: "", value: item.description }] : [] };
  }
  const action = ACTIONS[item.tool.name];
  const details = item.tool.details.map(({ key, value }) => {
    const field = FIELDS[key];
    const visibility = key === "sensitivity" ? VISIBILITY[value] : undefined;
    return {
      label: field ? t(`${K}.${field}`) : key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " "),
      value: value === "true" ? t(`${K}.yes`) : visibility ? t(`${K}.${visibility}`) : value,
    };
  });
  if (contact) details.unshift({ label: t(`${K}.fTo`), value: contact });
  if (!action) details.unshift({ label: "", value: item.title });
  return { title: t(`${K}.${action ?? "actOther"}`), details };
}

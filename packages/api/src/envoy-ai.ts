/** EnvoyAI conversations, live progress, schedules, reply files and MCP servers. */

import type { OwnerAgentApprovalSummary } from "./owner-agent-types.js";

export interface EnvoyAiConversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface EnvoyAiFile {
  id: string;
  name: string;
  mimeType: string;
  size: number;
}

export type EnvoyAiProgressStage = "thinking" | "searching" | "files" | "browsing" | "working" | "writing" | "done";

export interface EnvoyAiProgress {
  profileId: string;
  conversationId: string;
  turnId: string;
  stage: EnvoyAiProgressStage;
  /** Reply text written so far. */
  text?: string;
}

export interface EnvoyAiSchedule {
  id: string;
  kind: "reminder" | "task";
  text: string;
  conversationId: string;
  /** Next run time. */
  nextAt: string;
  /** Five-field cron expression for repeating schedules. */
  cron?: string;
  /** IANA time zone the cron expression is read in; defaults to the home computer's. */
  timeZone?: string;
  lastRunAt?: string;
  createdAt: string;
}

export interface EnvoyAiMcpServer {
  name: string;
  transport: "stdio" | "http";
  command?: string;
  args?: string[];
  url?: string;
  hasToken?: boolean;
  allowRemoteHttp?: boolean;
  /** Names of saved environment variables; their values stay on the home computer. */
  envKeys?: string[];
}

export interface EnvoyAiMcpServerInput {
  name: string;
  transport: "stdio" | "http";
  command?: string;
  args?: string[];
  url?: string;
  /** Omit to keep the saved token; "" removes it. */
  bearerToken?: string;
  allowRemoteHttp?: boolean;
  /** Replaces the saved variables; null keeps a saved value. Omit to keep them all. */
  env?: Record<string, string | null>;
}

export type EnvoyAiApprovalStatus = "pending" | "approved" | "rejected" | "expired";

/** A scheduled message the owner hasn't seen yet. */
export interface EnvoyAiUnread {
  conversationId: string;
  text: string;
  at: string;
}

export interface EnvoyAiScheduleInput {
  kind: "reminder" | "task";
  text: string;
  at?: string;
  cron?: string;
  timeZone?: string;
  utcOffsetMinutes?: number;
  conversationId?: string;
}

export type EnvoyAiMcpFailure = "timeout" | "auth" | "notFound" | "unreachable" | "other";

export interface EnvoyAiActions {
  stop: { params: { conversationId?: string }; result: { stopped: boolean } };
  listConversations: { params: Record<string, never>; result: EnvoyAiConversation[] };
  createConversation: { params: { title?: string }; result: EnvoyAiConversation };
  renameConversation: { params: { id: string; title: string }; result: EnvoyAiConversation };
  deleteConversation: { params: { id: string }; result: { ok: boolean } };
  listSchedules: { params: Record<string, never>; result: EnvoyAiSchedule[] };
  addSchedule: { params: EnvoyAiScheduleInput; result: EnvoyAiSchedule };
  updateSchedule: { params: EnvoyAiScheduleInput & { id: string }; result: EnvoyAiSchedule };
  listUnread: { params: Record<string, never>; result: EnvoyAiUnread[] };
  markSeen: { params: { conversationId?: string }; result: EnvoyAiUnread[] };
  listApprovals: { params: Record<string, never>; result: OwnerAgentApprovalSummary[] };
  approvalStates: { params: { ids: string[] }; result: Record<string, EnvoyAiApprovalStatus> };
  /** A failed approval stays pending so it can be tried again. */
  decideApproval: { params: { id: string; approve: boolean }; result: { ok: boolean; status: EnvoyAiApprovalStatus } };
  progress: { params: { conversationId?: string }; result: EnvoyAiProgress | null };
  removeSchedule: { params: { id: string }; result: { ok: boolean } };
  readFile: {
    /** With `offset`, returns one chunk of at most 256 KiB. */
    params: { id: string; offset?: number; length?: number };
    result: { name: string; mimeType: string; contentBase64: string; size?: number };
  };
  openFile: { params: { id: string }; result: { ok: boolean; revealed?: boolean } };
  listMcpServers: { params: Record<string, never>; result: EnvoyAiMcpServer[] };
  saveMcpServer: { params: EnvoyAiMcpServerInput; result: EnvoyAiMcpServer[] };
  removeMcpServer: { params: { name: string }; result: EnvoyAiMcpServer[] };
  testMcpServer: { params: { name: string }; result: { ok: boolean; tools: string[]; error?: string; reason?: EnvoyAiMcpFailure } };
}

export type EnvoyAiAction = keyof EnvoyAiActions;

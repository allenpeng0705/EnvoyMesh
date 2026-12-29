import { useCallback, useEffect, useRef, useState } from "react";
import {
  OWNER_FAMILY_PROFILE_ID,
  type EnvoyAiApprovalStatus,
  type EnvoyAiConversation,
  type EnvoyAiProgress,
  type PendingApprovalSummary,
} from "@envoymesh/api";
import { useT } from "../context/I18nContext.js";
import { envoyAiThreadKey } from "../lib/envoy-ai-chat.js";
import { useEnvoyAiUnread } from "./useEnvoyAiUnread.js";
import { useNodeService } from "./useNodeService.js";
import { useToast } from "./useToast.js";

const CONVERSATION_KEY = "envoymesh.envoyAi.conversation";

function savedConversation(): string {
  try {
    return localStorage.getItem(CONVERSATION_KEY) ?? "";
  } catch {
    return "";
  }
}

let lastConversationId = savedConversation();

export type ApprovalState = EnvoyAiApprovalStatus;

export function useEnvoyAiExtras(approvalIds: string, loading: boolean, visible = true) {
  const t = useT();
  const nodeService = useNodeService();
  const toast = useToast();
  const supported = Boolean(nodeService.envoyAi);
  const [conversationId, setConversationId] = useState(lastConversationId);
  const [conversations, setConversations] = useState<EnvoyAiConversation[]>([]);
  const [progress, setProgress] = useState<EnvoyAiProgress | null>(null);
  const [stopping, setStopping] = useState(false);
  const { unread, markSeen } = useEnvoyAiUnread();
  const [pendingApprovals, setPendingApprovals] = useState<PendingApprovalSummary[]>([]);
  const [states, setStates] = useState<Record<string, ApprovalState>>({});
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  const [approvalBusyId, setApprovalBusyId] = useState<string | null>(null);
  const approvalSeq = useRef(0);
  const idsRef = useRef(approvalIds);
  idsRef.current = approvalIds;

  const selectConversation = useCallback((id: string) => {
    lastConversationId = id;
    try {
      localStorage.setItem(CONVERSATION_KEY, id);
    } catch {
      /* storage may be unavailable */
    }
    setConversationId(id);
    setProgress(null);
    setStopping(false);
  }, []);

  const refreshConversations = useCallback(async () => {
    if (!nodeService.envoyAi) return;
    try {
      const list = await nodeService.envoyAi("listConversations", {});
      if (!Array.isArray(list)) return;
      setConversations(list);
      if (lastConversationId && !list.some((c) => c.id === lastConversationId)) selectConversation("");
    } catch {
      /* older home node or still starting */
    }
  }, [nodeService, selectConversation]);

  const refreshApprovals = useCallback(async () => {
    const seq = ++approvalSeq.current;
    const ids = idsRef.current.split(",").filter(Boolean);
    try {
      const list = await nodeService.listPendingApprovals();
      if (seq !== approvalSeq.current) return;
      setPendingApprovals(list);
      if (!ids.length) return;
      const open = new Set(list.map((i) => i.id));
      let known: Record<string, ApprovalState> | undefined;
      try {
        known = await nodeService.envoyAi?.("approvalStates", { ids });
      } catch {
        /* keep the pending list's view */
      }
      if (seq !== approvalSeq.current) return;
      setStates((prev) => Object.fromEntries(ids.map((id) => {
        const decided = prev[id] === "approved" || prev[id] === "rejected" ? prev[id] : undefined;
        return [id, known?.[id] ?? decided ?? (open.has(id) ? "pending" : "expired")];
      })));
    } catch {
      if (seq === approvalSeq.current) setPendingApprovals([]);
    }
  }, [nodeService]);

  useEffect(() => {
    void refreshApprovals();
  }, [refreshApprovals, approvalIds]);

  useEffect(() => {
    if (!loading) void refreshConversations();
  }, [refreshConversations, loading]);

  useEffect(() => {
    if (!supported) return;
    let live = true;
    let heard = false;
    const off = nodeService.on("envoyai:progress", (event) => {
      if (event.profileId !== OWNER_FAMILY_PROFILE_ID || event.conversationId !== conversationId) return;
      heard = true;
      setProgress(event.stage === "done" ? null : event);
      if (event.stage === "done") setStopping(false);
    });
    // Pick up a reply that started before this panel opened, e.g. on the phone.
    nodeService.envoyAi?.("progress", { conversationId }).then(
      (current) => { if (live && !heard && current) setProgress(current); },
      () => undefined,
    );
    return () => {
      live = false;
      off();
    };
  }, [nodeService, supported, conversationId]);

  useEffect(() => {
    if (!visible || !unread.some((u) => u.conversationId === conversationId)) return;
    const see = () => {
      const panel = document.querySelector(".chat-header--assistant");
      if (!document.hidden && !panel?.closest("[hidden]")) void markSeen(conversationId);
    };
    see();
    document.addEventListener("visibilitychange", see);
    return () => document.removeEventListener("visibilitychange", see);
  }, [visible, unread, conversationId, markSeen]);

  useEffect(() => {
    if (!loading && !progress) setStopping(false);
  }, [loading, progress]);

  const stop = async () => {
    setStopping(true);
    try {
      const result = await nodeService.envoyAi?.("stop", { conversationId });
      if (!result?.stopped) {
        setStopping(false);
        setProgress(null);
      }
    } catch {
      setStopping(false);
      toast.showToast(t("settings.ai.envoyAi.failed"), "error");
    }
  };

  const approvalState = (id: string): ApprovalState => states[id] ?? "pending";

  const decide = async (id: string, action: "approved" | "rejected") => {
    setApprovalBusyId(id);
    setFailed((prev) => ({ ...prev, [id]: false }));
    try {
      const approve = action === "approved";
      const result = nodeService.envoyAi
        ? await nodeService.envoyAi("decideApproval", { id, approve })
        : await (approve ? nodeService.approvePendingApproval(id) : nodeService.rejectPendingApproval(id));
      const status = "status" in result ? result.status : result.ok ? action : "expired";
      setStates((prev) => ({ ...prev, [id]: status }));
      if (!result.ok) {
        if (status === "pending") setFailed((prev) => ({ ...prev, [id]: true }));
        else toast.showToast(t("settings.ai.envoyAi.approvalGone"), "error");
      }
    } catch {
      setFailed((prev) => ({ ...prev, [id]: true }));
    } finally {
      setApprovalBusyId(null);
      void refreshApprovals();
    }
  };

  const notice = unread.find((u) => u.conversationId !== conversationId) ?? null;

  return {
    supported,
    conversationId,
    threadKey: envoyAiThreadKey(conversationId),
    conversations,
    selectConversation,
    refreshConversations,
    unread,
    notice,
    dismissNotice: () => { if (notice) void markSeen(notice.conversationId); },
    progress,
    stopping,
    stop,
    pendingApprovals,
    refreshApprovals,
    approvalState,
    approvalFailed: (id: string) => Boolean(failed[id]),
    approvalBusyId,
    decide,
  };
}

export type EnvoyAiExtras = ReturnType<typeof useEnvoyAiExtras>;

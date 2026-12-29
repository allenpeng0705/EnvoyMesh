import { useCallback, useEffect, useSyncExternalStore } from "react";
import type { EnvoyAiUnread } from "@envoymesh/api";
import { isEnvoyAiChatMessage } from "../lib/envoy-ai-chat.js";
import { useNodeService } from "./useNodeService.js";

/** Shared by the chat list and the EnvoyAI panel. */
let unread: EnvoyAiUnread[] = [];
const listeners = new Set<() => void>();

function set(next: unknown) {
  if (!Array.isArray(next)) return;
  unread = next as EnvoyAiUnread[];
  for (const fn of listeners) fn();
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useEnvoyAiUnread() {
  const nodeService = useNodeService();
  const list = useSyncExternalStore(subscribe, () => unread);

  const refresh = useCallback(async () => {
    try {
      set(await nodeService.envoyAi?.("listUnread", {}));
    } catch {
      /* older home node or still starting */
    }
  }, [nodeService]);

  const markSeen = useCallback(async (conversationId: string) => {
    if (!unread.some((u) => u.conversationId === conversationId)) return;
    set(unread.filter((u) => u.conversationId !== conversationId));
    try {
      set(await nodeService.envoyAi?.("markSeen", { conversationId }));
    } catch {
      void refresh();
    }
  }, [nodeService, refresh]);

  useEffect(() => {
    if (!nodeService.envoyAi || nodeService.isConnected === false) return;
    void refresh();
    return nodeService.on("chat:message", (msg) => {
      if (msg.metadata?.assistantTurn?.scheduled && isEnvoyAiChatMessage(msg, "")) void refresh();
    });
  }, [nodeService, nodeService.isConnected, refresh]);

  return { unread: list, markSeen };
}

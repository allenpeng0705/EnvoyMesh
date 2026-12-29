import { useEffect } from "react";
import { useT } from "../../context/I18nContext.js";
import { useEnvoyAiUnread } from "../../hooks/useEnvoyAiUnread.js";
import { useNodeService } from "../../hooks/useNodeService.js";
import { useToast } from "../../hooks/useToast.js";
import { isEnvoyAiChatMessage } from "../../lib/envoy-ai-chat.js";

/** Whether the EnvoyAI chat is on screen. */
export function envoyAiPanelVisible(): boolean {
  const panel = document.querySelector(".chat-header--assistant");
  return Boolean(panel && !panel.closest("[hidden]"));
}

/** Announces scheduled EnvoyAI messages while the user is elsewhere in the app. */
export function EnvoyAiAlerts() {
  const t = useT();
  const nodeService = useNodeService();
  const { showToast } = useToast();
  useEnvoyAiUnread();
  useEffect(() => nodeService.on("chat:message", (msg) => {
    if (!msg.metadata?.assistantTurn?.scheduled || !isEnvoyAiChatMessage(msg, "") || envoyAiPanelVisible()) return;
    const text = (msg.content?.text ?? "").replace(/\s+/g, " ").trim();
    showToast(`${t("aiChat.title")}: ${text.length > 120 ? `${text.slice(0, 120)}…` : text}`, "info");
  }), [nodeService, showToast, t]);
  return null;
}

export function EnvoyAiUnreadBadge() {
  const t = useT();
  const { unread } = useEnvoyAiUnread();
  if (!unread.length) return null;
  const label = t("settings.ai.envoyAi.unread", { count: unread.length });
  return (
    <span className="envoy-ai-unread" title={label} aria-label={label} data-testid="envoy-ai-unread">
      {unread.length}
    </span>
  );
}

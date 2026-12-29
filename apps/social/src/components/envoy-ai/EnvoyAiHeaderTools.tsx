import { useState } from "react";
import type { EnvoyAiConversation } from "@envoymesh/api";
import { useT } from "../../context/I18nContext.js";
import type { EnvoyAiExtras } from "../../hooks/useEnvoyAiExtras.js";
import { useNodeService } from "../../hooks/useNodeService.js";
import { AddIcon, ChatIcon, CheckIcon, CloseIcon, EditIcon, CalendarIcon, RemoveIcon } from "../../icons.js";
import { envoyAiError } from "../../lib/envoy-ai-text.js";
import { ConfirmDialog } from "../ConfirmDialog.js";
import { EnvoyAiModal } from "./EnvoyAiModal.js";
import { EnvoyAiSchedules } from "./EnvoyAiSchedules.js";

const K = "settings.ai.envoyAi";

function UnreadDot({ extras, id }: { extras: EnvoyAiExtras; id: string }) {
  const t = useT();
  if (!extras.unread.some((u) => u.conversationId === id)) return null;
  const label = t(`${K}.unread`, { count: 1 });
  return <span className="envoy-ai-dot" role="img" title={label} aria-label={label} />;
}

function Conversations({ extras, onSelect, onClose }: { extras: EnvoyAiExtras; onSelect: (id: string) => void; onClose: () => void }) {
  const t = useT();
  const nodeService = useNodeService();
  const [editing, setEditing] = useState<{ id: string; title: string } | null>(null);
  const [deleting, setDeleting] = useState<EnvoyAiConversation | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await work();
      await extras.refreshConversations();
    } catch (e) {
      setError(envoyAiError(e, t));
    } finally {
      setBusy(false);
    }
  };
  const call = nodeService.envoyAi!.bind(nodeService);
  const pick = (id: string) => {
    onSelect(id);
    onClose();
  };

  return (
    <EnvoyAiModal title={t(`${K}.conversations`)} onClose={onClose}>
      <ul className="envoy-ai-list">
        <li className={extras.conversationId ? "" : "is-active"}>
          <button type="button" className="envoy-ai-list__main" onClick={() => pick("")}>
            {t(`${K}.mainConversation`)}
          </button>
          <UnreadDot extras={extras} id="" />
        </li>
        {extras.conversations.map((c) => (
          <li key={c.id} className={extras.conversationId === c.id ? "is-active" : ""}>
            {editing?.id === c.id ? (
              <form
                className="envoy-ai-rename"
                onSubmit={(e) => {
                  e.preventDefault();
                  void run(async () => {
                    await call("renameConversation", editing);
                    setEditing(null);
                  });
                }}
              >
                <input
                  autoFocus
                  maxLength={80}
                  aria-label={t(`${K}.rename`)}
                  value={editing.title}
                  onChange={(e) => setEditing({ id: c.id, title: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key !== "Escape") return;
                    e.stopPropagation();
                    setEditing(null);
                  }}
                />
                <button type="submit" className="envoy-ai-icon" aria-label={t("common.save")} disabled={busy}>
                  <CheckIcon size={16} />
                </button>
                <button type="button" className="envoy-ai-icon" aria-label={t("common.cancel")} onClick={() => setEditing(null)}>
                  <CloseIcon size={16} />
                </button>
              </form>
            ) : (
              <>
                <button type="button" className="envoy-ai-list__main" onClick={() => pick(c.id)}>
                  {c.title || t(`${K}.untitled`)}
                </button>
                <UnreadDot extras={extras} id={c.id} />
                <button type="button" className="envoy-ai-icon" title={t(`${K}.rename`)} aria-label={t(`${K}.rename`)} onClick={() => setEditing({ id: c.id, title: c.title })}>
                  <EditIcon size={16} />
                </button>
                <button type="button" className="envoy-ai-icon" title={t("common.delete")} aria-label={t("common.delete")} onClick={() => setDeleting(c)}>
                  <RemoveIcon size={16} />
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
      {error ? <p className="modal-error" role="alert">{error}</p> : null}
      <footer className="modal-actions">
        <button
          type="button"
          className="primary"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              const created = await call("createConversation", {});
              await extras.refreshConversations();
              pick(created.id);
            })
          }
        >
          <AddIcon size={14} /> {t(`${K}.newConversation`)}
        </button>
      </footer>
      {deleting ? (
        <ConfirmDialog
          title={t(`${K}.deleteConversation`)}
          message={t(`${K}.deleteConversationBody`)}
          variant="destructive"
          confirmLabel={t("common.delete")}
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            const { id } = deleting;
            setDeleting(null);
            void run(async () => {
              await call("deleteConversation", { id });
              if (id === extras.conversationId) onSelect("");
            });
          }}
        />
      ) : null}
    </EnvoyAiModal>
  );
}

export function EnvoyAiHeaderTools({ extras, disabled, onSelect }: { extras: EnvoyAiExtras; disabled: boolean; onSelect: (id: string) => void }) {
  const t = useT();
  const [open, setOpen] = useState<"conversations" | "schedules" | null>(null);
  if (!extras.supported) return null;
  const current = extras.conversations.find((c) => c.id === extras.conversationId);
  return (
    <>
      <button
        type="button"
        className="chat-header-link envoy-ai-header-link"
        title={t(`${K}.conversations`)}
        disabled={disabled}
        data-testid="envoy-ai-conversations"
        onClick={() => {
          void extras.refreshConversations();
          setOpen("conversations");
        }}
      >
        <ChatIcon size={14} />
        <span>{current ? current.title || t(`${K}.untitled`) : t(`${K}.conversations`)}</span>
      </button>
      <button type="button" className="chat-header-link envoy-ai-compact" title={t(`${K}.schedules`)} aria-label={t(`${K}.schedules`)} data-testid="envoy-ai-schedules" onClick={() => setOpen("schedules")}>
        <CalendarIcon size={14} />
        <span>{t(`${K}.schedules`)}</span>
      </button>
      {open === "conversations" ? <Conversations extras={extras} onSelect={onSelect} onClose={() => setOpen(null)} /> : null}
      {open === "schedules" ? <EnvoyAiSchedules conversationId={extras.conversationId} conversations={extras.conversations} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

export function EnvoyAiNotice({ extras, disabled }: { extras: EnvoyAiExtras; disabled: boolean }) {
  const t = useT();
  const notice = extras.notice;
  if (!notice) return null;
  const name = notice.conversationId
    ? extras.conversations.find((c) => c.id === notice.conversationId)?.title || t(`${K}.untitled`)
    : t(`${K}.mainConversation`);
  return (
    <div className="envoy-ai-notice" role="status" data-testid="envoy-ai-notice">
      <div className="envoy-ai-list__main">
        <strong>{t(`${K}.newIn`, { name })}</strong>
        <small>{notice.text}</small>
      </div>
      <button type="button" className="envoy-ai-btn" disabled={disabled} onClick={() => extras.selectConversation(notice.conversationId)}>
        {t(`${K}.openConversation`)}
      </button>
      <button type="button" className="envoy-ai-icon" title={t("common.close")} aria-label={t("common.close")} onClick={extras.dismissNotice}>
        <CloseIcon size={16} />
      </button>
    </div>
  );
}

import { useEffect, useRef, useState } from "react";
import type { EnvoyAiFile, OwnerAgentApprovalSummary } from "@envoymesh/api";
import { useT } from "../../context/I18nContext.js";
import type { EnvoyAiExtras } from "../../hooks/useEnvoyAiExtras.js";
import { useNodeService } from "../../hooks/useNodeService.js";
import { useToast } from "../../hooks/useToast.js";
import { AttachIcon } from "../../icons.js";
import { approvalText } from "../../lib/envoy-ai-text.js";
import { formatFileBytes, openContentInBrowser } from "../../lib/library-file-actions.js";
import { isTauriShell } from "../../lib/tauri-shell.js";
import { AnswerRenderer } from "../AnswerRenderer.js";

const K = "settings.ai.envoyAi";
const MAX_PREVIEW_BYTES = 5 * 1024 * 1024;
const SHORT_DETAIL = 240;

/** Recent image previews, so reopening a chat doesn't load them again. */
const previews = new Map<string, string>();

function remember(id: string, url: string) {
  previews.set(id, url);
  if (previews.size > 20) previews.delete(previews.keys().next().value!);
}

function ReplyFile({ file }: { file: EnvoyAiFile }) {
  const t = useT();
  const nodeService = useNodeService();
  const toast = useToast();
  const ref = useRef<HTMLButtonElement>(null);
  const [preview, setPreview] = useState(() => previews.get(file.id) ?? "");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (preview || !node || !nodeService.envoyAi || !file.mimeType.startsWith("image/") || file.size > MAX_PREVIEW_BYTES) return;
    let cancelled = false;
    const load = () => {
      nodeService.envoyAi?.("readFile", { id: file.id }).then(
        (data) => {
          const url = `data:${data.mimeType};base64,${data.contentBase64}`;
          remember(file.id, url);
          if (!cancelled) setPreview(url);
        },
        () => undefined,
      );
    };
    if (typeof IntersectionObserver === "undefined") {
      load();
      return () => { cancelled = true; };
    }
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      observer.disconnect();
      load();
    }, { rootMargin: "400px" });
    observer.observe(node);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [nodeService, file.id, file.mimeType, file.size, preview]);

  const open = async () => {
    if (!nodeService.envoyAi) return;
    setBusy(true);
    try {
      if (isTauriShell()) {
        const result = await nodeService.envoyAi("openFile", { id: file.id });
        if (result.revealed) toast.showToast(t(`${K}.fileRevealed`), "info");
      } else {
        const data = await nodeService.envoyAi("readFile", { id: file.id });
        // Always download, so generated HTML never runs inside the app.
        openContentInBrowser({ contentBase64: data.contentBase64, mimeType: "application/octet-stream", filename: data.name });
      }
    } catch {
      toast.showToast(t(`${K}.fileFailed`), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <button ref={ref} type="button" className="envoy-ai-file" disabled={busy} onClick={() => void open()} data-testid="envoy-ai-file">
      {preview ? <img src={preview} alt={file.name} /> : null}
      <span className="envoy-ai-file__name">
        <AttachIcon size={14} />
        <span>{file.name}</span>
        <small>{formatFileBytes(file.size)}</small>
      </span>
    </button>
  );
}

function ApprovalCard({ item, extras }: { item: OwnerAgentApprovalSummary; extras: EnvoyAiExtras }) {
  const t = useT();
  const [expanded, setExpanded] = useState(false);
  const state = extras.approvalState(item.id);
  const busy = extras.approvalBusyId === item.id;
  const { title, details } = approvalText(item, t);
  const draft = item.actionType === "tool_call" ? "" : item.draftContent ?? "";
  const long = draft.length > SHORT_DETAIL || details.some((d) => d.value.length > SHORT_DETAIL);
  const clip = (value: string) => (expanded || value.length <= SHORT_DETAIL ? value : `${value.slice(0, SHORT_DETAIL)}…`);
  return (
    <div className="ai-inline-approval" data-testid={`ai-inline-approval-${item.id}`}>
      <div className="ai-inline-approval__header">
        <strong>{title}</strong>
      </div>
      {details.map((d, i) => (
        <p key={i} className="ai-inline-approval__desc">
          {d.label ? <span className="envoy-ai-detail">{d.label}: </span> : null}
          {clip(d.value)}
        </p>
      ))}
      {draft ? <p className="ai-inline-approval__draft">&ldquo;{clip(draft)}&rdquo;</p> : null}
      {long ? (
        <button type="button" className="envoy-ai-more" aria-expanded={expanded} onClick={() => setExpanded((v) => !v)}>
          {t(`${K}.${expanded ? "showLess" : "showMore"}`)}
        </button>
      ) : null}
      {state === "pending" ? (
        <>
          {extras.approvalFailed(item.id) ? <p className="envoy-ai-error" role="alert">{t(`${K}.approvalRetry`)}</p> : null}
          <div className="ai-inline-approval__actions">
            <button type="button" className="accept" disabled={busy} onClick={() => void extras.decide(item.id, "approved")}>
              {busy ? t("aiChat.turnApprovalBusy") : t("aiChat.turnApprove")}
            </button>
            <button type="button" className="decline" disabled={busy} onClick={() => void extras.decide(item.id, "rejected")}>
              {t("aiChat.turnReject")}
            </button>
          </div>
        </>
      ) : (
        <p className="ai-inline-approval__resolved" role="status">
          {state === "approved" ? t("aiChat.turnApproved") : state === "rejected" ? t("aiChat.turnRejected") : t(`${K}.approvalExpired`)}
        </p>
      )}
    </div>
  );
}

/** A stopped reply that has no text of its own. */
export function isEmptyStop(msg: { text: string; turn?: { stopped?: boolean } }): boolean {
  return Boolean(msg.turn?.stopped) && (!msg.text.trim() || msg.text.trim() === "Stopped.");
}

export function EnvoyAiTurnExtras({
  turn,
  extras,
  text = "",
}: {
  turn: { approvalItems?: OwnerAgentApprovalSummary[]; files?: EnvoyAiFile[]; stopped?: boolean };
  extras: EnvoyAiExtras;
  text?: string;
}) {
  const t = useT();
  return (
    <>
      {turn.files?.length && extras.supported ? (
        <div className="envoy-ai-files">
          {turn.files.map((file) => <ReplyFile key={file.id} file={file} />)}
        </div>
      ) : null}
      {turn.stopped && !isEmptyStop({ text, turn }) ? <span className="envoy-ai-stopped">{t(`${K}.stopped`)}</span> : null}
      {turn.approvalItems?.map((item) => <ApprovalCard key={item.id} item={item} extras={extras} />)}
    </>
  );
}

export function EnvoyAiProgressBubble({ extras }: { extras: EnvoyAiExtras }) {
  const t = useT();
  const stage = extras.progress?.stage;
  const text = extras.progress?.text?.trim();
  const label = extras.stopping
    ? t(`${K}.stopping`)
    : stage && stage !== "thinking" && stage !== "done"
      ? t(`${K}.${stage}`)
      : t("aiChat.thinking");
  return (
    <div className="message-stack-row is-incoming" data-testid="envoy-ai-progress">
      <span className="message-stack-avatar agent" aria-hidden>AI</span>
      <div className="message-stack-bubbles">
        <div className="message-bubble ai-incoming group-single">
          <span className="message-bubble-badge">{t("aiChat.badge")}</span>
          {text ? <AnswerRenderer text={text} className="message-text" /> : null}
          <div className="envoy-ai-progress">
            <p className="message-bubble-body ai-loading" role="status">{label}</p>
            {extras.progress ? (
              <button type="button" className="envoy-ai-btn" disabled={extras.stopping} onClick={() => void extras.stop()}>
                {t(`${K}.stop`)}
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

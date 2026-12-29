import { useEffect, useState } from "react";
import type { EnvoyAiConversation, EnvoyAiSchedule } from "@envoymesh/api";
import { useT } from "../../context/I18nContext.js";
import { useNodeService } from "../../hooks/useNodeService.js";
import { EditIcon, RemoveIcon } from "../../icons.js";
import { envoyAiError } from "../../lib/envoy-ai-text.js";
import { ConfirmDialog } from "../ConfirmDialog.js";
import { EnvoyAiModal } from "./EnvoyAiModal.js";

const K = "settings.ai.envoyAi";
const REPEATS = ["once", "daily", "weekdays", "weekly"] as const;
type Repeat = (typeof REPEATS)[number];

export function cronFor(repeat: Repeat, at: Date): string | undefined {
  const time = `${at.getMinutes()} ${at.getHours()}`;
  if (repeat === "daily") return `${time} * * *`;
  if (repeat === "weekdays") return `${time} * * 1-5`;
  if (repeat === "weekly") return `${time} * * ${at.getDay()}`;
  return undefined;
}

function repeatOf(cron: string | undefined): Repeat | "custom" {
  if (!cron) return "once";
  const match = /^\d+ \d+ \* \* (\*|1-5|\d)$/.exec(cron);
  if (!match) return "custom";
  return match[1] === "*" ? "daily" : match[1] === "1-5" ? "weekdays" : "weekly";
}

function localInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const soon = () => localInput(new Date(Date.now() + 60 * 60_000));

export function EnvoyAiSchedules({ conversationId, conversations = [], onClose }: { conversationId: string; conversations?: EnvoyAiConversation[]; onClose: () => void }) {
  const t = useT();
  const nodeService = useNodeService();
  const [list, setList] = useState<EnvoyAiSchedule[] | null>(null);
  const [editing, setEditing] = useState<EnvoyAiSchedule | null>(null);
  const [deleting, setDeleting] = useState<EnvoyAiSchedule | null>(null);
  const [kind, setKind] = useState<EnvoyAiSchedule["kind"]>("reminder");
  const [text, setText] = useState("");
  const [when, setWhen] = useState(soon);
  const [repeat, setRepeat] = useState<Repeat | "custom">("once");
  const [target, setTarget] = useState(conversationId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    nodeService.envoyAi?.("listSchedules", {}).then(setList, () => {
      setList([]);
      setError(t(`${K}.failed`));
    });
  }, [nodeService, t]);

  const nameOf = (id: string) =>
    id ? conversations.find((c) => c.id === id)?.title || t(`${K}.untitled`) : t(`${K}.mainConversation`);

  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await work();
      setList((await nodeService.envoyAi?.("listSchedules", {})) ?? []);
    } catch (e) {
      setError(envoyAiError(e, t));
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setEditing(null);
    setText("");
    setKind("reminder");
    setRepeat("once");
    setWhen(soon());
    setTarget(conversationId);
    setError("");
  };

  const edit = (s: EnvoyAiSchedule) => {
    setEditing(s);
    setKind(s.kind);
    setText(s.text);
    setWhen(localInput(new Date(s.nextAt)));
    setRepeat(repeatOf(s.cron));
    setTarget(s.conversationId);
    setError("");
  };

  const save = () => {
    const at = new Date(when);
    const custom = repeat === "custom" ? editing : null;
    const cron = repeat === "custom" ? custom?.cron : cronFor(repeat, at);
    if (!cron && !(at.getTime() > Date.now())) {
      setError(t(`${K}.futureTime`));
      return;
    }
    const input = {
      kind,
      text: text.trim(),
      conversationId: target,
      at: at.toISOString(),
      ...(cron ? { cron, timeZone: custom?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone } : {}),
    };
    void run(async () => {
      if (editing) await nodeService.envoyAi?.("updateSchedule", { ...input, id: editing.id });
      else await nodeService.envoyAi?.("addSchedule", input);
      reset();
    });
  };

  return (
    <EnvoyAiModal title={t(`${K}.schedules`)} onClose={onClose}>
      <p className="modal-desc">{t(`${K}.schedulesDesc`)}</p>
      {list === null ? <p className="modal-desc">{t("common.loading")}</p> : null}
      {list?.length === 0 ? <p className="envoy-ai-empty">{t(`${K}.noSchedules`)}</p> : null}
      {list?.length ? (
        <ul className="envoy-ai-list">
          {list.map((s) => (
            <li key={s.id} className={editing?.id === s.id ? "is-active" : ""}>
              <div className="envoy-ai-list__main">
                <strong>{s.text}</strong>
                <small>
                  {t(`${K}.${s.kind}`)} · {t(`${K}.${repeatOf(s.cron)}`)} ·{" "}
                  {t(`${K}.nextRun`, { time: new Date(s.nextAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) })}
                </small>
                <small>{nameOf(s.conversationId)}</small>
              </div>
              <button type="button" className="envoy-ai-icon" title={t("common.edit")} aria-label={t("common.edit")} disabled={busy} onClick={() => edit(s)}>
                <EditIcon size={16} />
              </button>
              <button type="button" className="envoy-ai-icon" title={t("common.delete")} aria-label={t("common.delete")} disabled={busy} onClick={() => setDeleting(s)}>
                <RemoveIcon size={16} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <form
        className="envoy-ai-form"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        {editing ? <h3 className="envoy-ai-form__title">{t(`${K}.editSchedule`)}</h3> : null}
        <div className="envoy-ai-row">
          <div className="form-group">
            <label htmlFor="envoy-ai-kind">{t(`${K}.kind`)}</label>
            <select id="envoy-ai-kind" value={kind} onChange={(e) => setKind(e.target.value as EnvoyAiSchedule["kind"])}>
              <option value="reminder">{t(`${K}.reminder`)}</option>
              <option value="task">{t(`${K}.task`)}</option>
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="envoy-ai-target">{t(`${K}.postIn`)}</label>
            <select id="envoy-ai-target" value={target} onChange={(e) => setTarget(e.target.value)}>
              <option value="">{nameOf("")}</option>
              {conversations.map((c) => <option key={c.id} value={c.id}>{nameOf(c.id)}</option>)}
              {target && !conversations.some((c) => c.id === target) ? <option value={target}>{nameOf(target)}</option> : null}
            </select>
          </div>
        </div>
        <div className="form-group">
          <label htmlFor="envoy-ai-text">{t(`${K}.${kind}Text`)}</label>
          <textarea id="envoy-ai-text" rows={2} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} />
        </div>
        <div className="envoy-ai-row">
          <div className="form-group">
            <label htmlFor="envoy-ai-when">{t(`${K}.when`)}</label>
            <input id="envoy-ai-when" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
          </div>
          <div className="form-group">
            <label htmlFor="envoy-ai-repeat">{t(`${K}.repeat`)}</label>
            <select id="envoy-ai-repeat" value={repeat} onChange={(e) => setRepeat(e.target.value as Repeat | "custom")}>
              {REPEATS.map((r) => <option key={r} value={r}>{t(`${K}.${r}`)}</option>)}
              {editing && repeatOf(editing.cron) === "custom" ? <option value="custom">{t(`${K}.custom`)}</option> : null}
            </select>
          </div>
        </div>
        {error ? <p className="modal-error" role="alert">{error}</p> : null}
        <footer className="modal-actions">
          {editing ? <button type="button" className="secondary" onClick={reset}>{t("common.cancel")}</button> : null}
          <button type="submit" className="primary" disabled={busy || !text.trim() || !when}>
            {editing ? t("common.save") : t(`${K}.addSchedule`)}
          </button>
        </footer>
      </form>
      {deleting ? (
        <ConfirmDialog
          title={t(`${K}.deleteSchedule`)}
          message={deleting.text.slice(0, 200)}
          variant="destructive"
          confirmLabel={t("common.delete")}
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            const { id } = deleting;
            setDeleting(null);
            if (editing?.id === id) reset();
            void run(async () => nodeService.envoyAi?.("removeSchedule", { id }));
          }}
        />
      ) : null}
    </EnvoyAiModal>
  );
}

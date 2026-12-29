import { useCallback, useEffect, useState } from "react";
import type { EnvoyAiMcpServer, EnvoyAiMcpServerInput } from "@envoymesh/api";
import { useT } from "../../../context/I18nContext.js";
import { useNodeService } from "../../../hooks/useNodeService.js";
import { RemoveIcon } from "../../../icons.js";
import { envoyAiError } from "../../../lib/envoy-ai-text.js";
import { ConfirmDialog } from "../../ConfirmDialog.js";

const K = "settings.ai.envoyAi";
const NAME = /^[\p{L}\p{M}\p{N}_ .-]{1,60}$/u;
const ENV_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
const FAILURES = { timeout: "mcpTimeout", auth: "mcpAuth", notFound: "mcpNotFound", unreachable: "mcpUnreachable", other: "mcpOther" };

interface EnvRow { key: string; value: string; saved: boolean }

export function splitArgs(text: string): string[] {
  return [...text.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)].map((m) => m[1] ?? m[2] ?? m[3]!).filter(Boolean);
}

function joinArgs(args: string[] = []): string {
  return args.map((a) => (/\s/.test(a) ? `"${a}"` : a)).join(" ");
}

interface Draft {
  editing: boolean;
  name: string;
  transport: EnvoyAiMcpServer["transport"];
  command: string;
  args: string;
  url: string;
  token: string;
  /** Address the saved token belongs to. */
  tokenUrl: string;
  dropToken: boolean;
  allowRemoteHttp: boolean;
  env: EnvRow[];
}

const EMPTY: Draft = { editing: false, name: "", transport: "stdio", command: "", args: "", url: "", token: "", tokenUrl: "", dropToken: false, allowRemoteHttp: false, env: [] };

export function McpSettings() {
  const t = useT();
  const nodeService = useNodeService();
  const [servers, setServers] = useState<EnvoyAiMcpServer[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [tests, setTests] = useState<Record<string, { ok?: boolean; text: string }>>({});
  const [deleting, setDeleting] = useState<string | null>(null);

  const [loadFailed, setLoadFailed] = useState(false);

  const load = useCallback(() => {
    setLoadFailed(false);
    nodeService.envoyAi?.("listMcpServers", {}).then(
      (list) => setServers(Array.isArray(list) ? list : null),
      (e: unknown) => {
        setServers(null);
        const text = e instanceof Error ? e.message : "";
        setLoadFailed(!/only the owner|unknown method/i.test(text));
      },
    );
  }, [nodeService]);

  useEffect(load, [load]);

  if (loadFailed) {
    return (
      <section className="settings-section" data-testid="mcp-settings">
        <h4>{t(`${K}.mcpHeading`)}</h4>
        <p className="settings-save-error" role="alert">{t(`${K}.mcpLoadFailed`)}</p>
        <div className="settings-buttons">
          <button type="button" className="settings-cancel-btn" onClick={load}>{t(`${K}.retry`)}</button>
        </div>
      </section>
    );
  }
  if (!servers || !nodeService.envoyAi) return null;
  const call = nodeService.envoyAi.bind(nodeService);

  const run = async (work: () => Promise<EnvoyAiMcpServer[]>) => {
    setBusy(true);
    setError("");
    try {
      setServers(await work());
      setDraft(null);
      setTests({});
    } catch (e) {
      setError(envoyAiError(e, t));
    } finally {
      setBusy(false);
    }
  };

  const save = (d: Draft) => {
    const env = Object.fromEntries(d.env.map((row) => [row.key.trim(), row.saved && !row.value ? null : row.value]));
    const input: EnvoyAiMcpServerInput = d.transport === "stdio"
      ? { name: d.name.trim(), transport: "stdio", command: d.command.trim(), args: splitArgs(d.args), ...(d.env.length || d.editing ? { env } : {}) }
      : {
          name: d.name.trim(),
          transport: "http",
          url: d.url.trim(),
          allowRemoteHttp: d.allowRemoteHttp,
          ...(d.token.trim() ? { bearerToken: d.token.trim() } : d.dropToken ? { bearerToken: "" } : {}),
        };
    void run(() => call("saveMcpServer", input));
  };

  const test = async (name: string) => {
    setTests((prev) => ({ ...prev, [name]: { text: t(`${K}.mcpTesting`) } }));
    let next: { ok: boolean; text: string };
    try {
      const result = await call("testMcpServer", { name });
      next = result.ok
        ? { ok: true, text: t(`${K}.mcpWorks`, { count: result.tools.length }) }
        : { ok: false, text: t(`${K}.${FAILURES[result.reason ?? "other"]}`) };
    } catch {
      next = { ok: false, text: t(`${K}.mcpOther`) };
    }
    setTests((prev) => ({ ...prev, [name]: next }));
  };

  const set = (patch: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...patch } : d));
  const name = draft?.name.trim() ?? "";
  const nameError = !draft || draft.editing || !name ? "" : !NAME.test(name) ? "mcpNameHint" : servers.some((s) => s.name === name) ? "mcpNameTaken" : "";
  const envOk = !draft || draft.transport !== "stdio" || (
    draft.env.every((row) => ENV_NAME.test(row.key.trim()) && (row.saved || row.value)) &&
    new Set(draft.env.map((row) => row.key.trim())).size === draft.env.length
  );
  const valid = draft && name && !nameError && envOk && (draft.transport === "stdio" ? draft.command.trim() : draft.url.trim());
  const movedToken = Boolean(draft?.tokenUrl && draft.url.trim() !== draft.tokenUrl);
  const setEnv = (i: number, patch: Partial<EnvRow>) => setDraft((d) => (d ? { ...d, env: d.env.map((row, j) => (j === i ? { ...row, ...patch } : row)) } : d));

  return (
    <section className="settings-section" data-testid="mcp-settings">
      <h4>{t(`${K}.mcpHeading`)}</h4>
      <p className="section-desc">{t(`${K}.mcpDesc`)}</p>
      {servers.length === 0 && !draft ? <p className="envoy-ai-empty">{t(`${K}.mcpEmpty`)}</p> : null}
      {servers.length ? (
        <ul className="envoy-ai-list">
          {servers.map((s) => (
            <li key={s.name}>
              <div className="envoy-ai-list__main">
                <strong>{s.name}</strong>
                <small>{s.transport === "stdio" ? [s.command, joinArgs(s.args)].filter(Boolean).join(" ") : s.url}</small>
                {tests[s.name] ? (
                  <small role="status" className={tests[s.name]!.ok === false ? "settings-save-error" : ""}>{tests[s.name]!.text}</small>
                ) : null}
              </div>
              <button type="button" className="envoy-ai-btn" disabled={busy || (Boolean(tests[s.name]) && tests[s.name]?.ok === undefined)} onClick={() => void test(s.name)}>
                {t(`${K}.mcpTest`)}
              </button>
              <button
                type="button"
                className="envoy-ai-btn"
                disabled={busy}
                onClick={() => {
                  setError("");
                  setDraft({ ...EMPTY, editing: true, name: s.name, transport: s.transport, command: s.command ?? "", args: joinArgs(s.args), url: s.url ?? "", tokenUrl: s.hasToken ? s.url ?? "" : "", allowRemoteHttp: Boolean(s.allowRemoteHttp), env: (s.envKeys ?? []).map((key) => ({ key, value: "", saved: true })) });
                }}
              >
                {t("common.edit")}
              </button>
              <button type="button" className="envoy-ai-btn" disabled={busy} onClick={() => setDeleting(s.name)}>
                {t("common.delete")}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {draft ? (
        <form
          className="envoy-ai-form"
          onSubmit={(e) => {
            e.preventDefault();
            save(draft);
          }}
        >
          <div className="form-group">
            <label htmlFor="mcp-name">{t(`${K}.mcpName`)}</label>
            <input id="mcp-name" maxLength={60} value={draft.name} disabled={draft.editing || busy} onChange={(e) => set({ name: e.target.value })} />
            {nameError ? <small className="envoy-ai-error" role="alert">{t(`${K}.${nameError}`)}</small> : draft.editing ? null : <small>{t(`${K}.mcpNameHint`)}</small>}
          </div>
          <div className="form-group">
            <label htmlFor="mcp-transport">{t(`${K}.mcpConnection`)}</label>
            <select id="mcp-transport" value={draft.transport} disabled={busy} onChange={(e) => set({ transport: e.target.value as Draft["transport"] })}>
              <option value="stdio">{t(`${K}.mcpCommandMode`)}</option>
              <option value="http">{t(`${K}.mcpUrlMode`)}</option>
            </select>
          </div>
          {draft.transport === "stdio" ? (
            <>
              <div className="form-group">
                <label htmlFor="mcp-command">{t(`${K}.mcpCommand`)}</label>
                <input id="mcp-command" placeholder="npx" value={draft.command} disabled={busy} onChange={(e) => set({ command: e.target.value })} />
              </div>
              <div className="form-group">
                <label htmlFor="mcp-args">{t(`${K}.mcpArgs`)}</label>
                <input id="mcp-args" value={draft.args} disabled={busy} onChange={(e) => set({ args: e.target.value })} />
                <small>{t(`${K}.mcpArgsHint`)}</small>
              </div>
              <div className="form-group" role="group" aria-labelledby="mcp-env">
                <label id="mcp-env">{t(`${K}.mcpEnv`)}</label>
                <small>{t(`${K}.mcpEnvHint`)}</small>
                {draft.env.map((row, i) => (
                  <div key={i} className="envoy-ai-env">
                    <input aria-label={t(`${K}.mcpEnvName`)} placeholder="API_KEY" value={row.key} disabled={busy || row.saved} onChange={(e) => setEnv(i, { key: e.target.value })} />
                    <input aria-label={t(`${K}.mcpEnvValue`)} type="password" autoComplete="off" placeholder={row.saved ? t(`${K}.mcpEnvSaved`) : t(`${K}.mcpEnvValue`)} value={row.value} disabled={busy} onChange={(e) => setEnv(i, { value: e.target.value })} />
                    <button type="button" className="envoy-ai-icon" aria-label={t("common.delete")} disabled={busy} onClick={() => set({ env: draft.env.filter((_, j) => j !== i) })}>
                      <RemoveIcon size={16} />
                    </button>
                  </div>
                ))}
                {envOk || draft.env.every((row) => !row.key && !row.value) ? null : <small className="envoy-ai-error" role="alert">{t(`${K}.mcpEnvInvalid`)}</small>}
                <button type="button" className="envoy-ai-btn envoy-ai-env-add" disabled={busy} onClick={() => set({ env: [...draft.env, { key: "", value: "", saved: false }] })}>
                  {t(`${K}.mcpEnvAdd`)}
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="form-group">
                <label htmlFor="mcp-url">{t(`${K}.mcpUrl`)}</label>
                <input id="mcp-url" type="url" placeholder="http://127.0.0.1:3000/mcp" value={draft.url} disabled={busy} onChange={(e) => set({ url: e.target.value })} />
              </div>
              <div className="form-group">
                <label htmlFor="mcp-token">{t(`${K}.mcpToken`)}</label>
                <input
                  id="mcp-token"
                  type="password"
                  autoComplete="off"
                  placeholder={draft.tokenUrl && !movedToken && !draft.dropToken ? t(`${K}.mcpTokenSaved`) : ""}
                  value={draft.token}
                  disabled={busy}
                  onChange={(e) => set({ token: e.target.value, dropToken: false })}
                />
                {movedToken && !draft.token.trim() ? <small role="status">{t(`${K}.mcpTokenDropped`)}</small> : null}
                {draft.dropToken ? <small role="status">{t(`${K}.mcpTokenRemoving`)}</small> : null}
              </div>
              <label className="envoy-ai-check">
                <input type="checkbox" checked={draft.allowRemoteHttp} disabled={busy} onChange={(e) => set({ allowRemoteHttp: e.target.checked })} />
                {t(`${K}.mcpRemote`)}
              </label>
            </>
          )}
          <div className="settings-buttons">
            <button type="submit" className="settings-save-btn" disabled={busy || !valid}>{t("common.save")}</button>
            <button type="button" className="settings-cancel-btn" disabled={busy} onClick={() => { setDraft(null); setError(""); }}>
              {t("common.cancel")}
            </button>
            {draft.transport === "http" && draft.tokenUrl && !movedToken ? (
              <button type="button" className="settings-cancel-btn" disabled={busy} onClick={() => set({ dropToken: !draft.dropToken, token: "" })}>
                {t(`${K}.${draft.dropToken ? "mcpKeepToken" : "mcpRemoveToken"}`)}
              </button>
            ) : null}
          </div>
        </form>
      ) : (
        <div className="settings-buttons">
          <button type="button" className="settings-cancel-btn" onClick={() => { setError(""); setDraft(EMPTY); }}>
            {t(`${K}.mcpAdd`)}
          </button>
        </div>
      )}
      {error ? <p className="settings-save-error" role="alert">{error}</p> : null}
      {deleting ? (
        <ConfirmDialog
          title={t(`${K}.mcpDelete`)}
          message={deleting}
          variant="destructive"
          confirmLabel={t("common.delete")}
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            const name = deleting;
            setDeleting(null);
            void run(() => call("removeMcpServer", { name }));
          }}
        />
      ) : null}
    </section>
  );
}

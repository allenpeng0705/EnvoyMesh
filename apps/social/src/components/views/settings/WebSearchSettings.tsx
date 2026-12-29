import { useState } from "react";
import type { NodeConfig, WebSearchProviderChoice, WebSearchSettingsOptions } from "@envoymesh/api";
import { useT } from "../../../context/I18nContext.js";
import { useNodeService } from "../../../hooks/useNodeService.js";

const PROVIDERS: Array<[WebSearchProviderChoice, string]> = [
  ["tavily", "Tavily"],
  ["brave", "Brave"],
  ["exa", "Exa"],
  ["firecrawl", "Firecrawl"],
  ["perplexity", "Perplexity"],
  ["gemini", "Gemini"],
  ["grok", "Grok"],
  ["kimi", "Kimi"],
  ["minimax", "MiniMax"],
  ["ollama", "Ollama"],
  ["searxng", "SearXNG"],
];

const KEY_ALIASES: Record<string, string> = { google: "gemini", xai: "grok", moonshot: "kimi" };

function isServerAddress(value: string): boolean {
  if (!/^https?:\/\/\S+$/i.test(value)) return false;
  try {
    return Boolean(new URL(value).hostname);
  } catch {
    return false;
  }
}

function isApiProvider(id: string): id is WebSearchProviderChoice {
  return PROVIDERS.some(([provider]) => provider === id);
}

function hasSavedKey(keys: Record<string, string> | undefined, provider: string): boolean {
  return Object.entries(keys ?? {}).some(([slug, key]) => {
    const id = slug.trim().toLowerCase();
    return (KEY_ALIASES[id] ?? id) === provider && typeof key === "string" && Boolean(key.trim());
  });
}

function Toggle({ id, checked, disabled, onChange }: {
  id: "enabled" | "research" | "background" | "peers";
  checked: boolean;
  disabled: boolean;
  onChange: (next: boolean) => void;
}) {
  const t = useT();
  const label = t(`settings.ai.webSearch.${id}`);
  return (
    <div className="settings-row">
      <div>
        <div className="settings-row-label">{label}</div>
        <div className="settings-row-hint">{t(`settings.ai.webSearch.${id}Desc`)}</div>
      </div>
      <label className="toggle-switch">
        <input
          type="checkbox"
          aria-label={label}
          checked={checked}
          disabled={disabled}
          data-testid={`web-search-${id}`}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="slider" />
      </label>
    </div>
  );
}

export function WebSearchSettings({
  nodeConfig,
  refreshNodeConfig,
}: {
  nodeConfig: NodeConfig | null | undefined;
  refreshNodeConfig: () => Promise<void>;
}) {
  const t = useT();
  const nodeService = useNodeService();
  const [pendingProvider, setPendingProvider] = useState<string | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!nodeConfig || !nodeService.saveWebSearchEnabled) return null;

  const enabled = nodeConfig.webSearchEnabled ?? true;
  const research = nodeConfig.webSearchResearch ?? true;
  const saved = nodeConfig.webSearchProvider && isApiProvider(nodeConfig.webSearchProvider) ? nodeConfig.webSearchProvider : "duckduckgo";
  const provider = pendingProvider ?? saved;
  const keySaved = hasSavedKey(nodeConfig.skillApiKeys, provider);
  const server = provider === "searxng";
  const keyValid = server ? isServerAddress(apiKey.trim()) : Boolean(apiKey.trim());

  const save = async (nextEnabled: boolean, options: WebSearchSettingsOptions) => {
    setBusy(true);
    setFailed(false);
    try {
      const result = await nodeService.saveWebSearchEnabled?.(nextEnabled, options);
      if (result && !result.ok) throw new Error("save failed");
      await refreshNodeConfig();
      if (options.provider !== undefined || !nextEnabled) {
        setPendingProvider(null);
        setApiKey("");
      }
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const chooseProvider = (next: string) => {
    setApiKey("");
    if (next === saved) {
      setPendingProvider(null);
      return;
    }
    const choice = next as WebSearchProviderChoice;
    // Selecting an API provider without a key waits until the key is entered.
    if (choice === "duckduckgo" || hasSavedKey(nodeConfig.skillApiKeys, choice)) {
      void save(enabled, { provider: choice });
    } else {
      setPendingProvider(choice);
    }
  };

  return (
    <section className="settings-section" data-testid="web-search-settings">
      <h4>{t("settings.ai.webSearch.heading")}</h4>
      <p className="section-desc">{t("settings.ai.webSearch.desc")}</p>
      <Toggle id="enabled" checked={enabled} disabled={busy} onChange={(next) => void save(next, { research })} />
      {enabled ? (
        <>
          <Toggle id="research" checked={research} disabled={busy} onChange={(next) => void save(enabled, { research: next })} />
          <Toggle
            id="background"
            checked={nodeConfig.webSearchBackground ?? false}
            disabled={busy}
            onChange={(next) => void save(enabled, { background: next })}
          />
          <Toggle
            id="peers"
            checked={nodeConfig.webSearchPeers ?? false}
            disabled={busy}
            onChange={(next) => void save(enabled, { peers: next })}
          />
          <div className="form-group" style={{ marginTop: 12 }}>
            <label htmlFor="web-search-provider">{t("settings.ai.webSearch.provider")}</label>
            <select
              id="web-search-provider"
              value={provider}
              disabled={busy}
              onChange={(e) => chooseProvider(e.target.value)}
            >
              <option value="duckduckgo">{t("settings.ai.webSearch.providerDefault")}</option>
              {PROVIDERS.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
            <small>
              {isApiProvider(provider) ? t("settings.ai.webSearch.providerApiHint") : t("settings.ai.webSearch.providerDefaultHint")}
            </small>
          </div>
          {isApiProvider(provider) ? (
            <div className="form-group">
              <label htmlFor="web-search-api-key">{t(server ? "settings.ai.webSearch.serverAddress" : "settings.ai.webSearch.apiKey")}</label>
              <input
                id="web-search-api-key"
                type={server ? "url" : "password"}
                autoComplete="off"
                value={apiKey}
                disabled={busy}
                placeholder={
                  server
                    ? keySaved ? t("settings.ai.webSearch.serverAddressSaved") : "https://search.example.com"
                    : keySaved ? t("settings.ai.webSearch.apiKeySaved") : t("settings.ai.webSearch.apiKeyPlaceholder")
                }
                onChange={(e) => setApiKey(e.target.value)}
              />
              {server ? <small>{t("settings.ai.webSearch.serverAddressHint")}</small> : null}
              <div className="settings-buttons">
                <button
                  type="button"
                  className="settings-save-btn"
                  disabled={busy || !keyValid}
                  onClick={() => void save(enabled, { provider, apiKey: apiKey.trim() })}
                >
                  {t(server ? "settings.ai.webSearch.saveAddress" : "settings.ai.webSearch.saveKey")}
                </button>
                {keySaved ? (
                  <button
                    type="button"
                    className="settings-cancel-btn"
                    disabled={busy}
                    onClick={() => void save(enabled, { provider, apiKey: "" })}
                  >
                    {t(server ? "settings.ai.webSearch.removeAddress" : "settings.ai.webSearch.removeKey")}
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}
        </>
      ) : null}
      {failed ? <span className="settings-save-error">{t("settings.ai.webSearch.saveFailed")}</span> : null}
    </section>
  );
}

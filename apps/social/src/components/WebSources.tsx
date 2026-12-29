import type { WebSource } from "@envoymesh/api";
import { useT } from "../context/I18nContext.js";

function hostOf(url: string): string | undefined {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return undefined;
    return parsed.hostname.replace(/^www\./, "");
  } catch {
    return undefined;
  }
}

export function WebSources({ sources }: { sources: WebSource[] }) {
  const t = useT();
  const items = sources
    .map((source) => ({ ...source, host: hostOf(source.url) }))
    .filter((source) => source.host);
  if (items.length === 0) return null;
  return (
    <div className="web-sources" data-testid="ai-web-sources">
      <span className="web-sources__label">{t("settings.ai.webSearch.sources")}</span>
      <ul className="web-sources__list">
        {items.map((source) => (
          <li key={source.url}>
            <a href={source.url} target="_blank" rel="noreferrer" title={source.title} className="web-sources__link">
              <span className="web-sources__title">{source.title || source.host}</span>
              <span className="web-sources__host">{source.host}</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

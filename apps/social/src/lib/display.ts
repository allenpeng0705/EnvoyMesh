import type { BondRecord } from "@envoymesh/api";
import type { TFunction } from "../context/i18n-context.js";

/** Display label for a bond contact. */
export function contactLabel(contact: Partial<BondRecord> & { peerOwnerId: string }): string {
  const d = contact.displayName?.trim();
  if (d) return d;
  if (contact.libp2pPeerId?.trim()) return contact.libp2pPeerId.trim();
  return contact.peerOwnerId;
}

/** Display label for a message sender. */
export function peerDisplayLabel(sender: { displayName?: string; nodeId?: string }): string {
  return sender.displayName?.trim() || sender.nodeId?.trim() || "Peer";
}

/** Truncate long owner/peer ids for compact UI labels. */
export function shortOwnerId(id: string, max = 14): string {
  if (id.length <= max) return id;
  return `${id.slice(0, max)}…`;
}

/**
 * Map server-side KB/MCP machine error codes (`mcp_http_403`, `mcp_rpc: …`,
 * `vault_missing`, …) to localized, end-user copy. Raw codes stay available
 * in audit logs and status fields for developers.
 */
export function friendlyKbError(t: TFunction, raw: string): string {
  const msg = raw.trim();
  if (msg === "mcp_url_missing") return t("knowledge.errors.mcpUrlMissing");
  if (msg === "mcp_url_invalid" || msg === "mcp_url_protocol") {
    return t("knowledge.errors.mcpUrlInvalid");
  }
  if (msg === "mcp_disabled") return t("knowledge.errors.mcpDisabled");
  if (msg === "vault_missing") return t("knowledge.errors.importVaultMissing");
  if (msg === "no_linked_vaults") return t("knowledge.errors.importNoLinkedVaults");
  if (msg === "no_paths") return t("knowledge.errors.importNoPaths");
  const http = /^mcp_http_(\d+)$/.exec(msg);
  if (http) return t("knowledge.errors.mcpHttp", { code: http[1]! });
  if (msg.startsWith("mcp_rpc:")) {
    return t("knowledge.errors.mcpRpc", { message: msg.slice("mcp_rpc:".length).trim() });
  }
  if (msg.startsWith("mcp_timeout")) return t("knowledge.errors.mcpTimeout");
  if (msg === "mcp_too_large") return t("knowledge.errors.mcpTooLarge");
  if (msg.startsWith("mcp_fetch:")) {
    return t("knowledge.errors.mcpFetch", { message: msg.slice("mcp_fetch:".length).trim() });
  }
  return t("knowledge.errors.mcpUnknown", { message: msg });
}

/**
 * Map raw embedding-provider errors (arbitrary `Error.message` strings) to
 * localized, end-user copy for the common deterministic cases. Returns
 * `undefined` when nothing matches — callers fall back to the raw message,
 * which stays valuable to developers for anything unrecognized.
 */
export function friendlyEmbedError(t: TFunction, raw: string): string | undefined {
  const msg = raw.trim();
  if (!msg) return undefined;
  if (
    /\b(401|403)\b|unauthorized|invalid api key|incorrect api key|authentication failed|forbidden/i.test(
      msg,
    )
  ) {
    return t("settings.ai.rag.embedErrorAuth");
  }
  if (/\b429\b|rate.?limit|quota exceeded|insufficient_quota/i.test(msg)) {
    return t("settings.ai.rag.embedErrorRateLimited");
  }
  if (/\b404\b|model.*not found|does not exist|no such model|not found/i.test(msg)) {
    return t("settings.ai.rag.embedErrorModelMissing");
  }
  if (
    /ECONNREFUSED|ENOTFOUND|EAI_AGAIN|ECONNRESET|ECONNABORTED|fetch failed|network|socket hang up|connection refused/i.test(
      msg,
    )
  ) {
    return t("settings.ai.rag.embedErrorUnreachable");
  }
  if (/timeout|timed out|ETIMEDOUT|deadline exceeded/i.test(msg)) {
    return t("settings.ai.rag.embedErrorTimeout");
  }
  return undefined;
}

/** Suggested interest topics shown in search and profile views. */
export const SUGGESTED_TOPICS = [
  "music", "tech", "art", "science", "gaming",
  "movies", "books", "travel", "food", "fitness",
  "news", "sports", "fashion", "photography", "coding",
];

/**
 * Grouped version of {@link SUGGESTED_TOPICS} used by the first-run setup
 * interests step. A flat 15-item row reads as a wall of chips; splitting
 * into 4 categories with labels gives the user a sense of where to look
 * for what. Order matters: each topic in a category appears in the order
 * listed. Custom (user-typed) interests land in a synthetic "Your picks"
 * category rendered separately so they never get hidden by the suggested
 * list scrolling.
 *
 * Icon choice: kept to single-glyph emoji that render in the system font
 * (no emoji font dependency on Linux/Tauri WebView). The list reads
 * consistently cross-platform; if a glyph is missing on some
 * environment it degrades to a tofu box, not an empty space.
 */
export interface InterestCategory {
  /** Stable id for React keys + tests. */
  id: string;
  /** Human label. Localized at the call site. */
  label: string;
  /** Single-glyph icon — emoji works in Tauri WebView and browser. */
  icon: string;
  /** Topic slugs in display order. */
  topics: string[];
}

export const INTEREST_CATEGORIES: readonly InterestCategory[] = [
  { id: "creative",  label: "Creative",     icon: "🎨", topics: ["art", "photography", "music", "fashion"] },
  { id: "tech",      label: "Tech",         icon: "💻", topics: ["tech", "coding", "science", "gaming"] },
  { id: "entertainment", label: "Entertainment", icon: "🎬", topics: ["movies", "books", "news"] },
  { id: "lifestyle", label: "Lifestyle",    icon: "🏃", topics: ["travel", "food", "fitness", "sports"] },
] as const;

/** Plain-language bond level for contact lists. */
export function bondLevelLabel(t: TFunction, level: string | undefined): string {
  switch (level) {
    case "direct":
      return t("display.bondLevel.direct", "Friend");
    case "referred":
      return t("display.bondLevel.referred", "Introduced");
    case "public":
      return t("display.bondLevel.public", "New contact");
    case "blocked":
      return t("display.bondLevel.blocked", "Blocked");
    default:
      return level ?? t("display.bondLevel.unknown", "Contact");
  }
}

/** mDNS discovery often lacks real names — show a friendly label instead of "Peer 12D3…". */
export function nearbyPeerLabel(
  t: TFunction,
  displayName: string | undefined,
  nodeId: string,
): string {
  const name = displayName?.trim();
  if (!name || /^Peer [A-Za-z0-9]{6,}/.test(name)) {
    return t("display.nearbyPeerFallback", "Someone nearby");
  }
  return name;
}

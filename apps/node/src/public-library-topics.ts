/**
 * Stranger-safe public catalog topics (Wave 2C).
 * Advertise titles of *public published* library items as DHT/relay topics
 * so strangers can discover *what exists* without bonding. Bytes stay behind
 * knowledge.query / library.read rate limits.
 */

import { interestTopicFor } from "./capability-discovery.js";

const MAX_PUBLIC_LIBRARY_TOPICS = 12;

/** Normalize a published title into a discovery interest topic. */
export function publicLibraryTopicForTitle(title: string): string | undefined {
  const cleaned = title.trim().replace(/\s+/g, " ").slice(0, 80);
  if (!cleaned) return undefined;
  // Reuse interest slug so Search "by topic" matches library titles too.
  return interestTopicFor(cleaned) || undefined;
}

export function collectPublicLibraryTopics(
  entries: ReadonlyArray<{ title?: string; sensitivity?: string; published?: boolean }>,
  limit = MAX_PUBLIC_LIBRARY_TOPICS,
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const entry of entries) {
    if (entry.published === false) continue;
    if (entry.sensitivity && entry.sensitivity !== "public") continue;
    const topic = publicLibraryTopicForTitle(entry.title ?? "");
    if (!topic || seen.has(topic)) continue;
    seen.add(topic);
    out.push(topic);
    if (out.length >= limit) break;
  }
  return out;
}

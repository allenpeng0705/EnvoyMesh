import {
  type ChatMessage,
  ENVOY_AI_THREAD_KEY,
  OWNER_FAMILY_PROFILE_ID,
  envoyAiThreadKeyForProfile,
  isEnvoyAiThreadKey,
  parseEnvoyAiConversationId,
  threadVisibleTo,
} from "@envoymesh/api";

import { resetOpenClawEnvoyAiSessions } from "../openclaw-envoyai-session-reset.js";
import { FileStore } from "./files.js";
import { RESTRICTED_AGENT_ID } from "./gateway.js";
import { sessionIdFor } from "./turn.js";

/** Stored EnvoyAI thread keys behind a client's key, or undefined for other chats. */
export function envoyAiStoredKeys(key: string, profileId: string): string[] | undefined {
  if (key === "envoyai" || key === ENVOY_AI_THREAD_KEY) {
    const scoped = envoyAiThreadKeyForProfile(profileId);
    return profileId === OWNER_FAMILY_PROFILE_ID ? [ENVOY_AI_THREAD_KEY, scoped] : [scoped];
  }
  if (!isEnvoyAiThreadKey(key)) return undefined;
  return threadVisibleTo(key, profileId) ? [key] : [];
}

export async function resetEnvoyAiSession(productDir: string, key: string, profileId: string): Promise<void> {
  const conversationId = parseEnvoyAiConversationId(key);
  if (!conversationId && profileId === OWNER_FAMILY_PROFILE_ID) {
    await resetOpenClawEnvoyAiSessions(productDir, { exclude: ":eai-" });
    return;
  }
  await resetOpenClawEnvoyAiSessions(productDir, {
    agentId: profileId === OWNER_FAMILY_PROFILE_ID ? "main" : RESTRICTED_AGENT_ID,
    only: `:${sessionIdFor(profileId, conversationId)}`,
  });
}

/** Deletes the reply files attached to messages in an EnvoyAI thread. */
export async function removeEnvoyAiFiles(
  productDir: string,
  store: { listThread(key: string, limit?: number): Promise<unknown[]> },
  key: string,
  messageId?: string,
): Promise<void> {
  const rows = (await store.listThread(key, 5000)) as ChatMessage[];
  const ids = rows
    .filter((row) => !messageId || row.messageId === messageId)
    .flatMap((row) => row.metadata?.assistantTurn?.files?.map((f) => f.id) ?? []);
  if (ids.length) await new FileStore(productDir).remove(ids);
}

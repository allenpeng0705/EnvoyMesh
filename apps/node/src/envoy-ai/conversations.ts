import { randomBytes } from "node:crypto";

import type { EnvoyAiConversation } from "@envoymesh/api";

import { JsonFile } from "./store.js";

const MAX_CONVERSATIONS = 200;

export class ConversationStore {
  private readonly file: JsonFile<Record<string, EnvoyAiConversation[]>>;

  constructor(dir: string) {
    this.file = new JsonFile(dir, "conversations.json", () => ({}));
  }

  list(profileId: string): EnvoyAiConversation[] {
    return [...(this.file.get()[profileId] ?? [])].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  get(profileId: string, id: string): EnvoyAiConversation {
    const found = this.file.get()[profileId]?.find((c) => c.id === id);
    if (!found) throw new Error("That conversation no longer exists.");
    return found;
  }

  create(profileId: string, title = ""): EnvoyAiConversation {
    const list = this.file.get()[profileId] ?? [];
    if (list.length >= MAX_CONVERSATIONS) throw new Error("You have too many conversations. Delete an old one first.");
    const now = new Date().toISOString();
    const conversation = { id: randomBytes(6).toString("hex"), title: clean(title), createdAt: now, updatedAt: now };
    this.write(profileId, [...list, conversation]);
    return conversation;
  }

  rename(profileId: string, id: string, title: string): EnvoyAiConversation {
    return this.update(profileId, id, { title: clean(title) });
  }

  touch(profileId: string, id: string, message: string): void {
    const current = this.get(profileId, id);
    this.update(profileId, id, {
      updatedAt: new Date().toISOString(),
      title: current.title || titleFrom(message),
    });
  }

  remove(profileId: string, id: string): void {
    this.get(profileId, id);
    this.write(profileId, (this.file.get()[profileId] ?? []).filter((c) => c.id !== id));
  }

  private update(profileId: string, id: string, patch: Partial<EnvoyAiConversation>): EnvoyAiConversation {
    const next = { ...this.get(profileId, id), ...patch };
    this.write(profileId, (this.file.get()[profileId] ?? []).map((c) => (c.id === id ? next : c)));
    return next;
  }

  private write(profileId: string, list: EnvoyAiConversation[]): void {
    this.file.set({ ...this.file.get(), [profileId]: list });
  }
}

/** A title from the user's own words, without attachment or terminal details. */
function titleFrom(message: string): string {
  const marker = "Attached files (on home node):";
  const text = message.replace(/^\[correlationId=[^\]]*\]\s*/, "");
  const at = text.indexOf(marker);
  const own = (at < 0 ? text : text.slice(0, at)).replace(/\s+/g, " ").trim();
  const file = at < 0 ? "" : /--- file: (.+?) \(/.exec(text.slice(at))?.[1] ?? "";
  return clean((own || file).slice(0, 48));
}

function clean(title: string): string {
  return title.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 80);
}

import { createHash } from "node:crypto";

import type { EnvoyAiFile, EnvoyAiProgress, EnvoyAiProgressStage } from "@envoymesh/api";
import { stripModelThinking } from "@envoymesh/api";

import type { WebSearchTurn } from "../web-search/turn.js";

export const ENVOY_AI_STOPPED = "EnvoyAI reply stopped";

/** State of one EnvoyAI request sent to the gateway. */
export class EnvoyAiTurn {
  readonly approvalIds: string[] = [];
  readonly files: EnvoyAiFile[] = [];
  restricted = false;
  /** A restricted team job may also read public web pages. */
  webFetch = false;
  /** The reply is shown in an EnvoyAI chat, so files and approvals can go with it. */
  inChat = false;
  /** The conversation was deleted while this reply ran. */
  discarded = false;
  readonly controller = new AbortController();
  session?: string;
  correlationId?: string;
  stopped = false;
  text = "";
  stage: EnvoyAiProgressStage = "thinking";
  abort?: () => void;
  private lastEmit = 0;

  constructor(
    readonly id: string,
    readonly profileId = "owner",
    readonly conversationId = "",
    private readonly emit?: (progress: EnvoyAiProgress) => void,
  ) {}

  get interactive(): boolean {
    return this.emit !== undefined;
  }

  progress(stage: EnvoyAiProgressStage, text?: string): void {
    if (!this.emit || this.stopped) return;
    if (text !== undefined) this.text = stripModelThinking(text);
    const changed = stage !== this.stage;
    this.stage = stage;
    const now = Date.now();
    if (!changed && now - this.lastEmit < 150) return;
    this.lastEmit = now;
    this.emit({ profileId: this.profileId, conversationId: this.conversationId, turnId: this.id, stage, text: this.text });
  }

  finish(): void {
    this.emit?.({ profileId: this.profileId, conversationId: this.conversationId, turnId: this.id, stage: "done" });
  }

  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    this.controller.abort();
    this.abort?.();
  }

  /** Waits for `work`, giving up as soon as the reply is stopped. */
  untilStopped<T>(work: () => Promise<T>): Promise<T> {
    if (this.stopped) return Promise.reject(new Error(ENVOY_AI_STOPPED));
    const signal = this.controller.signal;
    return new Promise<T>((ok, fail) => {
      const onStop = () => fail(new Error(ENVOY_AI_STOPPED));
      signal.addEventListener("abort", onStop, { once: true });
      let running: Promise<T>;
      try {
        running = work();
      } catch (error) {
        running = Promise.reject(error);
      }
      running.then(ok, fail).finally(() => signal.removeEventListener("abort", onStop));
    });
  }
}

export function envoyAiTurnOf(turn: WebSearchTurn | undefined): EnvoyAiTurn | undefined {
  return turn?.envoyAi;
}

export function sessionIdFor(profileId: string, conversationId: string): string {
  const owner = createHash("sha256").update(profileId).digest("hex").slice(0, 12);
  return `eai-${owner}-${conversationId || "main"}`;
}

export function stageForTool(name: string): EnvoyAiProgressStage {
  const tool = name.toLowerCase();
  if (tool.includes("search") || tool.includes("knowledge") || tool.includes("discover")) return "searching";
  if (tool.includes("browser") || tool.includes("web_fetch")) return "browsing";
  if (/file|read|write|edit|document|print|note|vault/.test(tool)) return "files";
  return "working";
}

/** The EnvoyAI request currently running in the gateway. */
let current: EnvoyAiTurn | undefined;
const running = new Set<EnvoyAiTurn>();

export function currentEnvoyAiTurn(): EnvoyAiTurn | undefined {
  return current;
}

export async function withGatewayTurn<T>(turn: EnvoyAiTurn, run: () => Promise<T>): Promise<T> {
  if (turn.stopped) throw new Error(ENVOY_AI_STOPPED);
  current = turn;
  try {
    return await run();
  } finally {
    turn.abort = undefined;
    if (current === turn) current = undefined;
  }
}

export function trackEnvoyAiTurn(turn: EnvoyAiTurn): () => void {
  running.add(turn);
  return () => running.delete(turn);
}

export function stopEnvoyAiTurn(profileId: string, conversationId: string, discard = false): boolean {
  let stopped = false;
  for (const turn of running) {
    if (turn.profileId === profileId && turn.conversationId === conversationId && (discard || turn.interactive)) {
      if (discard) turn.discarded = true;
      turn.stop();
      stopped = true;
    }
  }
  return stopped;
}

export function envoyAiProgressOf(profileId: string, conversationId: string): EnvoyAiProgress | null {
  for (const turn of running) {
    if (turn.interactive && !turn.stopped && turn.profileId === profileId && turn.conversationId === conversationId) {
      return { profileId, conversationId, turnId: turn.id, stage: turn.stage, text: turn.text };
    }
  }
  return null;
}

export function findEnvoyAiTurn(correlationId: string): EnvoyAiTurn | undefined {
  return current?.correlationId === correlationId ? current : undefined;
}

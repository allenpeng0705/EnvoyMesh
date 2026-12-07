import { describe, expect, it } from "vitest";
import { friendlyEmbedError } from "../../src/lib/display.js";
import type { TFunction } from "../../src/context/i18n-context.js";

/** Stub `t` — returns the key so tests verify which localized string was picked. */
const t = ((key: string) => key) as TFunction;

describe("friendlyEmbedError", () => {
  it("maps auth failures (401/403, key rejection)", () => {
    expect(friendlyEmbedError(t, "Request failed with status 401")).toBe(
      "settings.ai.rag.embedErrorAuth",
    );
    expect(friendlyEmbedError(t, "Incorrect API key provided: sk-…")).toBe(
      "settings.ai.rag.embedErrorAuth",
    );
    expect(friendlyEmbedError(t, "403 Forbidden")).toBe("settings.ai.rag.embedErrorAuth");
  });

  it("maps rate limiting (429, quota)", () => {
    expect(friendlyEmbedError(t, "Request failed with status 429")).toBe(
      "settings.ai.rag.embedErrorRateLimited",
    );
    expect(friendlyEmbedError(t, "Rate limit reached for requests")).toBe(
      "settings.ai.rag.embedErrorRateLimited",
    );
  });

  it("maps missing model / endpoint (404, not found)", () => {
    expect(friendlyEmbedError(t, 'model "nomic-embed" not found, try pulling it first')).toBe(
      "settings.ai.rag.embedErrorModelMissing",
    );
    expect(friendlyEmbedError(t, "Request failed with status 404")).toBe(
      "settings.ai.rag.embedErrorModelMissing",
    );
  });

  it("maps unreachable providers (connection/DNS/fetch)", () => {
    expect(friendlyEmbedError(t, "connect ECONNREFUSED 127.0.0.1:11434")).toBe(
      "settings.ai.rag.embedErrorUnreachable",
    );
    expect(friendlyEmbedError(t, "getaddrinfo ENOTFOUND api.example.com")).toBe(
      "settings.ai.rag.embedErrorUnreachable",
    );
    expect(friendlyEmbedError(t, "fetch failed")).toBe("settings.ai.rag.embedErrorUnreachable");
  });

  it("maps timeouts", () => {
    expect(friendlyEmbedError(t, "The request timed out after 30000ms")).toBe(
      "settings.ai.rag.embedErrorTimeout",
    );
    expect(friendlyEmbedError(t, "connect ETIMEDOUT 10.0.0.2:443")).toBe(
      "settings.ai.rag.embedErrorTimeout",
    );
  });

  it("returns undefined for unrecognized messages (caller keeps the raw text)", () => {
    expect(friendlyEmbedError(t, "cuda out of memory")).toBeUndefined();
    expect(friendlyEmbedError(t, "")).toBeUndefined();
  });
});

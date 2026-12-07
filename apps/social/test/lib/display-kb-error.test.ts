import { describe, expect, it } from "vitest";
import { friendlyKbError } from "../../src/lib/display.js";
import type { TFunction } from "../../src/context/i18n-context.js";

/** Stub `t` — returns the key (plus params) so tests verify both the key
 *  selection and the interpolated values passed through. */
const t = ((key: string, params?: Record<string, string>) =>
  params ? `${key} ${JSON.stringify(params)}` : key) as TFunction;

describe("friendlyKbError", () => {
  it("maps MCP machine codes to localized keys", () => {
    expect(friendlyKbError(t, "mcp_url_missing")).toBe("knowledge.errors.mcpUrlMissing");
    expect(friendlyKbError(t, "mcp_url_invalid")).toBe("knowledge.errors.mcpUrlInvalid");
    expect(friendlyKbError(t, "mcp_url_protocol")).toBe("knowledge.errors.mcpUrlInvalid");
    expect(friendlyKbError(t, "mcp_disabled")).toBe("knowledge.errors.mcpDisabled");
    expect(friendlyKbError(t, "mcp_http_403")).toBe(
      'knowledge.errors.mcpHttp {"code":"403"}',
    );
    expect(friendlyKbError(t, "mcp_rpc: boom")).toBe(
      'knowledge.errors.mcpRpc {"message":"boom"}',
    );
    expect(friendlyKbError(t, "mcp_timeout_8000ms")).toBe("knowledge.errors.mcpTimeout");
    expect(friendlyKbError(t, "mcp_too_large")).toBe("knowledge.errors.mcpTooLarge");
    expect(friendlyKbError(t, "mcp_fetch: conn refused")).toBe(
      'knowledge.errors.mcpFetch {"message":"conn refused"}',
    );
  });

  it("maps import failure reasons", () => {
    expect(friendlyKbError(t, "vault_missing")).toBe("knowledge.errors.importVaultMissing");
    expect(friendlyKbError(t, "no_linked_vaults")).toBe("knowledge.errors.importNoLinkedVaults");
    expect(friendlyKbError(t, "no_paths")).toBe("knowledge.errors.importNoPaths");
  });

  it("falls back to the unknown key with the raw message", () => {
    expect(friendlyKbError(t, "something_else")).toBe(
      'knowledge.errors.mcpUnknown {"message":"something_else"}',
    );
  });
});

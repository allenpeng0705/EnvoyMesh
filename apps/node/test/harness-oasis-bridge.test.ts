import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OASIS_TOOLS, ToolRegistry } from "@envoymesh/envoy-harness";
import { ENVOY_TOOL_CATALOG } from "@envoymesh/openclaw-runtime";

import {
  executeMeshBrowserTool,
  executeMeshPrintTool,
  oasisPlaywrightCompatAvailable,
  registerCodingOasisTools,
  toOasisNativeArgs,
  toOasisPrintArgs,
} from "../src/harness-oasis-bridge.js";
import {
  MESH_BROWSER_ACTIONS,
  MESH_OASIS_TOOLS,
  ensureOasisWorkspaceCwd,
  initHarnessOasisEnv,
} from "../src/mesh-oasis-tools.js";
import { executeTool } from "../src/tool-registry.js";

type NativeArgs = { action: string; params?: Record<string, unknown> };
const nativeTool = OASIS_TOOLS.find((tool) => tool.name === "oasis_native")!;
const nativeExecute = nativeTool as unknown as {
  execute(args: NativeArgs, ctx: { session: { id: string } }): Promise<{ content: string; isError?: boolean }>;
};

function encoded(data: Record<string, unknown>) {
  return { content: `${String(data.text)}\n${JSON.stringify(data)}`, ...(data.ok === false ? { isError: true } : {}) };
}

describe("harness Oasis bridge", () => {
  let dir: string;
  const previousAuth = process.env.ENVOY_OASIS_AUTH_DIR;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "envoy-oasis-"));
    delete process.env.ENVOY_OASIS_AUTH_DIR;
    initHarnessOasisEnv({ stateDir: dir });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    rmSync(dir, { recursive: true, force: true });
    if (previousAuth === undefined) delete process.env.ENVOY_OASIS_AUTH_DIR;
    else process.env.ENVOY_OASIS_AUTH_DIR = previousAuth;
  });

  it("records the auth dir and creates the workspace on first use", () => {
    expect(process.env.ENVOY_OASIS_AUTH_DIR).toBe(join(dir, "oasis-auth"));
    expect(existsSync(join(dir, "oasis-auth"))).toBe(false);
    expect(existsSync(join(dir, "oasis-workspace"))).toBe(false);
    expect(ensureOasisWorkspaceCwd()).toBe(join(dir, "oasis-workspace"));
    expect(existsSync(join(dir, "oasis-workspace"))).toBe(true);
  });

  it("registers native-first Oasis tools on a Coding registry", () => {
    const tools = new ToolRegistry();
    registerCodingOasisTools(tools);
    const names = tools.list().map((tool) => tool.name);
    expect(names[0]).toBe("oasis_native");
    expect(names).toContain("oasis_print");
    expect(names.includes("browser_navigate")).toBe(oasisPlaywrightCompatAvailable());
    expect(names.includes("oasis_browser")).toBe(oasisPlaywrightCompatAvailable());
  });

  it("maps every mesh.browser action onto a valid oasis_native call", () => {
    for (const action of MESH_BROWSER_ACTIONS) {
      const args = toOasisNativeArgs({
        action,
        url: "https://example.com",
        target: action === "wait" ? "Welcome" : "@e5",
        text: "Enter",
      });
      expect(nativeTool.parameters.safeParse(args).success, action).toBe(true);
    }
    expect(toOasisNativeArgs({ action: "click", target: "BUTTON:Save", index: 1 })).toEqual({
      action: "act",
      params: { operation: "click", target: "BUTTON:Save", index: 1 },
    });
    expect(toOasisNativeArgs({ action: "fill", target: "@e2", text: "hi" })).toEqual({
      action: "call",
      method: "Oasis.typeIntoHandle",
      params: { handle: "@e2", text: "hi", clear: true },
    });
  });

  it("does not pass through privileged Oasis options", async () => {
    const args = toOasisNativeArgs({
      action: "open",
      url: "https://example.com",
      options: { allowPrivateNetwork: true, auth: "saved" },
      method: "Oasis.setInputFiles",
    });
    expect(args).toEqual({
      action: "open",
      url: "https://example.com",
      options: { backend: "sdk", headless: true, allowPrivateNetwork: false },
    });
    for (const action of ["eval", "call", "auth", "scenario", "load_html"]) {
      expect((await executeMeshBrowserTool({ action })).ok).toBe(false);
    }
    expect(
      toOasisPrintArgs({ url: "https://example.com", options: { allowPrivateNetwork: true, cookiesFile: "c" } }),
    ).toEqual({ url: "https://example.com", format: "pdf", options: { allowPrivateNetwork: false } });
  });

  it("reuses one browser session and returns decoded text", async () => {
    const sessions: string[] = [];
    vi.spyOn(nativeExecute, "execute").mockImplementation(async (args, ctx) => {
      sessions.push(ctx.session.id);
      return encoded({ ok: true, text: `${args.action} done` });
    });
    const opened = await executeMeshBrowserTool({ action: "open", url: "https://example.com" });
    expect(opened).toEqual({ ok: true, result: { text: "open done\nobserve done" } });
    await executeMeshBrowserTool({ action: "status" });
    expect(new Set(sessions).size).toBe(1);
  });

  it("reports failed handle actions as errors", async () => {
    vi.spyOn(nativeExecute, "execute").mockResolvedValue(
      encoded({ ok: true, text: "returned", result: { ok: false, reason: "unknown-handle" } }),
    );
    expect(await executeMeshBrowserTool({ action: "click", target: "@e99" })).toEqual({
      ok: false,
      error: "unknown-handle",
    });
  });

  it("scrolls to a text target and rejects handles for wait", async () => {
    const calls: NativeArgs[] = [];
    vi.spyOn(nativeExecute, "execute").mockImplementation(async (args) => {
      calls.push(args);
      return args.action === "act"
        ? encoded({ ok: true, text: "found", result: { total: 1, elements: [{ handle: "@e7" }] } })
        : encoded({ ok: true, text: "scrolled" });
    });
    expect(await executeMeshBrowserTool({ action: "scroll", target: "BUTTON:Bottom" })).toEqual({
      ok: true,
      result: { text: "scrolled" },
    });
    expect(calls[1]?.params).toEqual({ handle: "@e7", align: "center" });
    expect((await executeMeshBrowserTool({ action: "wait", target: "@e7" })).error).toMatch(/handle/);
  });

  it("falls back to an option value when a handle select label is missing", async () => {
    const seen: unknown[] = [];
    vi.spyOn(nativeExecute, "execute").mockImplementation(async (args) => {
      seen.push(args.params);
      return args.params?.label !== undefined
        ? encoded({ ok: true, text: "miss", result: { ok: false, reason: "option-not-found" } })
        : encoded({ ok: true, text: "selected" });
    });
    expect((await executeMeshBrowserTool({ action: "select", target: "@e3", text: "g" })).ok).toBe(true);
    expect(seen[1]).toEqual({ handle: "@e3", value: "g" });
  });

  it("saves text print formats to a file by default", () => {
    expect(toOasisPrintArgs({ html: "<p>hi</p>", format: "sdl-json" }).path).toMatch(
      /^\.oasis\/exports\/oasis-print-.+\.sdl\.json$/,
    );
    expect(toOasisPrintArgs({ html: "<p>hi</p>", format: "html", path: "page.html" }).path).toBe("page.html");
  });

  it("rejects incomplete mesh.browser and mesh.print calls", async () => {
    expect((await executeMeshBrowserTool({})).ok).toBe(false);
    expect((await executeMeshBrowserTool({ action: "open" })).error).toMatch(/url/);
    expect((await executeMeshPrintTool({ format: "pdf" })).error).toMatch(/url or html/);
  });

  it("runs mesh.browser through the tool registry", async () => {
    const result = await executeTool(
      "mesh.browser",
      { action: "status" },
      {
        trustStore: {} as never,
        peerDirectoryStore: {} as never,
        taskStore: { appendAuditEvent: async () => {} } as never,
        agentIdentity: {} as never,
        ownerIdentity: { ownerId: "envoy:owner:oasis" },
        agentCredential: {} as never,
      },
    );
    expect(result.ok).toBe(true);
    expect(result.result).toMatchObject({ active: false });
  });

  it("keeps the OpenClaw catalog parameters aligned with the registry", () => {
    for (const tool of MESH_OASIS_TOOLS) {
      const catalog = ENVOY_TOOL_CATALOG.find((entry) => entry.name === tool.name)!;
      const keys = (schema: Record<string, unknown>) => Object.keys(schema.properties as object).sort();
      expect(keys(catalog.parameters)).toEqual(keys(tool.paramSchema));
    }
  });
});

/**
 * Host Oasis wiring for EnvoyMesh.
 *
 * Runtime lives in `@envoymesh/envoy-harness` (sibling pin). This module
 * registers Coding tools and maps EnvoyAI's restricted mesh.browser and
 * mesh.print actions onto native Oasis tools.
 */

import { randomBytes } from "node:crypto";
import { existsSync, realpathSync } from "node:fs";
import { readFile, rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  BROWSER_TOOLS,
  InMemorySession,
  OASIS_TOOLS,
  newSessionId,
  type SandboxPolicy,
  type Tool,
  type ToolContext,
  type ToolRegistry,
} from "@envoymesh/envoy-harness";

import {
  MESH_BROWSER_ACTIONS,
  MESH_PDF_PRESETS,
  MESH_PRINT_FORMATS,
  ensureOasisWorkspaceCwd,
} from "./mesh-oasis-tools.js";
import { prepareHtml } from "./web-search/html.js";

type Rec = Record<string, unknown>;

const OASIS_SANDBOX: SandboxPolicy = {
  mode: "workspace-write",
  approval: "never",
  backend: "none",
  writableRoots: [],
  networkAccess: true,
  slashTmpWritable: true,
};

/** Budget for one mesh call, including any follow-up Oasis calls. */
const OASIS_CALL_TIMEOUT_MS = 180_000;
/** Skip the post-open observe when less time remains, since aborting closes the session. */
const OPEN_OBSERVE_MIN_MS = 30_000;

function findPackageDir(fromDir: string, name: string): string | undefined {
  for (let dir = fromDir; ; dir = dirname(dir)) {
    const candidate = join(dir, "node_modules", name);
    if (existsSync(join(candidate, "package.json"))) return candidate;
    if (dirname(dir) === dir) return undefined;
  }
}

/** Playwright-compat tools only work when the harness can load both packages. */
export function oasisPlaywrightCompatAvailable(): boolean {
  const { platform, arch } = process;
  const supported =
    (platform === "darwin" && arch === "arm64") ||
    ((platform === "win32" || platform === "linux") && (arch === "x64" || arch === "arm64"));
  if (!supported) return false;
  const harness = findPackageDir(dirname(fileURLToPath(import.meta.url)), "@envoymesh/envoy-harness");
  if (!harness) return false;
  const root = realpathSync(harness);
  return (
    findPackageDir(root, "playwright-core") !== undefined &&
    findPackageDir(root, "@oasiswww/playwright") !== undefined
  );
}

/** Register native Oasis tools, plus Playwright-compat tools when installed. */
export function registerCodingOasisTools(tools: ToolRegistry): void {
  const available = oasisPlaywrightCompatAvailable()
    ? BROWSER_TOOLS
    : OASIS_TOOLS.filter((tool) => tool.name !== "oasis_browser");
  for (const tool of available) {
    if (!tools.has(tool.name)) tools.register(tool);
  }
}

export type OasisHostToolResult = {
  ok: boolean;
  result?: unknown;
  error?: string;
};

type OasisCall = { ok: boolean; text: string; data: Rec };

let meshSession: { cwd: string; session: InMemorySession } | undefined;

function meshToolContext(abortSignal: AbortSignal): ToolContext {
  const cwd = ensureOasisWorkspaceCwd();
  if (meshSession?.cwd !== cwd) {
    meshSession = {
      cwd,
      session: new InMemorySession(newSessionId(), {
        cwd,
        permissionMode: "workspace-write",
        startedAt: new Date().toISOString(),
      }),
    };
  }
  return { cwd, session: meshSession.session, abortSignal, sandboxPolicy: OASIS_SANDBOX };
}

function decodeOasisResult(content: unknown, isError: boolean): OasisCall {
  const raw =
    typeof content === "string"
      ? content
      : String((content as { text?: unknown } | undefined)?.text ?? "");
  const split = raw.lastIndexOf("\n");
  if (split >= 0) {
    try {
      const data = JSON.parse(raw.slice(split + 1)) as Rec;
      if (data && typeof data === "object" && !Array.isArray(data)) {
        return { ok: !isError && data.ok !== false, text: raw.slice(0, split), data };
      }
    } catch {
      // Plain text result.
    }
  }
  return { ok: !isError, text: raw, data: {} };
}

function friendlyError(text: string): string {
  return text
    .replace(/Call oasis_native action "launch" first\./g, 'Use action "open" with a url first.')
    .replace(/Use action "launch" or "open" first\./g, 'Use action "open" with a url first.')
    .replace(/ Pass options\.allowPrivateNetwork=true only for a trusted local target\./g, "");
}

async function runOasisTool(
  toolName: "oasis_native" | "oasis_print",
  args: Rec,
  deadline: number,
): Promise<OasisCall> {
  const remaining = deadline - Date.now();
  if (remaining <= 0) return { ok: false, text: "The Oasis request timed out. Try again.", data: {} };
  const tool: Tool | undefined = OASIS_TOOLS.find((candidate) => candidate.name === toolName);
  if (!tool) return { ok: false, text: `Oasis tool ${toolName} is not available`, data: {} };
  const parsed = tool.parameters.safeParse(args);
  if (!parsed.success) {
    return {
      ok: false,
      text: parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; "),
      data: {},
    };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), remaining);
  timer.unref?.();
  try {
    const executed = await tool.execute(parsed.data, meshToolContext(controller.signal));
    const call = decodeOasisResult(executed.content, executed.isError === true);
    const inner = call.data.result as Rec | undefined;
    if (call.ok && inner && typeof inner === "object" && inner.ok === false) {
      return {
        ok: false,
        text: String(inner.message ?? inner.reason ?? call.text),
        data: call.data,
      };
    }
    return call;
  } catch (error) {
    return { ok: false, text: error instanceof Error ? error.message : String(error), data: {} };
  } finally {
    clearTimeout(timer);
  }
}

function toHostResult(call: OasisCall): OasisHostToolResult {
  if (!call.ok) return { ok: false, error: friendlyError(call.text) };
  const { outputPath, active } = call.data;
  return {
    ok: true,
    result: {
      text: call.text,
      ...(typeof outputPath === "string" ? { outputPath } : {}),
      ...(typeof active === "boolean" ? { active } : {}),
    },
  };
}

class MeshOasisArgError extends Error {}

function str(params: Rec, key: string): string | undefined {
  const value = params[key];
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function need(params: Rec, key: string, action: string): string {
  const value = str(params, key);
  if (value === undefined) throw new MeshOasisArgError(`${action} requires ${key}`);
  return value;
}

function num(params: Rec, key: string): number | undefined {
  const value = params[key];
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function oneOf<T extends string>(params: Rec, key: string, allowed: readonly T[]): T | undefined {
  const value = str(params, key);
  if (value === undefined) return undefined;
  if (!(allowed as readonly string[]).includes(value)) {
    throw new MeshOasisArgError(`${key} must be one of: ${allowed.join(", ")}`);
  }
  return value as T;
}

function isHandle(target: string): boolean {
  return /^@e\d+$/.test(target);
}

/** Map a mesh.browser request onto one oasis_native call. */
export function toOasisNativeArgs(params: Rec): Rec {
  const action = oneOf(params, "action", MESH_BROWSER_ACTIONS);
  if (!action) throw new MeshOasisArgError("action is required");
  const sessionId = str(params, "sessionId");
  const base: Rec = sessionId ? { sessionId } : {};
  const path = str(params, "path");
  const out: Rec = path ? { ...base, path } : base;
  const fullDocument = params.fullDocument === true;
  const target = str(params, "target");
  const index = num(params, "index");
  const call = (method: string, callParams: Rec): Rec => ({ ...base, action: "call", method, params: callParams });
  const act = (operation: string, actParams: Rec): Rec => ({
    ...base,
    action: "act",
    params: {
      operation,
      target: need(params, "target", action),
      ...(index !== undefined ? { index: Math.trunc(index) } : {}),
      ...actParams,
    },
  });

  switch (action) {
    case "open":
      return {
        ...base,
        action: "open",
        url: need(params, "url", action),
        options: { backend: "sdk", headless: true, allowPrivateNetwork: false },
      };
    case "observe":
      return { ...base, action, params: { mode: fullDocument ? "document" : "viewport" } };
    case "find":
      return { ...base, action, params: { query: str(params, "text") ?? need(params, "target", action), maxResults: 20 } };
    case "click": {
      const t = need(params, "target", action);
      return isHandle(t) ? call("Oasis.clickHandle", { handle: t }) : act("click", {});
    }
    case "type":
    case "fill": {
      const t = need(params, "target", action);
      const text = params.text;
      if (typeof text !== "string") throw new MeshOasisArgError(`${action} requires text`);
      const clear = action === "fill";
      return isHandle(t)
        ? call("Oasis.typeIntoHandle", { handle: t, text, clear })
        : act("type", { text, clear });
    }
    case "select": {
      const t = need(params, "target", action);
      const value = need(params, "text", action);
      return isHandle(t) ? call("Oasis.selectOption", { handle: t, label: value }) : act("select", { value });
    }
    case "press": {
      const key = need(params, "text", action);
      if (!target) return call("Oasis.pressKey", { key });
      return isHandle(target) ? call("Oasis.pressKey", { key, handle: target }) : act("press", { key });
    }
    case "scroll": {
      if (target) {
        if (isHandle(target)) return call("Oasis.scrollToHandle", { handle: target, align: "center" });
        // executeMeshBrowserTool scrolls to the handle this lookup returns.
        const limit = Math.min(Math.max(Math.trunc(index ?? 0), 0) + 1, 200);
        return { ...base, action: "act", params: { operation: "extract", target, limit } };
      }
      return call("Oasis.scroll", { deltaY: num(params, "deltaY") ?? 600 });
    }
    case "back":
    case "forward":
    case "reload":
      return { ...base, action: "history", params: { direction: action } };
    case "wait": {
      const timeoutMs = num(params, "timeoutMs");
      const timeout = timeoutMs !== undefined ? { timeoutMs: Math.min(Math.max(Math.trunc(timeoutMs), 0), 60_000) } : {};
      if (target) {
        if (isHandle(target)) {
          throw new MeshOasisArgError("wait target must be visible text or css:<selector>, not an @e handle");
        }
        return { ...base, action, params: { target, ...timeout } };
      }
      const ms = num(params, "ms") ?? 1000;
      return { ...base, action, params: { ms: Math.min(Math.max(Math.trunc(ms), 0), 60_000) } };
    }
    case "capture":
      if (target && !isHandle(target)) return { ...act("capture", {}), ...out };
      return {
        ...out,
        action,
        params: {
          ...(target ? { handle: target } : {}),
          ...(fullDocument ? { fullDocument } : {}),
        },
      };
    case "export":
      return {
        ...out,
        action,
        params: {
          format: oneOf(params, "format", MESH_PRINT_FORMATS) ?? "pdf",
          ...(fullDocument ? { fullDocument } : {}),
        },
      };
    case "status":
    case "close":
      return { ...base, action };
  }
}

/** Map a mesh.print request onto one oasis_print call. */
export function toOasisPrintArgs(params: Rec): Rec {
  const url = str(params, "url");
  const html = typeof params.html === "string" && params.html.trim() ? params.html : undefined;
  if ((url === undefined) === (html === undefined)) {
    throw new MeshOasisArgError("provide exactly one of url or html");
  }
  const baseUrl = str(params, "baseUrl");
  const format = oneOf(params, "format", MESH_PRINT_FORMATS) ?? "pdf";
  let path = str(params, "path");
  // oasis_print returns these formats inline unless a path is given.
  if (!path && format !== "pdf" && format !== "png") {
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const extension = format === "sdl-json" ? "sdl.json" : format;
    path = `.oasis/exports/oasis-print-${stamp}-${randomBytes(3).toString("hex")}.${extension}`;
  }
  const preset = oneOf(params, "preset", MESH_PDF_PRESETS);
  return {
    ...(url !== undefined ? { url } : { html }),
    ...(baseUrl ? { baseUrl } : {}),
    format,
    ...(path ? { path } : {}),
    options: {
      allowPrivateNetwork: false,
      ...(preset ? { preset } : {}),
      ...(typeof params.landscape === "boolean" ? { landscape: params.landscape } : {}),
      ...(params.fullDocument === true ? { fullDocument: true } : {}),
    },
  };
}

function argFailure(error: unknown): OasisHostToolResult {
  if (error instanceof MeshOasisArgError) return { ok: false, error: error.message };
  throw error;
}

/** EnvoyAI `mesh.browser` → harness `oasis_native`. */
export async function executeMeshBrowserTool(params: Rec): Promise<OasisHostToolResult> {
  let args: Rec;
  try {
    args = toOasisNativeArgs(params);
  } catch (error) {
    return argFailure(error);
  }
  const deadline = Date.now() + OASIS_CALL_TIMEOUT_MS;
  const session: Rec = args.sessionId ? { sessionId: args.sessionId } : {};
  const call = await runOasisTool("oasis_native", args, deadline);
  const inner = (call.data.result ?? {}) as Rec;

  if (!call.ok && args.method === "Oasis.selectOption" && inner.reason === "option-not-found") {
    const { handle, label } = args.params as Rec;
    return toHostResult(
      await runOasisTool(
        "oasis_native",
        { ...args, params: { handle, value: label } },
        deadline,
      ),
    );
  }
  if (!call.ok) return toHostResult(call);

  if (args.action === "act" && (args.params as Rec).operation === "extract") {
    const elements = Array.isArray(inner.elements) ? (inner.elements as Rec[]) : [];
    const total = typeof inner.total === "number" ? inner.total : elements.length;
    const index = num(params, "index");
    if (index === undefined && total > 1) {
      return { ok: false, error: `target matches ${total} elements; specify index or a more precise target` };
    }
    const handle = elements[Math.max(Math.trunc(index ?? 0), 0)]?.handle;
    if (typeof handle !== "string") {
      return { ok: false, error: `target not found: ${String((args.params as Rec).target)}` };
    }
    return toHostResult(
      await runOasisTool(
        "oasis_native",
        { ...session, action: "call", method: "Oasis.scrollToHandle", params: { handle, align: "center" } },
        deadline,
      ),
    );
  }

  if (args.action !== "open" || deadline - Date.now() < OPEN_OBSERVE_MIN_MS) return toHostResult(call);
  const observed = await runOasisTool(
    "oasis_native",
    { ...session, action: "observe", params: { mode: "viewport" } },
    deadline,
  );
  if (observed.ok) return toHostResult({ ...call, text: `${call.text}\n${observed.text}` });
  return toHostResult(Date.now() >= deadline ? observed : call);
}

/** EnvoyAI `mesh.print` → harness `oasis_print`. */
export async function executeMeshPrintTool(params: Rec): Promise<OasisHostToolResult> {
  let args: Rec;
  try {
    args = toOasisPrintArgs(params);
  } catch (error) {
    return argFailure(error);
  }
  return toHostResult(await runOasisTool("oasis_print", args, Date.now() + OASIS_CALL_TIMEOUT_MS));
}

let anonymousSession: { cwd: string; session: InMemorySession } | undefined;

/** Render a whole page in a separate Oasis session that never loads saved logins. */
export async function renderAnonymousPage(
  url: string,
  timeoutMs: number,
): Promise<{ url: string; html: string }> {
  const tool: Tool | undefined = OASIS_TOOLS.find((candidate) => candidate.name === "oasis_print");
  if (!tool) throw new Error("Oasis rendering is not available");
  const cwd = ensureOasisWorkspaceCwd();
  if (anonymousSession?.cwd !== cwd) {
    anonymousSession = {
      cwd,
      session: new InMemorySession(newSessionId(), { cwd, permissionMode: "workspace-write", startedAt: new Date().toISOString() }),
    };
  }
  const path = `.oasis/web-search/${randomBytes(8).toString("hex")}.html`;
  const args = tool.parameters.parse({
    url,
    format: "html",
    path,
    options: { allowPrivateNetwork: false, timeoutMs: Math.max(1, Math.floor(timeoutMs)) },
  });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.max(1, timeoutMs));
  timer.unref?.();
  const file = join(cwd, path);
  try {
    const executed = await tool.execute(args, {
      cwd,
      session: anonymousSession.session,
      abortSignal: controller.signal,
      sandboxPolicy: OASIS_SANDBOX,
    });
    const call = decodeOasisResult(executed.content, executed.isError === true);
    if (!call.ok) throw new Error(call.text || "Oasis could not open the page");
    const html = prepareHtml((await readFile(file, "utf8")).slice(0, 8_000_000)).slice(0, 1_500_000);
    return { url: typeof call.data.url === "string" ? call.data.url : url, html };
  } finally {
    clearTimeout(timer);
    await rm(file, { force: true }).catch(() => undefined);
  }
}

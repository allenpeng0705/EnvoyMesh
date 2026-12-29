import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  InMemorySession,
  newSessionId,
  policyFromMode,
  type CompleteInput,
  type ModelAdapter,
  type ToolContext,
} from "@envoymesh/envoy-harness";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createRealEnvoyHarnessRuntime } from "../src/agent-runtime-envoy/index.js";
import { saveBridgeConfigToProfile } from "../src/bridge/bridge-config-store.js";
import { isOwnerOnlyRpcMethod, routeRpcMethod } from "../src/json-rpc-router.js";
import { isPeerChain, withChainWebSearchScope } from "../src/web-search/chain-scope.js";
import { createCodingWebSearchTool, trackCodingTurn } from "../src/web-search/coding-tool.js";
import { isLegacyWebSearchOwner, legacyBridgeConfigCandidates, migrateLegacyWebSearchSettings } from "../src/web-search/migrate.js";
import type { WebSearchOutput } from "../src/web-search/service.js";
import { loadWebSearchSettings, parseWebSearchOptions, saveWebSearchSettings } from "../src/web-search/settings.js";
import {
  asPeerWebSearchScope,
  createWebSearchTurn,
  executeWebSearchBridgeTool,
  initWebSearch,
  runInWebSearchTurn,
  webSearchTurnFor,
} from "../src/web-search/turn.js";

const output: WebSearchOutput = {
  query: "rust",
  engine: "perplexity",
  tookMs: 1,
  researched: 1,
  results: [{ title: "Guide", url: "https://one.example/", snippet: "", siteName: "one.example", content: "text" }],
};

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "web-search-access-"));
  initWebSearch(dir);
});
afterEach(() => rm(dir, { recursive: true, force: true }));

const search = () => vi.fn(async (_opts: unknown) => output);

describe("background and peer web search", () => {
  it("classifies EnvoyAI requests", async () => {
    const own = createWebSearchTurn();
    expect(webSearchTurnFor({ webSearchTurn: own })).toBe(own);
    expect(webSearchTurnFor().scope).toBe("background");
    expect(webSearchTurnFor({ retrievedContext: { contactThreadOwnerId: "envoy:owner:x" } }).scope).toBe("peers");
    const later = await asPeerWebSearchScope(async () => {
      await new Promise((r) => setTimeout(r, 1));
      return webSearchTurnFor();
    });
    expect(later.scope).toBe("peers");
    expect(webSearchTurnFor().scope).toBe("background");
  });

  it("only searches for background jobs and other people when allowed", async () => {
    const run = search();
    for (const scope of ["background", "peers"] as const) {
      await saveWebSearchSettings(dir, { enabled: true, background: false, peers: false });
      const attempt = () => runInWebSearchTurn(createWebSearchTurn(undefined, scope), dir, () => executeWebSearchBridgeTool({ query: "rust" }, run));
      expect((await attempt()).ok).toBe(false);
      await saveWebSearchSettings(dir, { enabled: true, [scope]: true });
      expect((await attempt()).ok).toBe(true);
    }
  });

  it("treats EnvoyAI's own scheduled jobs as background work", async () => {
    const run = search();
    expect((await executeWebSearchBridgeTool({ query: "rust" }, run)).ok).toBe(false);
    await saveWebSearchSettings(dir, { enabled: true, background: true });
    expect((await executeWebSearchBridgeTool({ query: "rust" }, run)).ok).toBe(true);
  });

  it("blocks overlapping turns when one of them isn't allowed", async () => {
    const run = search();
    await runInWebSearchTurn(createWebSearchTurn(undefined, "peers"), dir, () =>
      runInWebSearchTurn(createWebSearchTurn(), dir, async () => {
        expect((await executeWebSearchBridgeTool({ query: "rust" }, run)).ok).toBe(false);
      }),
    );
    expect(run).not.toHaveBeenCalled();
  });

  it("keeps access settings when other bridge settings change", async () => {
    await saveWebSearchSettings(dir, { enabled: true, background: true, peers: true });
    await saveBridgeConfigToProfile(dir, { listenPort: 4000 });
    expect(await loadWebSearchSettings(dir)).toMatchObject({ background: true, peers: true });
    expect(parseWebSearchOptions({ background: true, peers: "yes" })).toEqual({ background: true });
  });

  it("only lets the owner change search settings and forwards the chat language", async () => {
    expect(isOwnerOnlyRpcMethod("saveWebSearchEnabled")).toBe(true);
    expect(isOwnerOnlyRpcMethod("saveSkillApiKeys")).toBe(true);
    const runOwnerAgentTurn = vi.fn(async () => ({}));
    await routeRpcMethod({ runOwnerAgentTurn } as never, "runOwnerAgentTurn", { message: "hi", humanMessageId: "m1", locale: "zh" });
    expect(runOwnerAgentTurn).toHaveBeenCalledWith("hi", { humanMessageId: "m1", locale: "zh" });
  });
});

describe("team job scope", () => {
  const deps = (over: { local?: boolean; owner?: string; handedOff?: boolean } = {}) => ({
    getProfile: () => ({ owner: { ownerId: "me" } }),
    getChainStore: () => ({
      getRuntime: () => (over.local ? {} : undefined),
      getOwnership: () => (over.owner ? { creatorOwnerId: over.owner } : undefined),
    }),
    getChainSideState: () => ({
      remoteOwnership: new Map(),
      iterationObservers: new Map(over.handedOff ? [["c1", "peer"]] : []),
    }),
  });

  it("separates the user's own jobs from jobs sent by others", () => {
    expect(isPeerChain(deps({ local: true }), "c1")).toBe(false);
    expect(isPeerChain(deps(), "c1")).toBe(true);
    expect(isPeerChain(deps({ local: true, owner: "other" }), "c1")).toBe(true);
    expect(isPeerChain(deps({ owner: "me" }), "c1")).toBe(false);
    expect(isPeerChain(deps({ local: true, handedOff: true }), "c1")).toBe(true);
    expect(withChainWebSearchScope(deps(), "c1", () => webSearchTurnFor().scope)).toBe("peers");
    expect(withChainWebSearchScope(deps({ local: true }), "c1", () => webSearchTurnFor().scope)).toBe("background");
  });
});

describe("carrying over older search settings", () => {
  async function legacy(cfg: object) {
    const file = join(dir, "old", "bridge-config.json");
    await mkdir(join(dir, "old"), { recursive: true });
    await writeFile(file, JSON.stringify(cfg));
    return file;
  }

  it("imports keys once without replacing newer ones", async () => {
    const profile = join(dir, "profile");
    await mkdir(profile);
    await writeFile(join(profile, "bridge-config.json"), JSON.stringify({ skillApiKeys: { gemini: "new" } }));
    const file = await legacy({ skillApiKeys: { google: "old", perplexity: "pplx" }, webSearchEnabled: true, clawhubToken: "tok" });
    expect(await migrateLegacyWebSearchSettings(profile, [file])).toBe(true);
    const saved = JSON.parse(await readFile(join(profile, "bridge-config.json"), "utf8"));
    expect(saved).toMatchObject({ skillApiKeys: { gemini: "new", perplexity: "pplx" }, webSearchEnabled: true, clawhubToken: "tok" });
    expect((await loadWebSearchSettings(profile)).provider).toBe("perplexity");
    await saveWebSearchSettings(profile, { enabled: true, provider: "perplexity", apiKey: "" });
    expect(await migrateLegacyWebSearchSettings(profile, [file])).toBe(false);
    expect(JSON.parse(await readFile(join(profile, "bridge-config.json"), "utf8")).skillApiKeys).toEqual({ gemini: "new" });
  });

  it("creates the profile config when none exists", async () => {
    const profile = join(dir, "fresh");
    const file = await legacy({ skillApiKeys: { tavily: "tvly" } });
    await migrateLegacyWebSearchSettings(profile, [file]);
    const saved = await saveBridgeConfigToProfile(profile, {});
    expect(saved).toMatchObject({ skillApiKeys: { tavily: "tvly" }, webSearchMigrated: true });
  });

  it("leaves profiles alone when there is nothing to carry over", async () => {
    const profile = join(dir, "empty");
    expect(await migrateLegacyWebSearchSettings(profile, [await legacy({ enabled: true })])).toBe(false);
    await expect(readFile(join(profile, "bridge-config.json"))).rejects.toThrow();
  });

  it("looks in the development layouts and skips extra profiles", () => {
    const node = join(dir, "apps", "node");
    expect(legacyBridgeConfigCandidates(node)).toEqual([
      join(node, "data", "default", "bridge-config.json"),
      join(dir, "data", "default", "bridge-config.json"),
    ]);
    expect(isLegacyWebSearchOwner(join(dir, "profile"), { ENVOYMESH_HOME: dir })).toBe(true);
    expect(isLegacyWebSearchOwner(join(dir, "other"), { ENVOYMESH_HOME: dir })).toBe(false);
    expect(isLegacyWebSearchOwner(join(dir, "other"), { ENVOYMESH_NODE_BUNDLE_DIR: dir })).toBe(true);
  });
});

describe("Coding agent web search", () => {
  const ctx = (policy = true): ToolContext => ({
    cwd: dir,
    session: new InMemorySession(newSessionId(), { cwd: dir, permissionMode: "workspace-write", startedAt: new Date().toISOString() }),
    abortSignal: new AbortController().signal,
    ...(policy ? { sandboxPolicy: policyFromMode("workspace-write", dir) } : {}),
  });

  it("uses the saved search settings", async () => {
    await saveWebSearchSettings(dir, { enabled: true, provider: "perplexity", apiKey: "pplx-1" });
    const run = search();
    const tool = createCodingWebSearchTool("chat-1", run);
    const result = await tool.execute(tool.parameters.parse({ query: "rust" }), ctx());
    expect(result.isError).toBeUndefined();
    expect(tool.output.safeParse(result.content).success).toBe(true);
    expect(JSON.parse(String(result.content))).toEqual(output);
    expect(run.mock.calls[0]![0]).toMatchObject({ query: "rust", count: 5, research: true, api: { provider: "perplexity", key: "pplx-1" } });

    expect((await tool.execute({ query: "rust" }, ctx(false))).isError).toBe(true);
    await saveWebSearchSettings(dir, { enabled: false });
    expect((await tool.execute({ query: "rust" }, ctx())).content).toContain("turned off");
  });

  it("applies background and peer limits to Coding tasks", async () => {
    const run = search();
    const tool = createCodingWebSearchTool("chat-2", run);
    for (const [opts, setting] of [[{ unattended: true }, "background"], [{ peerRequest: true }, "peers"]] as const) {
      await saveWebSearchSettings(dir, { enabled: true, background: false, peers: false });
      let finish!: () => void;
      const done = new Promise<void>((r) => (finish = r));
      trackCodingTurn("chat-2", opts, done);
      expect((await tool.execute({ query: "rust" }, ctx())).isError).toBe(true);
      await saveWebSearchSettings(dir, { enabled: true, [setting]: true });
      expect((await tool.execute({ query: "rust" }, ctx())).isError).toBeUndefined();
      await saveWebSearchSettings(dir, { enabled: true, [setting]: false });
      finish();
      await done;
      expect((await tool.execute({ query: "rust" }, ctx())).isError).toBeUndefined();
    }
  });

  it("is available in Coding sessions but not in Ext Agent sessions", async () => {
    await saveWebSearchSettings(dir, { enabled: false });
    const calls: CompleteInput[] = [];
    const model: ModelAdapter = {
      async complete(input) {
        calls.push(input);
        return calls.length === 1
          ? { content: [{ type: "tool_call", id: "t1", name: "web_search", args: { query: "rust" } }], stopReason: "tool_use" }
          : { content: [{ type: "text", text: "ok" }], stopReason: "end_turn" };
      },
    };
    const runtime = createRealEnvoyHarnessRuntime({
      workerPeerId: "12D3KooWTest",
      agentPrivateKeyPem: "unused",
      config: { ready: true, model: "deepseek:deepseek-chat", cwd: dir, provider: "deepseek", reason: null },
      cwd: dir,
      askOpenClaw: async () => "",
      modelFactory: () => model,
    });
    await runtime.ensureInternals();
    const build = (key: string) =>
      runtime.buildAgentForAcpSession({
        sessionId: newSessionId(),
        cwd: dir,
        askHandler: async () => ({ kind: "allow" }),
        shouldAskTool: () => false,
        sandboxPolicy: policyFromMode("workspace-write", dir),
        maxContinuationPhases: 0,
        subagentAccountKey: key,
      });
    await build("chat-3").run("look up rust");
    expect(calls[0]!.tools.map((t) => t.name)).toContain("web_search");
    expect(JSON.stringify(calls[1]!.messages)).toContain("turned off in Settings");

    calls.length = 0;
    calls.push({ messages: [], tools: [] });
    await build("__ext_agent__:bridge").run("hello");
    expect(calls[1]!.tools.map((t) => t.name)).not.toContain("web_search");
  });
});

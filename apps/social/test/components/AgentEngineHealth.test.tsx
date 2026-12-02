/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";

const state = vi.hoisted(() => ({
  nodeStatus: "running" as string,
  bonds: [{ peerOwnerId: "envoy:owner:alice", level: "direct" }] as Array<{
    peerOwnerId: string;
    level: string;
  }>,
  nodeConfig: {
    openclawEnabled: true,
    bridgeEnabled: true,
    modelProviders: { mode: "mock" as string },
    capabilityProviderEnabled: true,
    activeExtAgentId: "codex" as string | undefined,
  },
}));

const mocks = vi.hoisted(() => ({
  getOpenClawStatus: vi.fn(),
  getEnvoyHarnessStatus: vi.fn(),
  getPiStatus: vi.fn(),
  getBridgeStatus: vi.fn(),
}));

vi.mock("../../src/hooks/useNodeService.js", () => ({
  useNodeService: () => mocks,
}));

vi.mock("../../src/context/NodeStateContext.js", () => ({
  useNodeState: () => ({
    get nodeStatus() {
      return state.nodeStatus;
    },
    get bonds() {
      return state.bonds;
    },
    get nodeConfig() {
      return state.nodeConfig;
    },
  }),
}));

vi.mock("../../src/context/I18nContext.js", () => ({
  useT: () => (key: string, fallback?: string) =>
    typeof fallback === "string" ? fallback : key,
}));

describe("AgentEngineHealth", () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    cleanup();
    state.nodeStatus = "running";
    state.bonds = [{ peerOwnerId: "envoy:owner:alice", level: "direct" }];
    state.nodeConfig = {
      openclawEnabled: true,
      bridgeEnabled: true,
      modelProviders: { mode: "mock" },
      capabilityProviderEnabled: true,
      activeExtAgentId: "codex",
    };
    mocks.getOpenClawStatus.mockReset();
    mocks.getEnvoyHarnessStatus.mockReset();
    mocks.getPiStatus.mockReset();
    mocks.getBridgeStatus.mockReset();
    mocks.getOpenClawStatus.mockResolvedValue({ enabled: true, running: true, url: "http://127.0.0.1" });
    mocks.getEnvoyHarnessStatus.mockResolvedValue({ state: "ready", peers: { connected: 0, failed: 0 } });
    mocks.getPiStatus.mockResolvedValue({ enabled: true, state: "ready", modelInherited: true });
    mocks.getBridgeStatus.mockResolvedValue({
      enabled: true,
      agentPeerId: "envoy_agent_x",
      agentUrl: "http://127.0.0.1",
      listenPort: 3031,
      agentName: "Ext",
      agentType: "external",
      activeExtAgentId: "codex",
    });
  });

  it("renders engine health row and agent-ready checklist", async () => {
    const { AgentEngineHealth } = await import(
      "../../src/components/views/settings/AgentEngineHealth.js"
    );
    render(<AgentEngineHealth />);
    await waitFor(() => {
      expect(screen.getByTestId("agent-engine-health")).toBeTruthy();
      expect(screen.getByTestId("agent-ready-checklist")).toBeTruthy();
      expect(screen.getByTestId("engine-health-openclaw")).toBeTruthy();
      expect(screen.getByTestId("engine-health-pi")).toBeTruthy();
    });
    expect(screen.getByTestId("engine-health-openclaw").className).toMatch(/ok/);
  });

  it("marks OpenClaw warn when home is up but gateway is stopped", async () => {
    mocks.getOpenClawStatus.mockResolvedValue({
      enabled: true,
      running: false,
      url: "http://127.0.0.1",
      lastError: "port in use",
    });
    const { AgentEngineHealth } = await import(
      "../../src/components/views/settings/AgentEngineHealth.js"
    );
    render(<AgentEngineHealth />);
    await waitFor(() => {
      expect(screen.getByTestId("engine-health-openclaw").className).toMatch(/warn/);
    });
    expect(screen.getByTestId("engine-health-openclaw").textContent).toMatch(/Start EnvoyAI|check model/i);
  });

  it("treats optional engines as off when disabled/error", async () => {
    mocks.getEnvoyHarnessStatus.mockResolvedValue({
      state: "disabled",
      peers: { connected: 0, failed: 0 },
    });
    mocks.getPiStatus.mockResolvedValue({
      enabled: false,
      state: "disabled",
      modelInherited: true,
    });
    mocks.getBridgeStatus.mockResolvedValue({
      enabled: false,
      agentPeerId: "",
      agentUrl: "",
      listenPort: 3031,
      agentName: "",
    });
    state.nodeConfig.activeExtAgentId = undefined;
    state.nodeConfig.bridgeEnabled = false;

    const { AgentEngineHealth } = await import(
      "../../src/components/views/settings/AgentEngineHealth.js"
    );
    render(<AgentEngineHealth />);
    await waitFor(() => {
      expect(screen.getByTestId("engine-health-harness").className).toMatch(/off/);
      expect(screen.getByTestId("engine-health-pi").className).toMatch(/off/);
      expect(screen.getByTestId("engine-health-ext").className).toMatch(/off/);
    });
  });
});

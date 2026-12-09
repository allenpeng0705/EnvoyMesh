import { describe, expect, it } from "vitest";
import {
  applyExtAgentOotbCutover,
  BridgeConfigSchema,
  DEFAULT_BRIDGE_CONFIG,
  EXT_AGENT_OOTB_CUTOVER,
} from "../src/bridge/config.js";

describe("Phase EA Ext Agent OOTB cutover", () => {
  it("rewrites legacy activeExtAgent=pi once and sets marker", () => {
    const raw = BridgeConfigSchema.parse({
      enabled: true,
      agentUrl: "http://127.0.0.1:8022/message",
      listenPort: 3031,
      agentName: "Pi",
      activeExtAgent: "pi",
    });
    expect(raw.extAgentOotbCutover).toBeUndefined();
    const { cfg, changed } = applyExtAgentOotbCutover(raw);
    expect(changed).toBe(true);
    expect(cfg.activeExtAgent).toBe("envoy-harness");
    expect(cfg.extAgentOotbCutover).toBe(EXT_AGENT_OOTB_CUTOVER);
  });

  it("keeps manual pi after cutover marker is set", () => {
    const raw = BridgeConfigSchema.parse({
      ...DEFAULT_BRIDGE_CONFIG,
      activeExtAgent: "pi",
      extAgentOotbCutover: EXT_AGENT_OOTB_CUTOVER,
    });
    const { cfg, changed } = applyExtAgentOotbCutover(raw);
    expect(changed).toBe(false);
    expect(cfg.activeExtAgent).toBe("pi");
  });

  it("only stamps marker when active is not legacy pi", () => {
    const raw = BridgeConfigSchema.parse({
      enabled: true,
      agentUrl: "http://127.0.0.1:8020/message",
      listenPort: 3031,
      agentName: "Hermes",
      activeExtAgent: "hermes",
    });
    const { cfg, changed } = applyExtAgentOotbCutover(raw);
    expect(changed).toBe(true);
    expect(cfg.activeExtAgent).toBe("hermes");
    expect(cfg.extAgentOotbCutover).toBe(EXT_AGENT_OOTB_CUTOVER);
  });

  it("does not force-cut Hermes when activeExtAgent is missing", () => {
    const raw = BridgeConfigSchema.parse({
      enabled: true,
      agentUrl: "http://127.0.0.1:8642/message",
      listenPort: 3031,
      agentName: "Hermes",
    });
    expect(raw.activeExtAgent).toBeUndefined();
    const { cfg, changed } = applyExtAgentOotbCutover(raw);
    expect(changed).toBe(true);
    expect(cfg.activeExtAgent).toBeUndefined();
    expect(cfg.extAgentOotbCutover).toBe(EXT_AGENT_OOTB_CUTOVER);
  });

  it("treats missing active + legacy :8022 Pi URL as OOTB Pi cutover", () => {
    const raw = BridgeConfigSchema.parse({
      enabled: true,
      agentUrl: "http://127.0.0.1:8022/message",
      listenPort: 3031,
      agentName: "Pi",
    });
    const { cfg, changed } = applyExtAgentOotbCutover(raw);
    expect(changed).toBe(true);
    expect(cfg.activeExtAgent).toBe("envoy-harness");
    expect(cfg.extAgentOotbCutover).toBe(EXT_AGENT_OOTB_CUTOVER);
  });

  it("defaults fresh config to envoy-harness with cutover marker", () => {
    const fresh = BridgeConfigSchema.parse(DEFAULT_BRIDGE_CONFIG);
    expect(fresh.activeExtAgent).toBe("envoy-harness");
    expect(fresh.extAgentOotbCutover).toBe(EXT_AGENT_OOTB_CUTOVER);
    expect(fresh.agentUrl).toContain(":8030/");
  });
});

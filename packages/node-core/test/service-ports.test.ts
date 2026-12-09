/**
 * service-ports — Phase 71 Strata port + offset / env-override behavior.
 * Port constants are computed at module import, so each test re-imports
 * with a fresh module registry and controlled env.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ENV_KEYS = [
  "ENVOYMESH_PORT_OFFSET",
  "ENVOYMESH_SOCIAL_WS_PORT",
  "ENVOYMESH_BRIDGE_PORT",
  "ENVOYMESH_TERMINAL_WS_PORT",
  "ENVOYMESH_GATEWAY_PORT",
  "OPENCLAW_PORT",
  "ENVOYMESH_ENVOY_LOCAL_PORT",
  "ENVOYMESH_ENVOY_LOCAL_EMBED_PORT",
  "ENVOYMESH_ENVOY_LOCAL_STRATA_PORT",
] as const;

describe("service-ports (strata)", () => {
  const saved: Record<string, string | undefined> = {};

  beforeEach(() => {
    vi.resetModules();
    for (const key of ENV_KEYS) {
      saved[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterEach(() => {
    for (const key of ENV_KEYS) {
      if (saved[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = saved[key];
      }
    }
    vi.resetModules();
  });

  async function importPorts() {
    return import("../src/service-ports.js");
  }

  it("defaults to 18792 (next to chat :18790 and embed :18791)", async () => {
    const ports = await importPorts();
    expect(ports.ENVOY_LOCAL_STRATA_PORT_BASE).toBe(18792);
    expect(ports.ENVOY_LOCAL_STRATA_PORT).toBe(18792);
    expect(ports.ENVOY_LOCAL_PORT).toBe(18790);
    expect(ports.ENVOY_LOCAL_EMBED_PORT).toBe(18791);
  });

  it("shifts with ENVOYMESH_PORT_OFFSET", async () => {
    process.env.ENVOYMESH_PORT_OFFSET = "100";
    const ports = await importPorts();
    expect(ports.ENVOY_LOCAL_STRATA_PORT).toBe(18892);
  });

  it("honors the explicit port env override over the offset", async () => {
    process.env.ENVOYMESH_PORT_OFFSET = "100";
    process.env.ENVOYMESH_ENVOY_LOCAL_STRATA_PORT = "19999";
    const ports = await importPorts();
    expect(ports.ENVOY_LOCAL_STRATA_PORT).toBe(19999);
  });

  it("rejects out-of-range overrides (fail closed to base)", async () => {
    process.env.ENVOYMESH_ENVOY_LOCAL_STRATA_PORT = "80";
    let ports = await importPorts();
    expect(ports.ENVOY_LOCAL_STRATA_PORT).toBe(18792);

    vi.resetModules();
    process.env.ENVOYMESH_ENVOY_LOCAL_STRATA_PORT = "99999";
    ports = await importPorts();
    expect(ports.ENVOY_LOCAL_STRATA_PORT).toBe(18792);

    vi.resetModules();
    process.env.ENVOYMESH_ENVOY_LOCAL_STRATA_PORT = "not-a-port";
    ports = await importPorts();
    expect(ports.ENVOY_LOCAL_STRATA_PORT).toBe(18792);
  });

  it("builds the OpenAI-compatible base URL", async () => {
    const ports = await importPorts();
    expect(ports.envoyLocalStrataOpenAiBaseUrl()).toBe("http://127.0.0.1:18792/v1");
    expect(ports.envoyLocalStrataOpenAiBaseUrl(20000)).toBe(
      "http://127.0.0.1:20000/v1",
    );
  });

  it("flags dev ports when the strata override is set", async () => {
    process.env.ENVOYMESH_ENVOY_LOCAL_STRATA_PORT = "20001";
    const ports = await importPorts();
    expect(ports.devServicePortsConfigured()).toBe(true);
  });

  it("reports no dev ports with a clean env", async () => {
    const ports = await importPorts();
    expect(ports.devServicePortsConfigured()).toBe(false);
  });
});

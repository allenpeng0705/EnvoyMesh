/**
 * Phase 71A — Envoy Local Strata wire-type normalization tests.
 */
import { describe, expect, it } from "vitest";
import { normalizeEnvoyLocalStrataConfig } from "../src/envoy-local-strata.js";

describe("normalizeEnvoyLocalStrataConfig", () => {
  it("defaults to disabled with no optional fields", () => {
    expect(normalizeEnvoyLocalStrataConfig(undefined)).toEqual({
      enabled: false,
    });
  });

  it("treats an empty object as disabled", () => {
    expect(normalizeEnvoyLocalStrataConfig({})).toEqual({ enabled: false });
  });

  it("only explicit true enables", () => {
    expect(normalizeEnvoyLocalStrataConfig({ enabled: true }).enabled).toBe(true);
    expect(
      normalizeEnvoyLocalStrataConfig({
        enabled: 1 as unknown as boolean,
      }).enabled,
    ).toBe(false);
  });

  it("passes through a full config", () => {
    const normalized = normalizeEnvoyLocalStrataConfig({
      enabled: true,
      activeFamilyId: "qwen3.8-flash-next",
      activeModelId: "Coder",
      apiKey: "secret-key",
      cliVersion: "0.1.77",
      downloadRegion: "cn",
    });
    expect(normalized).toEqual({
      enabled: true,
      activeFamilyId: "qwen3.8-flash-next",
      activeModelId: "Coder",
      apiKey: "secret-key",
      cliVersion: "0.1.77",
      downloadRegion: "cn",
    });
  });

  it("trims string fields and drops blank ones", () => {
    const normalized = normalizeEnvoyLocalStrataConfig({
      enabled: true,
      activeFamilyId: "  hy4-flash  ",
      activeModelId: "   ",
      apiKey: "  ",
      cliVersion: " 0.1.78 ",
    });
    expect(normalized.activeFamilyId).toBe("hy4-flash");
    expect(normalized.activeModelId).toBeUndefined();
    expect(normalized.apiKey).toBeUndefined();
    expect(normalized.cliVersion).toBe("0.1.78");
  });

  it("keeps only valid download regions", () => {
    expect(
      normalizeEnvoyLocalStrataConfig({ downloadRegion: "cn" }).downloadRegion,
    ).toBe("cn");
    expect(
      normalizeEnvoyLocalStrataConfig({ downloadRegion: "global" }).downloadRegion,
    ).toBe("global");
    expect(
      normalizeEnvoyLocalStrataConfig({ downloadRegion: "auto" }).downloadRegion,
    ).toBe("auto");
  });

  it("drops an unrecognized download region", () => {
    expect(
      normalizeEnvoyLocalStrataConfig({
        downloadRegion: "mars" as "cn",
      }).downloadRegion,
    ).toBeUndefined();
  });

  it("never invents an apiKey (generated once at launch, not here)", () => {
    const normalized = normalizeEnvoyLocalStrataConfig({ enabled: true });
    expect(normalized.apiKey).toBeUndefined();
  });
});

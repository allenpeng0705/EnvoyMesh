/**
 * Strata catalog quant pick — aligned with setup.py MODELS / fit tiers.
 */
import { describe, expect, it } from "vitest";
import {
  pickEnvoyLocalStrataQuant,
  resolveEnvoyLocalStrataLaunchSpec,
} from "../src/envoy-local-strata-catalog-pick.js";
import { getEnvoyLocalStrataCatalogFamily } from "../src/envoy-local-strata-catalog.js";

const GB = 1024 * 1024 * 1024;

describe("envoy-local-strata-catalog-pick", () => {
  it("Coder is always IQ1_M", () => {
    const q = pickEnvoyLocalStrataQuant("qwen3.8-flash-next-coder", {
      effectiveMemoryBytes: 128 * GB,
    });
    expect(q?.model).toBe("IQ1_M");
  });

  it("qwen tier steps IQ2_XS → IQ3_XXS → IQ3_S", () => {
    expect(
      pickEnvoyLocalStrataQuant("qwen3.8-flash-next", {
        effectiveMemoryBytes: 50 * GB,
      })?.model,
    ).toBe("IQ2_XS");
    expect(
      pickEnvoyLocalStrataQuant("qwen3.8-flash-next", {
        effectiveMemoryBytes: 61 * GB,
      })?.model,
    ).toBe("IQ3_XXS");
    expect(
      pickEnvoyLocalStrataQuant("qwen3.8-flash-next", {
        effectiveMemoryBytes: 70 * GB,
      })?.model,
    ).toBe("IQ3_S");
  });

  it("resolveEnvoyLocalStrataLaunchSpec uses CLI family ids", () => {
    const base = getEnvoyLocalStrataCatalogFamily("qwen3.8-flash-next-coder")!;
    const spec = resolveEnvoyLocalStrataLaunchSpec(
      base.id,
      base.family,
      { effectiveMemoryBytes: 64 * GB },
    );
    expect(spec?.family).toBe("coder");
    expect(spec?.model).toBe("IQ1_M");
  });
});
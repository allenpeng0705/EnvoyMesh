/**
 * Phase 71A — Strata family catalog + fit classification tests.
 */
import { describe, expect, it } from "vitest";
import {
  ENVOY_LOCAL_STRATA_CATALOG,
  classifyEnvoyLocalStrataFit,
  getEnvoyLocalStrataCatalogFamily,
  listEnvoyLocalStrataCatalogWithFit,
  materializeEnvoyLocalStrataCatalogEntry,
} from "../src/envoy-local-strata-catalog.js";

const GB = 1024 * 1024 * 1024;

describe("envoy-local-strata-catalog", () => {
  describe("catalog integrity", () => {
    it("covers all four design families plus the Coder variant", () => {
      const ids = ENVOY_LOCAL_STRATA_CATALOG.map((f) => f.id);
      expect(ids).toEqual([
        "inkling-2-mini",
        "qwen3.8-flash-next",
        "qwen3.8-flash-next-coder",
        "hy4-flash",
        "qwen3.6-35b-a3b",
      ]);
    });

    it("has unique ids", () => {
      const ids = ENVOY_LOCAL_STRATA_CATALOG.map((f) => f.id);
      expect(new Set(ids).size).toBe(ids.length);
    });

    it("every base entry has label, description, CLI family, and tags", () => {
      for (const family of ENVOY_LOCAL_STRATA_CATALOG) {
        expect(family.label.trim().length).toBeGreaterThan(0);
        expect(family.description.trim().length).toBeGreaterThan(0);
        expect(family.family.trim().length).toBeGreaterThan(0);
        expect(family.tags.length).toBeGreaterThan(0);
      }
    });

    it("Coder uses the coder CLI family (not display titles)", () => {
      const coder = getEnvoyLocalStrataCatalogFamily("qwen3.8-flash-next-coder");
      expect(coder).toBeDefined();
      expect(coder!.family).toBe("coder");
    });

    it("materialized sizes grow with tier for 64 GB machine", () => {
      const hw = { effectiveMemoryBytes: 64 * GB };
      const inkling = materializeEnvoyLocalStrataCatalogEntry(
        getEnvoyLocalStrataCatalogFamily("inkling-2-mini")!,
        hw,
      );
      const qwen38 = materializeEnvoyLocalStrataCatalogEntry(
        getEnvoyLocalStrataCatalogFamily("qwen3.8-flash-next")!,
        hw,
      );
      const hy4 = materializeEnvoyLocalStrataCatalogEntry(
        getEnvoyLocalStrataCatalogFamily("hy4-flash")!,
        hw,
      );
      const qwen36 = materializeEnvoyLocalStrataCatalogEntry(
        getEnvoyLocalStrataCatalogFamily("qwen3.6-35b-a3b")!,
        hw,
      );
      expect(inkling.approxBytes).toBeLessThan(qwen36.approxBytes);
      expect(qwen36.approxBytes).toBeLessThan(hy4.approxBytes);
      expect(hy4.approxBytes).toBeLessThan(qwen38.approxBytes);
    });

    it("lookup of an unknown id returns undefined", () => {
      expect(getEnvoyLocalStrataCatalogFamily("nope")).toBeUndefined();
    });
  });

  describe("classifyEnvoyLocalStrataFit", () => {
    const inkMin = 12 * GB; // SQ-10 tier
    const qwen36Min = 32 * GB;

    it("fits with comfortable headroom (≥ 1.25× min)", () => {
      expect(
        classifyEnvoyLocalStrataFit(inkMin, { effectiveMemoryBytes: 16 * GB }),
      ).toBe("fits");
      expect(
        classifyEnvoyLocalStrataFit(qwen36Min, { effectiveMemoryBytes: 64 * GB }),
      ).toBe("fits");
    });

    it("tight at exactly the minimum", () => {
      expect(
        classifyEnvoyLocalStrataFit(inkMin, { effectiveMemoryBytes: inkMin }),
      ).toBe("tight");
      expect(
        classifyEnvoyLocalStrataFit(qwen36Min, {
          effectiveMemoryBytes: qwen36Min,
        }),
      ).toBe("tight");
    });

    it("does-not-fit below the minimum", () => {
      expect(
        classifyEnvoyLocalStrataFit(inkMin, { effectiveMemoryBytes: 8 * GB }),
      ).toBe("does-not-fit");
      expect(
        classifyEnvoyLocalStrataFit(qwen36Min, { effectiveMemoryBytes: 16 * GB }),
      ).toBe("does-not-fit");
    });
  });

  describe("listEnvoyLocalStrataCatalogWithFit", () => {
    it("attaches model, sizes, and fit to every entry", () => {
      const entries = listEnvoyLocalStrataCatalogWithFit({
        effectiveMemoryBytes: 256 * GB,
      });
      expect(entries.map((e) => e.id)).toEqual(
        ENVOY_LOCAL_STRATA_CATALOG.map((f) => f.id),
      );
      for (const entry of entries) {
        expect(entry.model.length).toBeGreaterThan(0);
        expect(entry.approxBytes).toBeGreaterThan(0);
        expect(entry.minEffectiveMemoryBytes).toBeGreaterThan(0);
        expect(["fits", "tight"]).toContain(entry.fit);
      }
    });

    it("classifies a 16 GB machine for inkling vs qwen coder", () => {
      const entries = listEnvoyLocalStrataCatalogWithFit({
        effectiveMemoryBytes: 16 * GB,
      });
      const byId = Object.fromEntries(entries.map((e) => [e.id, e.fit]));
      expect(byId["inkling-2-mini"]).toBe("tight"); // SQ-15 tier @ 16 GB
      expect(byId["qwen3.8-flash-next-coder"]).toBe("does-not-fit");
      expect(byId["qwen3.8-flash-next"]).toBe("does-not-fit");
    });

    it("classifies a 6 GB machine", () => {
      const entries = listEnvoyLocalStrataCatalogWithFit({
        effectiveMemoryBytes: 6 * GB,
      });
      const byId = Object.fromEntries(entries.map((e) => [e.id, e.fit]));
      expect(byId["inkling-2-mini"]).toBe("does-not-fit");
      expect(byId["qwen3.8-flash-next"]).toBe("does-not-fit");
    });
  });
});
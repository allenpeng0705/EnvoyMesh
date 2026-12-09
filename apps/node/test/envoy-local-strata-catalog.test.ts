/**
 * Phase 71A — Strata family catalog + fit classification tests.
 */
import { describe, expect, it } from "vitest";
import {
  ENVOY_LOCAL_STRATA_CATALOG,
  classifyEnvoyLocalStrataFit,
  getEnvoyLocalStrataCatalogFamily,
  listEnvoyLocalStrataCatalogWithFit,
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

    it("every entry has label, description, family, size and tags", () => {
      for (const family of ENVOY_LOCAL_STRATA_CATALOG) {
        expect(family.label.trim().length).toBeGreaterThan(0);
        expect(family.description.trim().length).toBeGreaterThan(0);
        expect(family.family.trim().length).toBeGreaterThan(0);
        expect(family.approxBytes).toBeGreaterThan(0);
        expect(family.minEffectiveMemoryBytes).toBeGreaterThan(0);
        expect(family.tags.length).toBeGreaterThan(0);
      }
    });

    it("Coder variant shares the Flash Next family with a model qualifier", () => {
      const coder = getEnvoyLocalStrataCatalogFamily("qwen3.8-flash-next-coder");
      expect(coder).toBeDefined();
      expect(coder!.family).toBe("Qwen3.8-Flash-Next");
      expect(coder!.model).toBe("Coder");
    });

    it("base entries carry no model qualifier", () => {
      const base = getEnvoyLocalStrataCatalogFamily("qwen3.8-flash-next");
      expect(base!.model).toBeUndefined();
    });

    it("sizes are ordered smallest → largest across families", () => {
      const inkling = getEnvoyLocalStrataCatalogFamily("inkling-2-mini")!;
      const qwen38 = getEnvoyLocalStrataCatalogFamily("qwen3.8-flash-next")!;
      const hy4 = getEnvoyLocalStrataCatalogFamily("hy4-flash")!;
      const qwen36 = getEnvoyLocalStrataCatalogFamily("qwen3.6-35b-a3b")!;
      expect(inkling.approxBytes).toBeLessThan(qwen38.approxBytes);
      expect(qwen38.approxBytes).toBeLessThan(hy4.approxBytes);
      expect(hy4.approxBytes).toBeLessThan(qwen36.approxBytes);
    });

    it("lookup of an unknown id returns undefined", () => {
      expect(getEnvoyLocalStrataCatalogFamily("nope")).toBeUndefined();
    });
  });

  describe("classifyEnvoyLocalStrataFit", () => {
    const inkling = getEnvoyLocalStrataCatalogFamily("inkling-2-mini")!; // 6 GB min
    const qwen36 = getEnvoyLocalStrataCatalogFamily("qwen3.6-35b-a3b")!; // 32 GB min

    it("fits with comfortable headroom (≥ 1.25× min)", () => {
      expect(
        classifyEnvoyLocalStrataFit(inkling, { effectiveMemoryBytes: 8 * GB }),
      ).toBe("fits");
      expect(
        classifyEnvoyLocalStrataFit(qwen36, { effectiveMemoryBytes: 64 * GB }),
      ).toBe("fits");
    });

    it("tight at exactly the minimum", () => {
      expect(
        classifyEnvoyLocalStrataFit(inkling, { effectiveMemoryBytes: 6 * GB }),
      ).toBe("tight");
      expect(
        classifyEnvoyLocalStrataFit(qwen36, { effectiveMemoryBytes: 32 * GB }),
      ).toBe("tight");
    });

    it("tight just below the fits threshold (6 min → 7.5 threshold)", () => {
      expect(
        classifyEnvoyLocalStrataFit(inkling, { effectiveMemoryBytes: 7 * GB }),
      ).toBe("tight");
    });

    it("does-not-fit below the minimum", () => {
      expect(
        classifyEnvoyLocalStrataFit(inkling, { effectiveMemoryBytes: 4 * GB }),
      ).toBe("does-not-fit");
      expect(
        classifyEnvoyLocalStrataFit(qwen36, { effectiveMemoryBytes: 16 * GB }),
      ).toBe("does-not-fit");
    });

    it("does-not-fit for zero / negative / non-finite memory", () => {
      expect(
        classifyEnvoyLocalStrataFit(inkling, { effectiveMemoryBytes: 0 }),
      ).toBe("does-not-fit");
      expect(
        classifyEnvoyLocalStrataFit(inkling, { effectiveMemoryBytes: -1 }),
      ).toBe("does-not-fit");
      expect(
        classifyEnvoyLocalStrataFit(inkling, {
          effectiveMemoryBytes: Number.NaN,
        }),
      ).toBe("does-not-fit");
      expect(
        classifyEnvoyLocalStrataFit(inkling, {
          effectiveMemoryBytes: Number.POSITIVE_INFINITY,
        }),
      ).toBe("does-not-fit");
    });
  });

  describe("listEnvoyLocalStrataCatalogWithFit", () => {
    it("attaches a fit to every entry, preserving order", () => {
      const entries = listEnvoyLocalStrataCatalogWithFit({
        effectiveMemoryBytes: 64 * GB,
      });
      expect(entries.map((e) => e.id)).toEqual(
        ENVOY_LOCAL_STRATA_CATALOG.map((f) => f.id),
      );
      for (const entry of entries) {
        expect(entry.fit).toBe("fits");
      }
    });

    it("classifies a mid-range machine (16 GB)", () => {
      const entries = listEnvoyLocalStrataCatalogWithFit({
        effectiveMemoryBytes: 16 * GB,
      });
      const byId = Object.fromEntries(entries.map((e) => [e.id, e.fit]));
      expect(byId["inkling-2-mini"]).toBe("fits"); // 16 ≥ 6 × 1.25
      expect(byId["qwen3.8-flash-next"]).toBe("fits"); // 16 ≥ 12 × 1.25 = 15
      expect(byId["hy4-flash"]).toBe("tight"); // 16 = 16 min, < 20 threshold
      expect(byId["qwen3.6-35b-a3b"]).toBe("does-not-fit");
    });

    it("classifies a small machine (6 GB)", () => {
      const entries = listEnvoyLocalStrataCatalogWithFit({
        effectiveMemoryBytes: 6 * GB,
      });
      const byId = Object.fromEntries(entries.map((e) => [e.id, e.fit]));
      expect(byId["inkling-2-mini"]).toBe("tight");
      expect(byId["qwen3.8-flash-next"]).toBe("does-not-fit");
      expect(byId["hy4-flash"]).toBe("does-not-fit");
      expect(byId["qwen3.6-35b-a3b"]).toBe("does-not-fit");
    });
  });
});

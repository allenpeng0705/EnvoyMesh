/**
 * Curated Strata family catalog (Phase 71).
 * Fit-first picker: entries classify as fits / tight / does-not-fit against the
 * detected hardware; the UI hides nothing but collapses does-not-fit.
 *
 * `family` / `model` are the values passed to `strata launch --family/--model`.
 * Sizes are conservative estimates from the vendor's published tiers
 * (10–30 GB packs, 6–32 GB memory tiers) — validated against
 * `strata launch --plan` in 71C before the first real download.
 */
import type {
  EnvoyLocalStrataCatalogEntry,
  EnvoyLocalStrataCatalogFamily,
  EnvoyLocalStrataFit,
} from "@envoymesh/api";
import type { EnvoyLocalHardwareInfo } from "./envoy-local-hw.js";

const GB = 1024 * 1024 * 1024;

export const ENVOY_LOCAL_STRATA_CATALOG: readonly EnvoyLocalStrataCatalogFamily[] = [
  {
    id: "inkling-2-mini",
    family: "Inkling-2-Mini",
    label: "Inkling 2 Mini",
    description: "Smallest Strata pack — fast on modest machines.",
    approxBytes: 10 * GB,
    minEffectiveMemoryBytes: 6 * GB,
    tags: ["small", "6gb-tier"],
  },
  {
    id: "qwen3.8-flash-next",
    family: "Qwen3.8-Flash-Next",
    label: "Qwen 3.8 Flash Next",
    description: "General-purpose chat and reasoning.",
    approxBytes: 15 * GB,
    minEffectiveMemoryBytes: 12 * GB,
    tags: ["general", "12gb-tier"],
  },
  {
    id: "qwen3.8-flash-next-coder",
    family: "Qwen3.8-Flash-Next",
    model: "Coder",
    label: "Qwen 3.8 Flash Next Coder",
    description: "Code-focused variant of Flash Next.",
    approxBytes: 15 * GB,
    minEffectiveMemoryBytes: 12 * GB,
    tags: ["coder", "12gb-tier"],
  },
  {
    id: "hy4-flash",
    family: "Hy4-Flash",
    label: "Hy4 Flash",
    description: "Larger general model for well-equipped machines.",
    approxBytes: 20 * GB,
    minEffectiveMemoryBytes: 16 * GB,
    tags: ["general", "16gb-tier"],
  },
  {
    id: "qwen3.6-35b-a3b",
    family: "Qwen3.6-35B-A3B",
    label: "Qwen 3.6 35B A3B",
    description: "Largest Strata pack — desktop workstations only.",
    approxBytes: 30 * GB,
    minEffectiveMemoryBytes: 32 * GB,
    tags: ["large", "32gb-tier"],
  },
];

export function getEnvoyLocalStrataCatalogFamily(
  id: string,
): EnvoyLocalStrataCatalogFamily | undefined {
  return ENVOY_LOCAL_STRATA_CATALOG.find((f) => f.id === id);
}

/**
 * Headroom factor for "tight": below min × TIGHT_FACTOR the entry does not fit.
 * Between min and min × TIGHT_FACTOR it fits but shows as tight.
 */
const TIGHT_FACTOR = 1.25;

export function classifyEnvoyLocalStrataFit(
  family: EnvoyLocalStrataCatalogFamily,
  hardware: Pick<EnvoyLocalHardwareInfo, "effectiveMemoryBytes">,
): EnvoyLocalStrataFit {
  const mem = hardware.effectiveMemoryBytes;
  if (!Number.isFinite(mem) || mem <= 0) return "does-not-fit";
  if (mem >= family.minEffectiveMemoryBytes * TIGHT_FACTOR) return "fits";
  if (mem >= family.minEffectiveMemoryBytes) return "tight";
  return "does-not-fit";
}

export function listEnvoyLocalStrataCatalogWithFit(
  hardware: Pick<EnvoyLocalHardwareInfo, "effectiveMemoryBytes">,
): EnvoyLocalStrataCatalogEntry[] {
  return ENVOY_LOCAL_STRATA_CATALOG.map((family) => ({
    ...family,
    fit: classifyEnvoyLocalStrataFit(family, hardware),
  }));
}

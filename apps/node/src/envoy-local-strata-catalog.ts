/**
 * Curated Strata family catalog (Phase 71).
 * Peer: ../../EnvoyHome/packages/daemon/src/local-engine/strata-catalog.ts
 *
 * Base rows are human-facing; Strata `--family` / `--model` come from
 * `envoy-local-strata-catalog-pick.ts` (setup.py tiers — never display titles).
 */
import type {
  EnvoyLocalStrataCatalogEntry,
  EnvoyLocalStrataFit,
} from "@envoymesh/api";
import type { EnvoyLocalHardwareInfo } from "./envoy-local-hw.js";
import {
  pickEnvoyLocalStrataQuant,
  resolveEnvoyLocalStrataLaunchSpec,
  type EnvoyLocalStrataLaunchSpec,
} from "./envoy-local-strata-catalog-pick.js";

export type { EnvoyLocalStrataLaunchSpec, StrataQuantChoice } from "./envoy-local-strata-catalog-pick.js";
export {
  pickEnvoyLocalStrataQuant,
  resolveEnvoyLocalStrataLaunchSpec,
} from "./envoy-local-strata-catalog-pick.js";

export interface EnvoyLocalStrataCatalogBase {
  id: string;
  /** Strata CLI `--family` (`qwen`, `coder`, `inkling-2-mini`, …). */
  family: string;
  label: string;
  description: string;
  tags: string[];
}

export const ENVOY_LOCAL_STRATA_CATALOG: readonly EnvoyLocalStrataCatalogBase[] = [
  {
    id: "inkling-2-mini",
    family: "inkling-2-mini",
    label: "Inkling 2 Mini",
    description:
      "Thinking Machines MoE — Strata picks SQ-10 / SQ-15 / SQ-20 for your memory.",
    tags: ["small", "modest-tier"],
  },
  {
    id: "qwen3.8-flash-next",
    family: "qwen",
    label: "Qwen 3.8 Flash Next",
    description:
      "General-purpose Flash Next — Strata picks IQ2_XS…IQ3_S from your memory tier.",
    tags: ["general", "flash-next"],
  },
  {
    id: "qwen3.8-flash-next-coder",
    family: "coder",
    label: "Qwen 3.8 Flash Next Coder",
    description:
      "ISTA-DASLab expert-pruned Flash Next for code (IQ1_M; ~58 GB download; ~32 GB RAM tier).",
    tags: ["coder", "32gb-tier"],
  },
  {
    id: "hy4-flash",
    family: "hy4-flash",
    label: "Hy4 Flash",
    description:
      "Tencent Hy4-Flash .strata — Strata picks SQ-64 / SQ-96 / SQ-128 for your RAM.",
    tags: ["general", "workstation"],
  },
  {
    id: "qwen3.6-35b-a3b",
    family: "qwen36",
    label: "Qwen 3.6 35B A3B",
    description:
      "35B MoE with MTP — Strata picks UD-Q4_K_XL / UD-Q6_K_XL / Q8_0 for your memory.",
    tags: ["large", "32gb-tier"],
  },
];

export function getEnvoyLocalStrataCatalogFamily(
  id: string,
): EnvoyLocalStrataCatalogBase | undefined {
  return ENVOY_LOCAL_STRATA_CATALOG.find((f) => f.id === id);
}

const TIGHT_FACTOR = 1.25;

export function classifyEnvoyLocalStrataFit(
  minEffectiveMemoryBytes: number,
  hardware: Pick<EnvoyLocalHardwareInfo, "effectiveMemoryBytes">,
): EnvoyLocalStrataFit {
  const mem = hardware.effectiveMemoryBytes;
  if (!Number.isFinite(mem) || mem <= 0) return "does-not-fit";
  if (mem >= minEffectiveMemoryBytes * TIGHT_FACTOR) return "fits";
  if (mem >= minEffectiveMemoryBytes) return "tight";
  return "does-not-fit";
}

export function materializeEnvoyLocalStrataCatalogEntry(
  base: EnvoyLocalStrataCatalogBase,
  hardware: Pick<EnvoyLocalHardwareInfo, "effectiveMemoryBytes">,
): EnvoyLocalStrataCatalogEntry {
  const quant =
    pickEnvoyLocalStrataQuant(base.id, hardware) ??
    ({
      model: "",
      approxBytes: 0,
      minEffectiveMemoryBytes: Number.MAX_SAFE_INTEGER,
    } as const);
  return {
    ...base,
    model: quant.model,
    approxBytes: quant.approxBytes,
    minEffectiveMemoryBytes: quant.minEffectiveMemoryBytes,
    fit: classifyEnvoyLocalStrataFit(quant.minEffectiveMemoryBytes, hardware),
  };
}

export function listEnvoyLocalStrataCatalogWithFit(
  hardware: Pick<EnvoyLocalHardwareInfo, "effectiveMemoryBytes">,
): EnvoyLocalStrataCatalogEntry[] {
  return ENVOY_LOCAL_STRATA_CATALOG.map((family) =>
    materializeEnvoyLocalStrataCatalogEntry(family, hardware),
  );
}
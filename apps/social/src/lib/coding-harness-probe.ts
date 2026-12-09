/**
 * Coding harness probe — EnvoyDev-aligned Ready / Not ready.
 * Mirrors EnvoyGo `coding_harness_probe.dart`.
 */
import {
  codingHarnessToExtAgentId,
  type CodingHarnessId,
} from "@envoymesh/api";

/**
 * What a row's badge can say about an agent on this machine.
 *
 * **Declared once, here.** Two components used to declare their own narrower version of this union
 * (`CodingProjectPickerModal` without `not-ready`, `CodingNewSessionSheet` without the lib's exact
 * membership), which compiled fine in isolation and failed the moment one component's
 * `Partial<Record<CodingHarnessId, HarnessProbeBadge>>` was handed to the other — a mismatch that says
 * "these are two different types wearing one name". The superset is the honest one: every value below
 * is something a probe can report.
 */
export type HarnessProbeBadge = "ready" | "not-ready" | "checking" | "install" | "unknown";

export type HarnessProbeResult = {
  badge: HarnessProbeBadge;
  line?: string;
  hint?: string;
  installCommand?: string;
  installLink?: string;
};

type ProbeClient = {
  getEnvoyHarnessStatus?: () => Promise<{ state?: string; error?: string }>;
  getPiStatus?: () => Promise<{ state?: string; error?: string }>;
  probeExtAgent?: (params: {
    agentId: string;
  }) => Promise<{
    installState?: string;
    reachable?: boolean;
    /** Top-level setup / auth hint (used when installGuide.startHint is absent). */
    hint?: string;
    installGuide?: {
      installed?: boolean;
      installCommand?: string;
      homepageUrl?: string;
      installLink?: string;
      startHint?: string;
      command?: string;
      commonIssues?: string[];
    };
  }>;
};

/** Collapse legacy install/unknown badges to Not ready for display. */
export function harnessProbeLabelKey(
  badge: HarnessProbeBadge | "install" | "unknown" | undefined,
): "ready" | "not-ready" | "checking" | undefined {
  if (!badge) return undefined;
  if (badge === "ready") return "ready";
  if (badge === "checking") return "checking";
  return "not-ready";
}

export async function probeCodingHarness(
  client: ProbeClient,
  harness: CodingHarnessId,
): Promise<HarnessProbeResult> {
  try {
    if (harness === "envoy-harness") {
      const get = client.getEnvoyHarnessStatus;
      if (!get) return { badge: "not-ready", line: "Status unavailable." };
      const s = await get();
      if (s.state === "ready") {
        return { badge: "ready", line: "Ready on this home computer." };
      }
      return {
        badge: "not-ready",
        line: s.error?.trim() || "Envoy Harness is not ready yet.",
        hint: s.error,
      };
    }

    if (harness === "pi") {
      const get = client.getPiStatus;
      if (!get) return { badge: "not-ready", line: "Status unavailable." };
      const s = await get();
      const state = s.state ?? "";
      if (state === "ready" || state === "stopped" || state === "starting") {
        return {
          badge: "ready",
          line:
            state === "ready"
              ? "Ready on this home computer."
              : "Will start when you send a message.",
        };
      }
      if (state === "disabled") {
        return {
          badge: "not-ready",
          line: "Disabled — enable in Settings → AI.",
          hint: "Pi is disabled. Enable it in Settings → AI.",
        };
      }
      if (state === "not-installed") {
        return {
          badge: "not-ready",
          line: "Pi CLI not installed on this home computer.",
          hint: "Install the Pi CLI (`npm install -g @earendil-works/pi-coding-agent`), then Check again.",
          installCommand: "npm install -g @earendil-works/pi-coding-agent",
        };
      }
      return {
        badge: "not-ready",
        line: s.error?.trim() || "Pi is not ready.",
        hint: s.error,
      };
    }

    const agentId = codingHarnessToExtAgentId(harness);
    const probe = client.probeExtAgent;
    if (!agentId || !probe) {
      return { badge: "not-ready", line: "Could not confirm install status." };
    }
    const r = await probe({ agentId });
    const guide = r.installGuide;
    const cmd = guide?.installCommand?.trim();
    const link = guide?.installLink?.trim() || guide?.homepageUrl?.trim();
    const topHint = r.hint?.trim() || "";
    const startHint = guide?.startHint?.trim() || topHint || undefined;

    if (r.installState === "unsupported") {
      return {
        badge: "not-ready",
        line: "Cannot drive this agent on this machine yet.",
        hint: startHint,
      };
    }
    if (r.installState === "not-installed" || guide?.installed === false) {
      const issues = Array.isArray(guide?.commonIssues)
        ? guide.commonIssues.map((s) => String(s).trim()).filter(Boolean)
        : [];
      const hint =
        startHint ||
        issues[0] ||
        "Install this agent on your home computer.";
      return {
        badge: "not-ready",
        line: cmd || "Not installed",
        hint,
        installCommand: cmd,
        installLink: link,
      };
    }
    if (r.installState === "installed" || r.reachable) {
      // Binary on PATH is not enough — sidecar must be reachable (auth/setup).
      if (r.reachable !== true) {
        return {
          badge: "not-ready",
          line: "Installed — needs a short setup step.",
          hint:
            startHint ||
            "Installed on this computer but not ready to run yet. Sign in or finish setup, then Check again.",
          installCommand: cmd,
          installLink: link,
        };
      }
      return {
        badge: "ready",
        line: guide?.command
          ? `Ready (${guide.command}).`
          : "Ready on this home computer.",
        hint: startHint,
      };
    }
    return {
      badge: "not-ready",
      line: startHint || "Could not confirm install status.",
      hint: startHint,
      installCommand: cmd,
      installLink: link,
    };
  } catch (e) {
    return {
      badge: "not-ready",
      line: e instanceof Error ? e.message : String(e),
    };
  }
}

/** True when the picker should open the install/resolve dialog. */
export function harnessNeedsResolve(
  badge: HarnessProbeBadge | "install" | "unknown" | undefined,
): boolean {
  return (
    badge === "not-ready" || badge === "install" || badge === "unknown"
  );
}

/**
 * Agents the task / project / defaults pickers may *select*.
 * Featured Not-ready agents can still be *listed* (disabled / summary);
 * only `ready` is selectable. Install and check live in Settings → Coding tools.
 */
export function readyCodingHarnesses(
  probe: Partial<Record<CodingHarnessId, HarnessProbeBadge>>,
  candidates: readonly CodingHarnessId[],
): CodingHarnessId[] {
  return candidates.filter((id) => probe[id] === "ready");
}

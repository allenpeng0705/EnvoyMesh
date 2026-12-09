/**
 * External agent bridge definitions (HomeClaw, Hermes, OpenHuman, …).
 * Persisted in the home node's `bridge-config.json`.
 */

// Re-exported from `@envoymesh/protocol` so `@envoymesh/api`'s public surface is
// unchanged (see the note at each declaration site below).
import type { ExtAgentCommandDescriptor, ExtAgentDefinition } from "@envoymesh/protocol";
import {
  codingProviderInstallDocsUrl,
  codingProviderInstallHint,
  codingProviderIsBundler,
  codingProviderProbeBinary,
  getCodingProvider,
} from "./coding-provider-catalog.js";
// The other four moved types are re-exported below but not used in this file,
// so they are deliberately absent from the import above (an unused `import type`
// survives no lint here and only invites the question of whether it is needed).
export type {
  ExtAgentCommandIntercept,
  ExtAgentCommandDescriptor,
  ExtAgentDefinition,
  HomeFsPreviewKind,
  PreviewHomeFsFileParams,
  PreviewHomeFsFileResult,
} from "@envoymesh/protocol";
export {
  EXT_AGENTS_WITH_PROJECT_PATH,
  extAgentUsesProjectPath,
} from "@envoymesh/protocol";

/** Built-in presets shipped with EnvoyMesh. */
export const DEFAULT_EXT_AGENTS: ExtAgentDefinition[] = [
  {
    id: "envoy-harness",
    name: "Envoy",
    adapter: "envoymesh-message",
    url: "http://127.0.0.1:8030/message",
    enabled: true,
  },
  {
    id: "pi",
    name: "Pi",
    adapter: "envoymesh-message",
    url: "http://127.0.0.1:8022/message",
    enabled: true,
  },
  {
    id: "homeclaw",
    name: "HomeClaw",
    adapter: "envoymesh-message",
    url: "http://127.0.0.1:8010/message",
    enabled: true,
  },
  {
    id: "hermes",
    name: "Hermes",
    adapter: "envoymesh-message",
    url: "http://127.0.0.1:8020/message",
    enabled: true,
  },
  {
    id: "openhuman",
    name: "OpenHuman",
    adapter: "envoymesh-message",
    url: "http://127.0.0.1:8021/message",
    enabled: false,
  },
  // Phase 55D — codex (OpenAI Codex CLI) and claudecode (Anthropic
  // Claude Code). Both ship as their own supervised daemons
  // (55B / 55C). Defaults to `enabled: true` so the Settings picker
  // shows them out of the box; users can disable them in Settings
  // when the binary isn't installed. The bridge sidecar ports
  // (8023 / 8024) are additive to the existing 8010 / 8020 / 8021
  // / 8022 — no port below 1024.
  {
    id: "codex",
    name: "Codex",
    adapter: "envoymesh-message",
    url: "http://127.0.0.1:8023/message",
    enabled: true,
  },
  {
    id: "claudecode",
    name: "Claude Code",
    adapter: "envoymesh-message",
    url: "http://127.0.0.1:8024/message",
    enabled: true,
  },
  // Phase 56A / 56B / 56C — three one-shot CLI backends sharing the
  // `OneShotCliBackend` base (subprocess per ask). All enabled by
  // default like codex/claudecode; users can disable when the
  // binary isn't installed. Sidecar ports 8025 / 8026 / 8027
  // are additive to the existing 8010 / 8020-8024.
  {
    id: "cursor",
    name: "Cursor CLI",
    adapter: "envoymesh-message",
    url: "http://127.0.0.1:8025/message",
    enabled: true,
  },
  {
    id: "aider",
    name: "Aider",
    adapter: "envoymesh-message",
    url: "http://127.0.0.1:8026/message",
    enabled: true,
  },
  {
    id: "mmx",
    name: "MiniMax MMX-CLI",
    adapter: "envoymesh-message",
    url: "http://127.0.0.1:8027/message",
    enabled: true,
  },
  // Phase 68-C3 — OpenCode + CodeWhale (one-shot CLI backends).
  // Ports 8028 / 8029 are additive (8026/8027 already used by aider/mmx).
  {
    id: "opencode",
    name: "OpenCode",
    adapter: "envoymesh-message",
    url: "http://127.0.0.1:8028/message",
    enabled: true,
  },
  {
    id: "codewhale",
    name: "CodeWhale",
    adapter: "envoymesh-message",
    url: "http://127.0.0.1:8029/message",
    enabled: true,
  },
];

export function mergeExtAgentPresets(
  configured?: ExtAgentDefinition[],
): ExtAgentDefinition[] {
  const byId = new Map(DEFAULT_EXT_AGENTS.map((a) => [a.id, { ...a }]));
  for (const agent of configured ?? []) {
    const id = agent.id?.trim();
    if (!id) continue;
    const preset = byId.get(id);
    if (!preset) {
      byId.set(id, { ...agent, id });
      continue;
    }
    const merged = { ...preset, ...agent, id };
    // Drop legacy "Pi (built-in)" label from older bridge-config.json.
    if (merged.name === "Pi (built-in)") merged.name = preset.name;
    byId.set(id, merged);
  }
  return [...byId.values()];
}

export function resolveActiveExtAgent(
  extAgents: ExtAgentDefinition[],
  activeExtAgentId: string | undefined,
): ExtAgentDefinition | undefined {
  const id = activeExtAgentId?.trim();
  if (id) {
    const match = extAgents.find((a) => a.id === id);
    if (match) return match;
  }
  return extAgents.find((a) => a.enabled) ?? extAgents[0];
}

/**
 * Soft reachability of the active (or requested) Ext Agent backend.
 * Used by the switcher + Ext Agent chat banner — does not block switching.
 */
export interface ExtAgentReachability {
  agentId: string;
  agentName: string;
  /** True for built-in Envoy (`envoy-harness`) — no separate CLI install. */
  builtIn: boolean;
  reachable: boolean;
  /** Short operator hint when not reachable (English; UI may i18n by agentId). */
  hint: string;
  checkedAt: string;
  /**
   * Best-effort install classification. For built-in agents (envoy-harness) this is
   * always `"installed"`. For external agents (Hermes, OpenHuman, codex,
   * claudecode), `"installed"` means the binary was found on `$PATH`;
   * `"not-installed"` means the binary is missing (Settings UI should
   * surface the `installGuide`); `"unsupported"` means the platform
   * can't run the binary (e.g. Windows-only); `"unknown"` means we
   * couldn't determine (PATH probe failed for an unrelated reason).
   */
  installState: InstallState;
  /**
   * Populated when `installState === "not-installed"` so the Settings UI
   * can show an Install Required card. May also be populated for
   * `"unknown"` to give the user a generic install hint.
   */
  installGuide?: ExtAgentInstallGuide;
}

// ─── moved to `@envoymesh/protocol` ─────────────────────────────────────────
// The shared slice of the ext-agent contract now lives in
// `@envoymesh/protocol` (`ext-agent-contract.ts`) and is re-exported at the
// top of this file: `@envoymesh/node-core` needs it, and importing it from
// `@envoymesh/api` classified node-core `product-bound` (E9), which made the
// whole package unusable from any reusable module. No importer changed —
// `@envoymesh/api` still exports every name below.
// ────────────────────────────────────────────────────────────────────────────

/**
 * Per-agent slash catalog for Ext Agent chat (Social / EnvoyGo).
 * HomeClaw returns an empty `commands` list with a limitation note.
 */
export interface ExtAgentCommandCatalog {
  agentId: string;
  agentName: string;
  commands: ExtAgentCommandDescriptor[];
  /** Optional model ids for `/model` autocomplete (Hermes/OpenHuman). */
  models?: Array<{ id: string; label?: string }>;
  /** True when `/model` is handled by Envoy (session override), not forwarded. */
  supportsSessionModel?: boolean;
  /** Current session model override (if any). */
  sessionModel?: string;
  /** Default model used when no session override is set. */
  defaultModel?: string;
  catalogVersion: string;
  fetchedAt: string;
  limitations?: string[];
}

/** Params for {@link NodeService.getExtAgentCommandCatalog}. */
export interface GetExtAgentCommandCatalogParams {
  /** When omitted, uses the currently active Ext Agent. */
  agentId?: string;
  /**
   * When true, ask the installed agent which models it publishes
   * (`session/new` config options), instead of a fixed list.
   * Coding task forms set this. Chat autocomplete leaves it off.
   */
  probeModels?: boolean;
}

/** Params for {@link NodeService.setExtAgentSessionModel}. */
export interface SetExtAgentSessionModelParams {
  /** When omitted, uses the currently active Ext Agent. */
  agentId?: string;
  /**
   * Model id to use for subsequent Ext Agent turns in this session.
   * Empty / omitted clears the override (back to default).
   */
  model?: string | null;
}

export interface SetExtAgentSessionModelResult {
  agentId: string;
  /** Resolved model after set/clear (undefined means default). */
  sessionModel?: string;
  supportsSessionModel: boolean;
}

/** Params for {@link NodeService.getHomeFsInfo} / list — owner-only. */
export interface HomeFsInfo {
  platform: "darwin" | "linux" | "win32" | "other";
  pathSep: string;
  homeDir: string;
  roots: string[];
}

export interface HomeFsEntry {
  name: string;
  kind: "dir" | "file";
  path: string;
}

export interface ListHomeFsEntriesParams {
  /** Absolute path on the home node; omit to start at homeDir. */
  path?: string;
  dirsOnly?: boolean;
}

export interface ListHomeFsEntriesResult {
  path: string;
  parent?: string;
  entries: HomeFsEntry[];
}

/** Result of {@link NodeService.discoverObsidianVaults} — owner only. */
export interface DiscoverObsidianVaultsResult {
  paths: string[];
  sources: Array<{ path: string; source: "obsidian.json" | "scan" }>;
}

/** Allowlisted desktop apps the home node may launch (owner only). */
export type DesktopAppId = "obsidian" | "notion";

/** Official product / download pages (Open fallback + Plugins card links). */
export const DESKTOP_APP_SITE = {
  obsidian: {
    home: "https://obsidian.md",
    download: "https://obsidian.md/download",
  },
  notion: {
    home: "https://www.notion.so",
    download: "https://www.notion.com/desktop",
  },
} as const;

export interface OpenDesktopAppParams {
  app: DesktopAppId;
}

export interface OpenDesktopAppResult {
  ok: boolean;
  error?: string;
  /**
   * True when the local app was missing and the product website was opened instead
   * (download / web home).
   */
  openedWebsite?: boolean;
  /** URL opened when `openedWebsite` is true. */
  websiteUrl?: string;
}

export interface GetExtAgentProjectPathParams {
  agentId?: string;
}

export interface ExtAgentProjectPathResult {
  agentId: string;
  /** Absolute path when set; omitted when unset / cleared. */
  projectPath?: string;
  /** False for agents that ignore project folders (Hermes, HomeClaw, …). */
  usesProjectPath: boolean;
}

export interface SetExtAgentProjectPathParams {
  agentId?: string;
  /** Absolute directory on the home node; null/empty clears. */
  projectPath?: string | null;
}

// ─── moved to `@envoymesh/protocol` ─────────────────────────────────────────
// The shared slice of the ext-agent contract now lives in
// `@envoymesh/protocol` (`ext-agent-contract.ts`) and is re-exported at the
// top of this file: `@envoymesh/node-core` needs it, and importing it from
// `@envoymesh/api` classified node-core `product-bound` (E9), which made the
// whole package unusable from any reusable module. No importer changed —
// `@envoymesh/api` still exports every name below.
// ────────────────────────────────────────────────────────────────────────────

/** MiniMax MMX-CLI media kinds for Envoy-intercepted slash commands. */
export type MmxMediaKind =
  | "image"
  | "video"
  | "speech"
  | "music"
  | "vision"
  | "search"
  | "quota"
  | "auth";

export interface RunMmxMediaCommandParams {
  kind: MmxMediaKind;
  /** Prompt / synthesis text / search query. */
  prompt?: string;
  /** Vision: local absolute path or URL. */
  target?: string;
}

export interface RunMmxMediaCommandResult {
  ok: boolean;
  kind: MmxMediaKind;
  /** Absolute path on the home node when a file was written. */
  path?: string;
  text?: string;
  mimeType?: string;
  contentBase64?: string;
  error?: string;
}

/** Reveal an absolute path on the home node in the OS file manager (owner only). */
export interface RevealHomeFsPathParams {
  path: string;
}

export interface RevealHomeFsPathResult {
  ok: boolean;
  error?: string;
}

/** Home-node file ref for EnvoyAI / Ext Agent chat attachments. */
export interface AgentAttachmentRef {
  /** Absolute path on the home node. */
  path: string;
  name?: string;
  mimeType?: string;
}

export interface UploadEnvoyAttachmentParams {
  filename: string;
  mimeType?: string;
  contentBase64: string;
  /**
   * When set, write under `{targetDir}/.envoy-attachments/` (project-scoped EH
   * picks) instead of `{profileDir}/envoy-uploads/`.
   */
  targetDir?: string;
}

export interface UploadEnvoyAttachmentResult {
  ok: boolean;
  path?: string;
  name?: string;
  mimeType?: string;
  sizeBytes?: number;
  error?: string;
}

export interface BuildAgentAttachmentContextParams {
  attachments: AgentAttachmentRef[];
}

export interface BuildAgentAttachmentContextResult {
  ok: boolean;
  contextText?: string;
  error?: string;
}

/** Agents that honor {@link ExtAgentDefinition.projectPath} as cwd. */
// ─── moved to `@envoymesh/protocol` ─────────────────────────────────────────
// The shared slice of the ext-agent contract now lives in
// `@envoymesh/protocol` (`ext-agent-contract.ts`) and is re-exported at the
// top of this file: `@envoymesh/node-core` needs it, and importing it from
// `@envoymesh/api` classified node-core `product-bound` (E9), which made the
// whole package unusable from any reusable module. No importer changed —
// `@envoymesh/api` still exports every name below.
// ────────────────────────────────────────────────────────────────────────────

/**
 * Whether the Ext Agent's binary is installed on the current machine.
 * Used by the Settings UI status indicator (green/amber/red) and by the
 * chat switcher to decide between a modal and a toast.
 */
export type InstallState =
  | "installed"
  | "not-installed"
  | "unsupported"
  | "unknown";

/**
 * Install / verify / docs payload for the Install Required card.
 * Returned by `getExtAgentInstallGuide(agentId, installState)` and
 * attached to `ExtAgentReachability` when the agent's binary is
 * missing or install state is unknown.
 */
export interface ExtAgentInstallGuide {
  agentId: string;
  /**
   * Convenience mirror of the `installState` arg — `true` when
   * `installState === "installed"`, otherwise `false`. UI code can
   * just check `installGuide.installed` without re-comparing strings.
   */
  installed: boolean;
  /**
   * The binary name as the user would type it on the command line.
   * `codex` for the codex CLI, `claude` for claudecode (the binary
   * that ships with `@anthropic-ai/claude-code`).
   */
  command: string;
  /** Command the Settings UI displays verbatim. */
  installCommand: string;
  /** Command the user can run to confirm a successful install. */
  verifyCommand: string;
  /** Short operator hint (reuses `defaultExtAgentStartHint`). */
  startHint: string;
  homepageUrl?: string;
  /** Short label for the homepage link. */
  homepageLabel: string;
  /**
   * 2-4 short bullets covering the most common install / start
   * failures. The Settings UI renders these as a checklist.
   */
  commonIssues: string[];
}

/** Default start hints for non-built-in Ext Agents (see docs/Ext_Agent_guide.md). */
export function defaultExtAgentStartHint(agentId: string): string {
  switch (agentId) {
    case "homeclaw":
      return "Install HomeClaw from https://www.homeclaw.cn (clone repo → ./install.sh on Mac/Linux, or .\\install.ps1 / install.bat on Windows). Start Core with `python -m main start` (or Portal: `python -m main portal`), keep it running, then confirm http://127.0.0.1:8010/status. EnvoyMesh does not start HomeClaw for you.";
    case "hermes":
      return "EnvoyMesh starts Hermes when needed (`hermes gateway run`). Set API_SERVER_ENABLED=true and API_SERVER_KEY in Hermes config; keep `hermes` on PATH.";
    case "openhuman":
      return "Install and open OpenHuman.app, and keep it running while you chat. EnvoyMesh reuses the app’s core on :7788.";
    case "codex":
      return "Codex CLI found but app-server is not ready — confirm OPENAI_API_KEY is in the home-node environment, then retry (or send a chat message to warm it up).";
    case "claudecode":
      return "Claude Code CLI found but not authenticated — run `claude auth login`, or set ANTHROPIC_API_KEY in the home-node environment, then retry.";
    case "cursor":
      return "Install the Cursor CLI: `curl https://cursor.com/install -fsS | bash`. First run opens a browser for OAuth login; ensure `cursor-agent --version` works.";
    case "aider":
      return "Install Aider onto a PATH the home node can see: `uv tool install aider-chat` (preferred) or `pip install --user aider-chat`. Then `aider --version`, set ANTHROPIC_API_KEY or OPENAI_API_KEY on the home node, and restart the node.";
    case "mmx":
      return "Install MMX-CLI: `npm install -g mmx-cli`. Then run `mmx auth login --api-key sk-xxxx` to authenticate; the CLI auto-detects global vs CN region from the key prefix.";
    case "opencode":
      return "Install OpenCode: `curl -fsSL https://opencode.ai/install | bash` (or `npm install -g opencode-ai`). Then `opencode --version` and `opencode auth login`.";
    case "codewhale":
      return "Install CodeWhale: `curl -fsSL https://codewhale.net/install.sh | sh` (or `npm install -g codewhale`). Then `codewhale --version` and `codewhale auth set --provider deepseek` (or set your provider key).";
    case "envoy-harness":
      return "Built-in Envoy assistant on this computer. Needs a model provider in Settings → AI (not mock/disabled).";
    case "pi":
      return "Install the Pi CLI on your home computer (`npm install -g @earendil-works/pi-coding-agent`), then confirm Settings → AI has a real model.";
    default: {
      const cat = getCodingProvider(agentId);
      if (cat) return codingProviderInstallHint(cat);
      return "Start the external agent process, then confirm its HTTP endpoint is reachable.";
    }
  }
}

/**
 * Install / docs metadata for Settings → External Agent Bridge.
 * Not persisted on `ExtAgentDefinition` — lookup by preset id only.
 */
export interface ExtAgentInstallInfo {
  agentId: string;
  /** Official product homepage or install docs. */
  homepageUrl?: string;
  /** Short label for the link (e.g. "Hermes docs"). */
  homepageLabel: string;
  /** One-line how to start / that it's built-in. */
  startHint: string;
  builtIn: boolean;
}

/** Official install / docs links shown when selecting an Ext Agent in Settings. */
export function getExtAgentInstallInfo(agentId: string): ExtAgentInstallInfo {
  const id = agentId.trim() || "envoy-harness";
  switch (id) {
    case "envoy-harness":
      return {
        agentId: id,
        homepageLabel: "Envoy (built-in)",
        startHint: defaultExtAgentStartHint(id),
        builtIn: true,
      };
    case "pi":
      return {
        agentId: id,
        homepageUrl: "https://github.com/earendil-works/pi",
        homepageLabel: "Pi on GitHub",
        startHint: defaultExtAgentStartHint(id),
        builtIn: false,
      };
    case "homeclaw":
      return {
        agentId: id,
        homepageUrl: "https://www.homeclaw.cn/",
        homepageLabel: "HomeClaw website",
        startHint: defaultExtAgentStartHint(id),
        builtIn: false,
      };
    case "hermes":
      return {
        agentId: id,
        homepageUrl: "https://hermes-agent.nousresearch.com/docs/",
        homepageLabel: "Hermes docs",
        startHint: defaultExtAgentStartHint(id),
        builtIn: false,
      };
    case "openhuman":
      return {
        agentId: id,
        homepageUrl: "https://tinyhumans.ai/openhuman",
        homepageLabel: "OpenHuman website",
        startHint: defaultExtAgentStartHint(id),
        builtIn: false,
      };
    case "codex":
      return {
        agentId: id,
        homepageUrl: "https://github.com/openai/codex",
        homepageLabel: "Codex on GitHub",
        startHint: defaultExtAgentStartHint(id),
        builtIn: false,
      };
    case "claudecode":
      return {
        agentId: id,
        homepageUrl: "https://docs.claude.com/en/docs/claude-code",
        homepageLabel: "Claude Code docs",
        startHint: defaultExtAgentStartHint(id),
        builtIn: false,
      };
    case "cursor":
      return {
        agentId: id,
        homepageUrl: "https://docs.cursor.com/en/cli",
        homepageLabel: "Cursor CLI docs",
        startHint: defaultExtAgentStartHint(id),
        builtIn: false,
      };
    case "aider":
      return {
        agentId: id,
        homepageUrl: "https://aider.chat/docs/",
        homepageLabel: "Aider docs",
        startHint: defaultExtAgentStartHint(id),
        builtIn: false,
      };
    case "mmx":
      return {
        agentId: id,
        homepageUrl: "https://github.com/MiniMax-AI/cli",
        homepageLabel: "MMX-CLI on GitHub",
        startHint: defaultExtAgentStartHint(id),
        builtIn: false,
      };
    case "opencode":
      return {
        agentId: id,
        homepageUrl: "https://opencode.ai/",
        homepageLabel: "OpenCode website",
        startHint: defaultExtAgentStartHint(id),
        builtIn: false,
      };
    case "codewhale":
      return {
        agentId: id,
        homepageUrl: "https://codewhale.net/",
        homepageLabel: "CodeWhale website",
        startHint: defaultExtAgentStartHint(id),
        builtIn: false,
      };
    default: {
      const cat = getCodingProvider(id);
      if (cat) {
        return {
          agentId: id,
          homepageUrl: cat.installLink,
          homepageLabel: `${cat.title} docs`,
          startHint: codingProviderInstallHint(cat),
          builtIn: false,
        };
      }
      return {
        agentId: id,
        homepageLabel: "Docs",
        startHint: defaultExtAgentStartHint(id),
        builtIn: false,
      };
    }
  }
}

/**
 * Per-agent install command table for the Install Required card.
 * `command` is the binary the user types (e.g. `claude` for
 * `@anthropic-ai/claude-code`). `installCommand` is the
 * copy-pasteable install line. `verifyCommand` confirms a
 * successful install. `commonIssues` is a short list of
 * troubleshooting bullets rendered as a checklist.
 */
interface InstallTableRow {
  command: string;
  installCommand: string;
  verifyCommand: string;
  homepageUrl?: string;
  homepageLabel: string;
  commonIssues: string[];
}

const INSTALL_TABLE: Record<string, InstallTableRow> = {
  pi: {
    command: "pi",
    installCommand: "npm install -g @earendil-works/pi-coding-agent",
    verifyCommand: "pi --version",
    homepageUrl: "https://github.com/earendil-works/pi",
    homepageLabel: "Pi on GitHub",
    commonIssues: [
      "Pi is optional — install the CLI on the home computer, not on your phone.",
      "Confirm `pi --version` works in a terminal the home node can see (GUI apps often miss nvm PATH).",
      "Set a real model provider in Settings → AI (not mock/disabled).",
    ],
  },
  homeclaw: {
    // Not a PATH CLI — EnvoyMesh probes :8010. `command` is a display
    // label for the Install Required card body ("Install {command}…").
    command: "HomeClaw",
    installCommand:
      "git clone https://github.com/allenpeng0705/HomeClaw.git && cd HomeClaw && chmod +x install.sh && ./install.sh",
    verifyCommand: "curl -sS http://127.0.0.1:8010/status",
    homepageUrl: "https://www.homeclaw.cn/",
    homepageLabel: "HomeClaw website",
    commonIssues: [
      "Install guide: https://www.homeclaw.cn/en/install/ — Mac/Linux: `./install.sh`. Windows: `.\\install.ps1` or `install.bat` (PowerShell Bypass if unsigned).",
      "Start Core from the HomeClaw repo: `python -m main start`. Or open Portal (`python -m main portal` → http://127.0.0.1:18472) and start Core there. Keep Core running while you chat.",
      "Verify the EnvoyMesh channel: `curl -sS http://127.0.0.1:8010/status`. EnvoyMesh does not autostart HomeClaw.",
      "If chat has no reply, set HomeClaw `ENVOYMESH_BRIDGE_URL` to the home-node bridge (default `http://127.0.0.1:3031/bridge/send`, or `:4031` with port offset) and confirm the EnvoyMesh channel is enabled.",
    ],
  },
  codex: {
    command: "codex",
    installCommand: "npm install -g @openai/codex",
    verifyCommand: "codex --version",
    homepageUrl: "https://github.com/openai/codex",
    homepageLabel: "Codex on GitHub",
    commonIssues: [
      "Set OPENAI_API_KEY in your shell before running codex.",
      "If `codex app-server` fails, run `codex --version` to confirm the CLI is on PATH.",
      "Codex CLI requires Node.js 18+; verify with `node --version`.",
    ],
  },
  claudecode: {
    command: "claude",
    installCommand: "npm install -g @anthropic-ai/claude-code",
    verifyCommand: "claude --version",
    homepageUrl: "https://docs.claude.com/en/docs/claude-code",
    homepageLabel: "Claude Code docs",
    commonIssues: [
      "Run `claude auth login` (browser OAuth) or set ANTHROPIC_API_KEY in the home-node environment.",
      "If `claude --version` fails, try `npm install -g @anthropic-ai/claude-code` again.",
      "Claude Code requires Node.js 18+; verify with `node --version`.",
    ],
  },
  hermes: {
    command: "hermes",
    installCommand:
      "curl -fsSL https://raw.githubusercontent.com/NousResearch/hermes-agent/main/scripts/install.sh | bash",
    verifyCommand: "hermes --version",
    homepageUrl: "https://hermes-agent.nousresearch.com/docs/",
    homepageLabel: "Hermes docs",
    commonIssues: [
      "Set API_SERVER_ENABLED=true and API_SERVER_KEY in your hermes config (e.g. ~/.hermes/.env).",
      "EnvoyMesh autostarts `hermes gateway run` when the CLI is on PATH; disable with ENVOYMESH_EXT_AGENT_AUTOSTART=0.",
      "Hermes health endpoint: GET http://127.0.0.1:8642/v1/models.",
    ],
  },
  openhuman: {
    command: "openhuman",
    installCommand:
      "curl -fsSL https://raw.githubusercontent.com/tinyhumansai/openhuman/main/scripts/install.sh | bash",
    verifyCommand:
      "curl -sS http://127.0.0.1:7788/health  # after launching OpenHuman.app",
    homepageUrl: "https://tinyhumans.ai/openhuman",
    homepageLabel: "OpenHuman website",
    commonIssues: [
      "Install OpenHuman.app (website or: curl -fsSL https://raw.githubusercontent.com/tinyhumansai/openhuman/main/scripts/install.sh | bash).",
      "Keep OpenHuman.app running while chatting — EnvoyMesh reuses its core on :7788.",
      "Health check: GET http://127.0.0.1:7788/health.",
    ],
  },
  cursor: {
    command: "cursor-agent",
    installCommand: "curl https://cursor.com/install -fsS | bash",
    verifyCommand: "cursor-agent --version",
    homepageUrl: "https://docs.cursor.com/en/cli",
    homepageLabel: "Cursor CLI docs",
    commonIssues: [
      "First run opens a browser for OAuth login (no terminal API-key prompt).",
      "If `cursor-agent --version` fails, ensure the install path (default ~/.cursor/bin) is on $PATH.",
      "Cursor CLI requires Node.js 18+; verify with `node --version`.",
    ],
  },
  aider: {
    command: "aider",
    // Prefer uv/user install so `~/.local/bin/aider` is on PATH for the
    // home node (conda-only installs are easy to miss when the env is
    // not activated for that process).
    installCommand: "uv tool install aider-chat",
    verifyCommand: "aider --version",
    homepageUrl: "https://aider.chat/docs/",
    homepageLabel: "Aider docs",
    commonIssues: [
      "Preferred: `uv tool install aider-chat` (puts `aider` in ~/.local/bin). Alternative: `pip install --user aider-chat`. Avoid bare `pip install` into a random conda/venv unless that `aider` is also on PATH.",
      "Verify in a new terminal: `which aider` and `aider --version`. Then restart the EnvoyMesh home node so the Ext Agent probe picks it up.",
      "If Aider only lives in a conda env (`conda activate …`), either symlink it (`ln -sf \"$(which aider)\" ~/.local/bin/aider` while the env is active) or install with uv/`pip --user` instead.",
      "Set ANTHROPIC_API_KEY or OPENAI_API_KEY in the home-node environment (not only your interactive shell), then restart the node. Python 3.8+ required.",
    ],
  },
  mmx: {
    command: "mmx",
    installCommand: "npm install -g mmx-cli",
    verifyCommand: "mmx --version",
    homepageUrl: "https://github.com/MiniMax-AI/cli",
    homepageLabel: "MMX-CLI on GitHub",
    commonIssues: [
      "Run `mmx auth login --api-key sk-xxxx` to authenticate; OAuth (browser) is also supported.",
      "Region is auto-detected by the CLI from the API key prefix (global vs CN).",
      "MMX-CLI requires Node.js 18+; verify with `node --version`.",
    ],
  },
  opencode: {
    command: "opencode",
    // Official install script (macOS/Linux); npm package is `opencode-ai`
    // (unscoped `opencode` on npm is a different project).
    installCommand: "curl -fsSL https://opencode.ai/install | bash",
    verifyCommand: "opencode --version",
    homepageUrl: "https://opencode.ai/",
    homepageLabel: "OpenCode website",
    commonIssues: [
      "Alternative: `npm install -g opencode-ai` (package name is opencode-ai, not opencode).",
      "Run `opencode auth login` to configure a model provider.",
      "If `opencode --version` fails after curl install, add `~/.local/bin` to PATH and restart the home node.",
    ],
  },
  codewhale: {
    command: "codewhale",
    installCommand: "curl -fsSL https://codewhale.net/install.sh | sh",
    verifyCommand: "codewhale --version",
    homepageUrl: "https://codewhale.net/",
    homepageLabel: "CodeWhale website",
    commonIssues: [
      "Alternative: `npm install -g codewhale` (Node 18+).",
      "Authenticate with `codewhale auth set --provider deepseek` (or another supported provider).",
      "If `codewhale --version` fails after curl install, add `~/.local/bin` to PATH and restart the home node.",
    ],
  },
};

/**
 * Returns the Install Required card payload for a given agent.
 *
 * - Built-in agents (`envoy-harness`) always return `installed: true` with no
 *   install commands.
 * - For `pi` / `codex` / `claudecode` / `hermes` / `openhuman`, the row is
 *   looked up from the per-agent table. `installed` is true only when
 *   the caller passes `installState === "installed"`.
 * - Unknown / custom agents fall back to a generic row with no
 *   commands — UI should still surface a "this agent has no install
 *   recipe" hint.
 */
export function getExtAgentInstallGuide(
  agentId: string,
  installState: InstallState = "unknown",
): ExtAgentInstallGuide {
  const id = agentId.trim() || "envoy-harness";
  const info = getExtAgentInstallInfo(id);
  const isInstalled = installState === "installed";

  if (id === "envoy-harness") {
    return {
      agentId: id,
      installed: true,
      command: "envoy",
      installCommand: "",
      verifyCommand: "",
      startHint: info.startHint,
      ...(info.homepageUrl ? { homepageUrl: info.homepageUrl } : {}),
      homepageLabel: info.homepageLabel,
      commonIssues: [],
    };
  }

  const row = INSTALL_TABLE[id];
  if (!row) {
    const cat = getCodingProvider(id);
    if (cat) {
      const probeBin = codingProviderProbeBinary(cat);
      const bundler = codingProviderIsBundler(cat);
      const runCmd = cat.installCommand ?? cat.command.join(" ");
      return {
        agentId: id,
        installed: isInstalled,
        // Prefer the product name for card body ("Nova isn't…"), not `npx`.
        command: bundler ? cat.title : probeBin,
        installCommand: runCmd,
        verifyCommand:
          cat.verifyCommand ?? (bundler ? runCmd : `${probeBin} --version`),
        startHint: info.startHint,
        homepageUrl: cat.installLink,
        homepageLabel: bundler
          ? `${cat.title} docs`
          : info.homepageLabel,
        commonIssues: [codingProviderInstallHint(cat)],
      };
    }
    return {
      agentId: id,
      installed: isInstalled,
      command: "",
      installCommand: "",
      verifyCommand: "",
      startHint: info.startHint,
      ...(info.homepageUrl ? { homepageUrl: info.homepageUrl } : {}),
      homepageLabel: info.homepageLabel,
      commonIssues: [
        `No install recipe bundled for "${id}". Check the upstream docs for install instructions.`,
      ],
    };
  }

  return {
    agentId: id,
    installed: isInstalled,
    command: row.command,
    installCommand: row.installCommand,
    verifyCommand: row.verifyCommand,
    startHint: info.startHint,
    ...(row.homepageUrl ? { homepageUrl: row.homepageUrl } : {}),
    homepageLabel: row.homepageLabel,
    commonIssues: row.commonIssues,
  };
}

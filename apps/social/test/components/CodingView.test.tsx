/**
 * @vitest-environment jsdom
 */
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import type { NodeConfig } from "@envoymesh/api";
import { CodingView } from "../../src/components/views/CodingView.js";
import { saveCodingProjects, getCodingProject } from "../../src/lib/coding-projects.js";
import { clearCodingReviewReadonly } from "../../src/lib/open-coding-nav.js";
import { renderWithI18n } from "../helpers/render-with-i18n.js";
import { partialNodeService } from "../helpers/node-service-mock.js";

const listEnvoyHarnessChats = vi.fn();
const createEnvoyHarnessChat = vi.fn();
const updateEnvoyHarnessChat = vi.fn();
const sendChat = vi.fn();
const removeEnvoyHarnessChat = vi.fn();
const setEnvoyHarnessProjectPath = vi.fn();
const ensurePiTerminalSession = vi.fn();
const refreshTerminalSessions = vi.fn();
const enqueueEhMeshWorkItem = vi.fn();
const runEhMeshWorkItemNow = vi.fn();
const listEhMeshWorkItems = vi.fn().mockResolvedValue([]);

let mockNodeConfig: Partial<NodeConfig> = {
  callerIsOwnerProfile: true,
  contactAiPreferences: [],
};

let mockBonds: Array<{
  peerOwnerId: string;
  displayName?: string;
  level: string;
  createdAt: string;
}> = [];

let mockTerminalSessions: Array<{
  sessionId: string;
  title: string;
  cwd: string;
  shell: string;
  state: "running" | "exited";
  createdAt: string;
  lastActivityAt: string;
  role?: string;
}> = [];

vi.mock("../../src/hooks/useNodeService.js", () => ({
  useNodeService: () => partialNodeService({
    listEnvoyHarnessChats,
    createEnvoyHarnessChat,
    updateEnvoyHarnessChat,
    sendChat,
    listCodingHeartbeats: vi.fn().mockResolvedValue([]),
    listCodingSchedules: vi.fn().mockResolvedValue([]),
    enqueueEhMeshWorkItem,
    runEhMeshWorkItemNow,
    listEhMeshWorkItems,
    createCodingHeartbeat: vi.fn(),
    updateCodingHeartbeat: vi.fn(),
    deleteCodingHeartbeat: vi.fn(),
    runCodingHeartbeatNow: vi.fn(),
    removeEnvoyHarnessChat,
    setEnvoyHarnessProjectPath,
    ensurePiTerminalSession,
    closeTerminalSession: vi.fn().mockResolvedValue(undefined),
    probeExtAgent: vi.fn().mockResolvedValue({
      agentId: "codex",
      agentName: "Codex",
      builtIn: false,
      reachable: true,
      hint: "",
      checkedAt: new Date().toISOString(),
      installState: "installed",
    }),
    askExtAgent: vi.fn().mockResolvedValue("ok"),
    setExtAgentProjectPath: vi.fn().mockResolvedValue({}),
    listHomeFsEntries: vi.fn().mockResolvedValue({ path: "/", entries: [] }),
    openEnvoyHarnessFile: vi.fn().mockResolvedValue(undefined),
    isConnected: true,
    on: vi.fn(() => () => {}),
    openEnvoyHarnessChat: vi.fn().mockResolvedValue({ turns: [], messages: [] }),
    getEnvoyHarnessStatus: vi.fn().mockResolvedValue({ state: "ready" }),
    getPiStatus: vi.fn().mockResolvedValue({ state: "ready" }),
  }),
  useTerminalSessions: () => ({
    sessions: mockTerminalSessions,
    refresh: refreshTerminalSessions,
  }),
}));

vi.mock("../../src/context/NodeStateContext.js", () => ({
  useNodeState: () => ({
    bonds: mockBonds,
    bridgeStatus: null,
    nodeConfig: mockNodeConfig,
    humanProfile: { displayName: "Me", ownerId: "envoy:owner:me", hobbies: [], knowledge: [] },
    refreshNodeConfig: vi.fn(),
  }),
}));

vi.mock("../../src/components/views/EnvoyHarnessPanel.js", () => ({
  EnvoyHarnessPanel: ({
    chatId,
    readOnlyReview,
    onTouchedFilesChange,
  }: {
    chatId?: string | null;
    readOnlyReview?: boolean;
    onTouchedFilesChange?: (files: readonly string[]) => void;
  }) => {
    React.useEffect(() => {
      onTouchedFilesChange?.([]);
    }, [onTouchedFilesChange]);
    return (
      <div data-testid="eh-panel-stub">
        panel:{chatId ?? "null"}
        {readOnlyReview ? <span data-testid="eh-review-only-flag">review</span> : null}
      </div>
    );
  },
}));

vi.mock("../../src/components/views/PiCodingPanel.js", () => ({
  PiCodingPanel: ({
    sessionId,
    onBusyChange,
  }: {
    sessionId: string;
    onBusyChange?: (busy: boolean) => void;
  }) => {
    React.useEffect(() => {
      onBusyChange?.(false);
    }, [onBusyChange]);
    return <div data-testid="pi-coding-panel">pi:{sessionId}</div>;
  },
}));

vi.mock("../../src/components/views/ExtAgentCodingPanel.js", () => ({
  CodingHarnessPanel: ({
    harness,
    sessionId,
    onStatusChange,
  }: {
    harness: string;
    sessionId: string;
    onStatusChange?: (status: string | null) => void;
  }) => {
    React.useEffect(() => {
      onStatusChange?.("ready");
    }, [onStatusChange]);
    return (
      <div data-testid="ext-agent-coding-panel">
        ext:{harness}:{sessionId}
      </div>
    );
  },
  ExtAgentCodingPanel: ({
    harness,
    sessionId,
    onStatusChange,
  }: {
    harness: string;
    sessionId: string;
    onStatusChange?: (status: string | null) => void;
  }) => {
    React.useEffect(() => {
      onStatusChange?.("ready");
    }, [onStatusChange]);
    return (
      <div data-testid="ext-agent-coding-panel">
        ext:{harness}:{sessionId}
      </div>
    );
  },
}));

vi.mock("../../src/components/HomeFolderPicker.js", () => ({
  HomeFolderPicker: ({
    value,
    onChange,
  }: {
    value?: string;
    onChange: (path: string | undefined) => void;
  }) => (
    <input
      data-testid="home-folder-picker"
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value || undefined)}
    />
  ),
}));

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  clearCodingReviewReadonly();
  listEnvoyHarnessChats.mockResolvedValue([]);
  createEnvoyHarnessChat.mockResolvedValue({
    id: "chat-new",
    cwd: "/projects/app",
    title: "app",
    lastUsedAt: new Date().toISOString(),
  });
  updateEnvoyHarnessChat.mockResolvedValue({
    id: "chat-1",
    cwd: "/projects/app",
    title: "app",
    lastUsedAt: new Date().toISOString(),
    model: "gpt-4.1",
  });
  sendChat.mockResolvedValue(undefined);
  removeEnvoyHarnessChat.mockResolvedValue({ removed: true });
  ensurePiTerminalSession.mockResolvedValue({
    ok: true,
    session: {
      sessionId: "pi-sess-1",
      title: "Pi · app",
      cwd: "/projects/app",
      shell: "node",
      state: "running",
      createdAt: new Date().toISOString(),
      lastActivityAt: new Date().toISOString(),
      role: "pi",
    },
  });
  refreshTerminalSessions.mockResolvedValue(undefined);
  mockTerminalSessions = [];
  mockBonds = [
    {
      peerOwnerId: "envoy:owner:friend",
      displayName: "Friend",
      level: "direct",
      createdAt: new Date().toISOString(),
    },
  ];
  mockNodeConfig = {
    callerIsOwnerProfile: true,
    contactAiPreferences: [],
    envoyHarnessCwd: "/projects/default",
  };
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("CodingView — Project → Task → Chat", () => {
  it("shows home empty without a sidebar Coding defaults button", async () => {
    renderWithI18n(<CodingView active />);
    expect(await screen.findByTestId("coding-home")).toBeDefined();
    expect(screen.getByTestId("coding-home-add-project")).toBeDefined();
    expect(screen.getByTestId("coding-add-project")).toBeDefined();
    expect(screen.queryByTestId("coding-new-session-cta")).toBeNull();
    expect(screen.queryByTestId("coding-add-project-cta")).toBeNull();
    expect(screen.queryByText("Projects")).toBeNull();
    expect(screen.queryByTestId("coding-settings")).toBeNull();
    expect(screen.getByTestId("coding-sidebar-empty")).toBeDefined();
  });

  it("home settings tile opens Coding defaults", async () => {
    renderWithI18n(<CodingView active />);
    fireEvent.click(await screen.findByTestId("coding-home-settings"));
    expect(await screen.findByTestId("coding-defaults-settings")).toBeDefined();
  });

  it("Add project from home registers folder then opens New task", async () => {
    renderWithI18n(<CodingView active />);
    fireEvent.click(await screen.findByTestId("coding-home-add-project"));
    expect(await screen.findByTestId("coding-add-project-confirm")).toBeDefined();
    fireEvent.change(screen.getByTestId("home-folder-picker"), {
      target: { value: "/projects/app" },
    });
    fireEvent.click(screen.getByTestId("coding-add-project-confirm"));
    expect(createEnvoyHarnessChat).not.toHaveBeenCalled();
    expect(await screen.findByTestId("coding-new-session-sheet")).toBeDefined();
    expect(screen.getByTestId("coding-new-task-project")).toBeDefined();
    expect(
      (screen.getByTestId("coding-new-task-project") as HTMLSelectElement)
        .value,
    ).toBe("/projects/app");
  });

  it("New task is per-project (+) and picks project + harness", async () => {
    saveCodingProjects([
      {
        path: "/projects/app",
        label: "app",
        addedAt: new Date().toISOString(),
      },
    ]);
    renderWithI18n(<CodingView active />);
    expect(await screen.findByTestId("coding-project-group-app")).toBeDefined();
    fireEvent.click(screen.getByTestId("coding-project-new-task-app"));
    expect(await screen.findByTestId("coding-new-session-sheet")).toBeDefined();
    expect(screen.queryByTestId("home-folder-picker")).toBeNull();
    expect(screen.getByTestId("coding-new-task-project")).toBeDefined();
    expect(await screen.findByTestId("coding-harness-envoy-harness")).toBeDefined();

    fireEvent.click(screen.getByTestId("coding-new-session-confirm"));

    await waitFor(() => {
      expect(createEnvoyHarnessChat).toHaveBeenCalledWith({
        cwd: "/projects/app",
        forceNew: true,
      });
    });
    expect(await screen.findByTestId("coding-task-shell")).toBeDefined();
    expect(screen.getByTestId("coding-task-tab-chat")).toBeDefined();
    expect(await screen.findByTestId("eh-panel-stub")).toBeDefined();
  });

  it("toggles Changes overlay over the task", async () => {
    listEnvoyHarnessChats.mockResolvedValue([
      {
        id: "chat-1",
        cwd: "/projects/app",
        title: "app-a",
        lastUsedAt: new Date().toISOString(),
        messageCount: 1,
      },
    ]);
    renderWithI18n(<CodingView active />);
    fireEvent.click(await screen.findByTestId("coding-task-chat-1"));
    expect(await screen.findByTestId("coding-task-shell")).toBeDefined();
    expect(screen.queryByTestId("coding-context-rail")).toBeNull();
    fireEvent.click(screen.getByTestId("coding-changes-toggle"));
    expect(await screen.findByTestId("coding-context-rail")).toBeDefined();
    fireEvent.click(screen.getByTestId("coding-task-tab-shell"));
    expect(await screen.findByTestId("coding-shell-empty")).toBeDefined();
    fireEvent.click(screen.getByTestId("coding-changes-close"));
    expect(screen.queryByTestId("coding-context-rail")).toBeNull();
  });

  it("creates a Pi task with Chat timeline panel (no Shell TUI)", async () => {
    saveCodingProjects([
      {
        path: "/projects/app",
        label: "app",
        addedAt: new Date().toISOString(),
      },
    ]);
    renderWithI18n(<CodingView active />);
    fireEvent.click(await screen.findByTestId("coding-project-new-task-app"));
    await screen.findByTestId("coding-new-session-sheet");
    expect(await screen.findByTestId("coding-harness-pi")).toBeDefined();
    fireEvent.click(screen.getByTestId("coding-harness-pi"));
    fireEvent.click(screen.getByTestId("coding-new-session-confirm"));

    await waitFor(() => {
      expect(ensurePiTerminalSession).toHaveBeenCalledWith({
        projectPath: "/projects/app",
        forceRestart: true,
      });
    });
    expect(await screen.findByTestId("coding-task-shell")).toBeDefined();
    expect(await screen.findByTestId("pi-coding-panel")).toBeDefined();
    expect(screen.queryByTestId("coding-task-tab-shell")).toBeNull();
    expect(screen.queryByTestId("coding-pi-shell")).toBeNull();
    expect(screen.queryByTestId("coding-pi-tui")).toBeNull();
  });

  it("lists Pi tasks from terminal list", async () => {
    mockTerminalSessions = [
      {
        sessionId: "pi-1",
        title: "Pi · lib",
        cwd: "/other/lib",
        shell: "node",
        state: "running",
        createdAt: new Date().toISOString(),
        lastActivityAt: new Date().toISOString(),
        role: "pi",
      },
    ];
    renderWithI18n(<CodingView active />);
    expect(await screen.findByTestId("coding-task-pi-pi-1")).toBeDefined();
    fireEvent.click(screen.getByTestId("coding-task-pi-pi-1"));
    expect(await screen.findByTestId("coding-task-shell")).toBeDefined();
    expect(screen.getByTestId("pi-coding-panel")).toBeDefined();
    expect(screen.getByText("pi:pi-1")).toBeDefined();
  });

  it("groups EH tasks by project cwd and shows empty registered projects", async () => {
    saveCodingProjects([
      {
        path: "/projects/empty-only",
        label: "empty-only",
        addedAt: new Date().toISOString(),
      },
    ]);
    listEnvoyHarnessChats.mockResolvedValue([
      {
        id: "chat-1",
        cwd: "/projects/app",
        title: "app-a",
        lastUsedAt: new Date().toISOString(),
        messageCount: 1,
      },
      {
        id: "chat-2",
        cwd: "/projects/app",
        title: "app-b",
        lastUsedAt: new Date().toISOString(),
        messageCount: 0,
      },
      {
        id: "chat-3",
        cwd: "/other/lib",
        title: "lib",
        lastUsedAt: new Date().toISOString(),
      },
    ]);
    renderWithI18n(<CodingView active />);
    expect(await screen.findByTestId("coding-project-group-app")).toBeDefined();
    expect(screen.getByTestId("coding-project-mark-app").textContent).toBe("A");
    expect(screen.getByTestId("coding-project-group-lib")).toBeDefined();
    expect(screen.getByTestId("coding-project-mark-lib").textContent).toBe("L");
    expect(screen.getByTestId("coding-project-group-empty-only")).toBeDefined();
    expect(
      screen.getByTestId("coding-project-new-task-empty-only"),
    ).toBeDefined();
    expect(screen.getByTestId("coding-task-chat-1")).toBeDefined();
    expect(screen.getByTestId("coding-task-chat-3")).toBeDefined();
    expect(
      screen.getAllByText("Add task").length,
    ).toBeGreaterThanOrEqual(1);
  });

  it("removes a coding task from Coding UI after confirm", async () => {
    listEnvoyHarnessChats.mockResolvedValue([
      {
        id: "chat-1",
        cwd: "/projects/app",
        title: "app",
        lastUsedAt: new Date().toISOString(),
        messageCount: 2,
      },
    ]);
    renderWithI18n(<CodingView active />);
    await screen.findByTestId("coding-task-chat-1");
    fireEvent.click(screen.getByTestId("eh-chat-row-menu-btn-chat-1"));
    fireEvent.click(screen.getByTestId("eh-chat-row-menu-remove-chat-1"));
    // Menu defers opening confirm to the next macrotask (click-through guard).
    await waitFor(() => {
      expect(screen.getByRole("alertdialog")).toBeDefined();
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Remove" }),
    );
    await waitFor(() => {
      expect(removeEnvoyHarnessChat).toHaveBeenCalledWith("chat-1");
    });
  });

  it("removes a project from Coding UI without calling disk delete", async () => {
    saveCodingProjects([
      {
        path: "/projects/app",
        label: "app",
        addedAt: new Date().toISOString(),
      },
    ]);
    listEnvoyHarnessChats.mockResolvedValue([
      {
        id: "chat-1",
        cwd: "/projects/app",
        title: "fix-login",
        lastUsedAt: new Date().toISOString(),
      },
    ]);
    removeEnvoyHarnessChat.mockImplementation(async () => {
      listEnvoyHarnessChats.mockResolvedValue([]);
      return { removed: true };
    });
    renderWithI18n(<CodingView active />);
    await screen.findByTestId("coding-project-group-app");
    fireEvent.click(screen.getByTestId("coding-project-menu-app-btn"));
    fireEvent.click(screen.getByTestId("coding-project-menu-app-remove"));
    await waitFor(() => {
      expect(screen.getByRole("alertdialog")).toBeDefined();
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Remove" }),
    );
    await waitFor(() => {
      expect(removeEnvoyHarnessChat).toHaveBeenCalledWith("chat-1");
    });
    await waitFor(() => {
      expect(screen.queryByTestId("coding-project-group-app")).toBeNull();
    });
  });

  it("changes one task’s agent without changing the project default", async () => {
    saveCodingProjects([
      {
        path: "/projects/app",
        label: "app",
        addedAt: new Date().toISOString(),
        defaultHarness: "codex",
      },
    ]);
    listEnvoyHarnessChats.mockResolvedValue([
      {
        id: "chat-1",
        cwd: "/projects/app",
        title: "app",
        lastUsedAt: new Date().toISOString(),
        messageCount: 2,
        model: "gpt-4o",
      },
    ]);
    renderWithI18n(<CodingView active />);
    await screen.findByTestId("coding-task-chat-1");
    fireEvent.click(screen.getByTestId("eh-chat-row-menu-btn-chat-1"));
    fireEvent.click(screen.getByTestId("eh-chat-row-menu-agent-chat-1"));
    expect(await screen.findByTestId("coding-task-agent-settings")).toBeDefined();
    expect(await screen.findByTestId("coding-task-agent-harness")).toBeDefined();
    const modelEl = await screen.findByTestId("coding-new-task-model");
    const nextModel =
      modelEl instanceof HTMLSelectElement
        ? [...modelEl.options]
            .map((o) => o.value)
            .find((v) => v && v !== "gpt-4o") ?? "gpt-4.1"
        : "gpt-4.1";
    fireEvent.change(modelEl, { target: { value: nextModel } });
  await waitFor(() => {
      const save = screen.getByTestId("coding-task-agent-save");
      expect((save as HTMLButtonElement).disabled).toBe(false);
    });
    fireEvent.click(screen.getByTestId("coding-task-agent-save"));
    await waitFor(() => {
      expect(updateEnvoyHarnessChat).toHaveBeenCalledWith(
        expect.objectContaining({
          chatId: "chat-1",
          model: expect.any(String),
        }),
      );
    });
    const updateCall = updateEnvoyHarnessChat.mock.calls.find(
      (c) => c[0]?.chatId === "chat-1",
    );
    expect(updateCall?.[0]?.model).toBeTruthy();
    expect(getCodingProject("/projects/app")?.defaultHarness).toBe("codex");
  });

  it("opens mesh work queue from openCoding meshWorkQueue", async () => {
    const { openCoding } = await import("../../src/lib/open-coding-nav.js");
    listEnvoyHarnessChats.mockResolvedValue([]);
    renderWithI18n(<CodingView active />);
    openCoding({ meshWorkQueue: true });
    expect(await screen.findByTestId("coding-mesh-work-panel")).toBeDefined();
  });

  it("enqueues mesh work from openCoding meshWorkEnqueue", async () => {
    const { openCoding } = await import("../../src/lib/open-coding-nav.js");
    enqueueEhMeshWorkItem.mockResolvedValue({
      id: "mw-enq",
      prompt: "hi",
      cwd: "/tmp/p",
      source: "owner",
      status: "pending",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    listEnvoyHarnessChats.mockResolvedValue([]);
    renderWithI18n(<CodingView active />);
    openCoding({
      meshWorkEnqueue: { prompt: " hi ", cwd: " /tmp/p ", title: " Lint " },
    });
    await waitFor(() => {
      expect(enqueueEhMeshWorkItem).toHaveBeenCalledWith({
        prompt: "hi",
        cwd: "/tmp/p",
        source: "deep-link",
        title: "Lint",
      });
    });
    expect(await screen.findByTestId("coding-mesh-work-panel")).toBeDefined();
  });

  it("runs mesh work ticket from openCoding runMeshWorkId", async () => {
    const { openCoding } = await import("../../src/lib/open-coding-nav.js");
    listEnvoyHarnessChats.mockResolvedValue([
      {
        id: "chat-run",
        cwd: "/projects/app",
        title: "runner",
        lastUsedAt: new Date().toISOString(),
      },
    ]);
    runEhMeshWorkItemNow.mockResolvedValue({
      id: "mw1",
      chatId: "chat-run",
      cwd: "/projects/app",
      prompt: "fix",
      source: "bond",
      status: "running",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    renderWithI18n(<CodingView active />);
    openCoding({ runMeshWorkId: "mw1" });
    await waitFor(() => {
      expect(runEhMeshWorkItemNow).toHaveBeenCalledWith("mw1");
    });
    expect(await screen.findByTestId("eh-panel-stub")).toBeDefined();
    expect(screen.getByTestId("eh-panel-stub").textContent).toContain(
      "chat-run",
    );
  });

  it("opens EH task in review-only mode from openCoding", async () => {
    const { openCoding } = await import("../../src/lib/open-coding-nav.js");
    listEnvoyHarnessChats.mockResolvedValue([
      {
        id: "chat-1",
        cwd: "/projects/app",
        title: "app",
        lastUsedAt: new Date().toISOString(),
      },
    ]);
    renderWithI18n(<CodingView active />);
    openCoding({ chatId: "chat-1", reviewOnly: true });
    expect(await screen.findByTestId("eh-panel-stub")).toBeDefined();
    expect(screen.getByTestId("eh-review-only-flag")).toBeDefined();
    expect(screen.getByTestId("coding-task-status").textContent).toMatch(
      /Review only/i,
    );
  });

  it("shows EH status chip + header from uiBucket (not Idle-only)", async () => {
    listEnvoyHarnessChats.mockResolvedValue([
      {
        id: "chat-run",
        cwd: "/projects/app",
        title: "runner",
        lastUsedAt: new Date().toISOString(),
        uiBucket: "running",
        agentState: "thinking",
      },
    ]);
    renderWithI18n(<CodingView active />);
    expect(await screen.findByTestId("coding-status-chip-chat-run")).toBeDefined();
    expect(screen.getByTestId("coding-status-chip-chat-run").textContent).toMatch(
      /Running/i,
    );
    fireEvent.click(screen.getByTestId("coding-task-chat-run"));
    expect(await screen.findByTestId("coding-task-status")).toBeDefined();
    await waitFor(() => {
      expect(screen.getByTestId("coding-task-status").textContent).toMatch(
        /Running/i,
      );
    });
  });
});

/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderWithI18n } from "../helpers/render-with-i18n.js";
import { EnvoyAiHeaderTools, EnvoyAiNotice } from "../../src/components/envoy-ai/EnvoyAiHeaderTools.js";
import { cronFor, EnvoyAiSchedules } from "../../src/components/envoy-ai/EnvoyAiSchedules.js";
import { EnvoyAiProgressBubble, EnvoyAiTurnExtras } from "../../src/components/envoy-ai/EnvoyAiTurnExtras.js";
import { McpSettings, splitArgs } from "../../src/components/views/settings/McpSettings.js";
import { useEnvoyAiExtras } from "../../src/hooks/useEnvoyAiExtras.js";

const service = vi.hoisted(() => ({
  envoyAi: vi.fn(),
  listPendingApprovals: vi.fn(),
  approvePendingApproval: vi.fn(),
  rejectPendingApproval: vi.fn(),
  on: vi.fn(),
}));
vi.mock("../../src/hooks/useNodeService.js", () => ({ useNodeService: () => service }));

let handlers: Record<string, (params: any) => unknown>;
const listeners: Record<string, (data: unknown) => void> = {};

beforeEach(() => {
  handlers = { listConversations: () => [], listSchedules: () => [], listMcpServers: () => [], listUnread: () => [] };
  service.envoyAi.mockImplementation(async (action: string, params: unknown) => handlers[action]?.(params));
  service.listPendingApprovals.mockResolvedValue([]);
  service.on.mockImplementation((event: string, fn: (data: unknown) => void) => {
    listeners[event] = fn;
    return () => undefined;
  });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const approval = (id: string) => ({ id, actionType: "tool_call", title: `Action ${id}`, description: "", draftContent: "{}", priority: "normal", requestedAt: "" }) as never;

function Harness({ loading = false, ids = [] as string[] }) {
  const extras = useEnvoyAiExtras(ids.join(","), loading);
  return (
    <>
      <EnvoyAiHeaderTools extras={extras} disabled={loading} onSelect={extras.selectConversation} />
      <EnvoyAiNotice extras={extras} disabled={loading} />
      <span data-testid="thread">{extras.threadKey}</span>
      <EnvoyAiTurnExtras turn={{ approvalItems: ids.map(approval) }} extras={extras} />
      {loading ? <EnvoyAiProgressBubble extras={extras} /> : null}
    </>
  );
}

describe("EnvoyAI extras", () => {
  it("creates and switches to a conversation", async () => {
    const list: unknown[] = [];
    handlers.listConversations = () => [...list];
    handlers.createConversation = () => {
      const c = { id: "abc", title: "Trip", createdAt: "", updatedAt: "" };
      list.push(c);
      return c;
    };
    renderWithI18n(<Harness />);
    fireEvent.click(screen.getByTestId("envoy-ai-conversations"));
    fireEvent.click(screen.getByRole("button", { name: /New conversation/ }));
    await waitFor(() => expect(screen.getByTestId("thread").textContent).toBe("__envoy_ai__:owner#abc"));
    fireEvent.click(screen.getByTestId("envoy-ai-conversations"));
    fireEvent.click(screen.getByRole("button", { name: "Main conversation" }));
    expect(screen.getByTestId("thread").textContent).toBe("__envoy_ai__");
  });

  it("points to a reminder in another conversation", async () => {
    handlers.listConversations = () => [{ id: "abc", title: "Trip", createdAt: "", updatedAt: "" }];
    handlers.markSeen = () => {
      handlers.listUnread = () => [];
      return [];
    };
    renderWithI18n(<Harness />);
    await waitFor(() => expect(service.envoyAi).toHaveBeenCalledWith("listConversations", {}));
    handlers.listUnread = () => [{ conversationId: "abc", text: "⏰ Pack", at: "" }];
    listeners["chat:message"]!({
      messageId: "m",
      sender: { ownerId: "__envoy_ai__:owner#abc" },
      recipient: { ownerId: "envoy:owner:me" },
      content: { text: "⏰ Pack" },
      metadata: { deliveryChannel: "ai", assistantTurn: { scheduled: true } },
    });
    expect(await screen.findByText("New message in Trip")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(screen.getByTestId("thread").textContent).toBe("__envoy_ai__:owner#abc");
    expect(screen.queryByTestId("envoy-ai-notice")).toBeNull();
    await waitFor(() => expect(service.envoyAi).toHaveBeenCalledWith("markSeen", { conversationId: "abc" }));
    fireEvent.click(screen.getByTestId("envoy-ai-conversations"));
    fireEvent.click(screen.getByRole("button", { name: "Main conversation" }));
  });

  it("shows live progress and stops", async () => {
    handlers.stop = () => ({ stopped: true });
    renderWithI18n(<Harness loading />);
    await waitFor(() => expect(listeners["envoyai:progress"]).toBeDefined());
    listeners["envoyai:progress"]!({ profileId: "owner", conversationId: "", turnId: "t", stage: "searching" });
    expect(await screen.findByText("Looking things up…")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Stop" }));
    await waitFor(() => expect(service.envoyAi).toHaveBeenCalledWith("stop", { conversationId: "" }));
    expect(await screen.findByText("Stopping…")).toBeTruthy();
  });

  it("shows saved decisions and keeps a failed approval open", async () => {
    service.listPendingApprovals.mockResolvedValue([{ id: "open" }]);
    handlers.approvalStates = () => ({ open: "pending", old: "rejected" });
    handlers.decideApproval = () => ({ ok: false, status: "pending" });
    renderWithI18n(<Harness ids={["open", "old"]} />);
    expect(await screen.findByText("Rejected")).toBeTruthy();
    expect(screen.queryByText(/\{\}/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    await waitFor(() => expect(service.envoyAi).toHaveBeenCalledWith("decideApproval", { id: "open", approve: true }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    handlers.decideApproval = () => {
      handlers.approvalStates = () => ({ open: "approved", old: "rejected" });
      return { ok: true, status: "approved" };
    };
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(await screen.findByText("Approved")).toBeTruthy();
  });

  it("describes an approval in plain words", async () => {
    const item = { ...(approval("a") as object), contactDisplayName: "Bob", tool: { name: "chat.send", details: [{ key: "text", value: "x".repeat(300) }] } } as never;
    function Card() {
      const extras = useEnvoyAiExtras("a", false);
      return <EnvoyAiTurnExtras turn={{ approvalItems: [item] }} extras={extras} />;
    }
    service.listPendingApprovals.mockResolvedValue([{ id: "a" }]);
    renderWithI18n(<Card />);
    expect(screen.getByText("Send a message")).toBeTruthy();
    expect(screen.getByText("Bob")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Show more" }));
    expect(screen.getByText("x".repeat(300))).toBeTruthy();
  });

  it("hides Stop when no reply is running", () => {
    renderWithI18n(<Harness loading />);
    expect(screen.queryByRole("button", { name: "Stop" })).toBeNull();
  });

  it("closes only the rename field on Escape", async () => {
    handlers.listConversations = () => [{ id: "abc", title: "Trip", createdAt: "", updatedAt: "" }];
    renderWithI18n(<Harness />);
    fireEvent.click(screen.getByTestId("envoy-ai-conversations"));
    fireEvent.click(await screen.findByRole("button", { name: "Rename" }));
    fireEvent.keyDown(screen.getByRole("textbox", { name: "Rename" }), { key: "Escape" });
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("EnvoyAiSchedules", () => {
  it("adds a repeating reminder", async () => {
    handlers.addSchedule = () => ({});
    renderWithI18n(<EnvoyAiSchedules conversationId="c1" onClose={() => undefined} />);
    expect(await screen.findByText("Nothing is scheduled yet.")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("What should I remind you about?"), { target: { value: "Water" } });
    fireEvent.change(screen.getByLabelText("When"), { target: { value: "2030-01-02T08:15" } });
    fireEvent.change(screen.getByLabelText("Repeat"), { target: { value: "daily" } });
    fireEvent.click(screen.getByRole("button", { name: "Add schedule" }));
    await waitFor(() =>
      expect(service.envoyAi).toHaveBeenCalledWith("addSchedule", { kind: "reminder", text: "Water", conversationId: "c1", cron: "15 8 * * *", at: new Date("2030-01-02T08:15").toISOString(), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
    );
    expect(cronFor("once", new Date())).toBeUndefined();
  });

  it("edits a schedule and asks before deleting", async () => {
    const s = { id: "s1", kind: "task", text: "News", conversationId: "c1", nextAt: "2030-01-02T08:00:00.000Z", createdAt: "" };
    handlers.listSchedules = () => [s];
    handlers.updateSchedule = () => s;
    handlers.removeSchedule = () => ({ ok: true });
    renderWithI18n(<EnvoyAiSchedules conversationId="" conversations={[{ id: "c1", title: "Trip", createdAt: "", updatedAt: "" }]} onClose={() => undefined} />);
    fireEvent.click(await screen.findByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getByLabelText("What should EnvoyAI do?"), { target: { value: "Weather" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(service.envoyAi).toHaveBeenCalledWith("updateSchedule", expect.objectContaining({ id: "s1", text: "Weather", conversationId: "c1" })));
    await waitFor(() => expect((screen.getByRole("button", { name: "Delete" }) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(service.envoyAi).not.toHaveBeenCalledWith("removeSchedule", { id: "s1" });
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(service.envoyAi).toHaveBeenCalledWith("removeSchedule", { id: "s1" }));
  });
});

describe("McpSettings", () => {
  it("adds and tests a server", async () => {
    handlers.saveMcpServer = (p) => [p];
    handlers.testMcpServer = () => ({ ok: true, tools: ["a", "b"] });
    renderWithI18n(<McpSettings />);
    fireEvent.click(await screen.findByRole("button", { name: "Connect a tool" }));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "工具" } });
    fireEvent.change(screen.getByLabelText("Command"), { target: { value: "npx" } });
    fireEvent.change(screen.getByLabelText("Arguments"), { target: { value: '-y "my server"' } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(service.envoyAi).toHaveBeenCalledWith("saveMcpServer", { name: "工具", transport: "stdio", command: "npx", args: ["-y", "my server"] }),
    );
    fireEvent.click(await screen.findByRole("button", { name: "Test" }));
    expect(await screen.findByText("Connected. Tools available: 2")).toBeTruthy();
    expect(splitArgs("a 'b c'")).toEqual(["a", "b c"]);
  });

  it("explains a taken name and saves environment variables", async () => {
    handlers.listMcpServers = () => [{ name: "docs", transport: "stdio", command: "npx" }];
    handlers.saveMcpServer = (p) => [p];
    renderWithI18n(<McpSettings />);
    fireEvent.click(await screen.findByRole("button", { name: "Connect a tool" }));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "docs" } });
    expect(screen.getByText("A connection with this name already exists.")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "other" } });
    fireEvent.change(screen.getByLabelText("Command"), { target: { value: "npx" } });
    fireEvent.click(screen.getByRole("button", { name: "Add variable" }));
    fireEvent.change(screen.getByLabelText("Variable name"), { target: { value: "API_KEY" } });
    fireEvent.change(screen.getByLabelText("Value"), { target: { value: "k" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(service.envoyAi).toHaveBeenCalledWith("saveMcpServer", expect.objectContaining({ env: { API_KEY: "k" } })));
  });

  it("offers a retry when the list fails to load", async () => {
    handlers.listMcpServers = () => { throw new Error("offline"); };
    renderWithI18n(<McpSettings />);
    const retry = await screen.findByRole("button", { name: "Try again" });
    handlers.listMcpServers = () => [];
    fireEvent.click(retry);
    expect(await screen.findByRole("button", { name: "Connect a tool" })).toBeTruthy();
  });
});

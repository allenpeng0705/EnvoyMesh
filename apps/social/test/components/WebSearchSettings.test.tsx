/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import type { NodeConfig } from "@envoymesh/api";
import { partialNodeService } from "../helpers/node-service-mock.js";
import { renderWithI18n } from "../helpers/render-with-i18n.js";
import { WebSearchSettings } from "../../src/components/views/settings/WebSearchSettings.js";
import { WebSources } from "../../src/components/WebSources.js";

const saveWebSearchEnabled = vi.hoisted(() => vi.fn());
vi.mock("../../src/hooks/useNodeService.js", () => ({
  useNodeService: () => partialNodeService({ saveWebSearchEnabled }),
}));

function renderCard(over: Partial<NodeConfig> = {}) {
  const refresh = vi.fn(async () => {});
  const nodeConfig = { webSearchEnabled: true, webSearchResearch: true, webSearchProvider: "duckduckgo", skillApiKeys: {}, ...over } as NodeConfig;
  renderWithI18n(<WebSearchSettings nodeConfig={nodeConfig} refreshNodeConfig={refresh} />);
  return refresh;
}

beforeEach(() => {
  saveWebSearchEnabled.mockResolvedValue({ ok: true });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("WebSearchSettings", () => {
  it("saves the on/off and research toggles", async () => {
    const refresh = renderCard();
    fireEvent.click(screen.getByTestId("web-search-research"));
    await waitFor(() => expect(saveWebSearchEnabled).toHaveBeenCalledWith(true, { research: false }));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    await waitFor(() => expect((screen.getByTestId("web-search-enabled") as HTMLInputElement).disabled).toBe(false));
    fireEvent.click(screen.getByTestId("web-search-enabled"));
    await waitFor(() => expect(saveWebSearchEnabled).toHaveBeenCalledWith(false, { research: true }));
  });

  it("waits for an API key before switching to a paid service", async () => {
    renderCard();
    fireEvent.change(screen.getByLabelText("Search service"), { target: { value: "tavily" } });
    expect(saveWebSearchEnabled).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("API key"), { target: { value: " tvly-1 " } });
    fireEvent.click(screen.getByRole("button", { name: "Save key" }));
    await waitFor(() => expect(saveWebSearchEnabled).toHaveBeenCalledWith(true, { provider: "tavily", apiKey: "tvly-1" }));
  });

  it("switches straight to a service with a saved key and can remove it", async () => {
    renderCard({ skillApiKeys: { brave: "secret" } });
    fireEvent.change(screen.getByLabelText("Search service"), { target: { value: "brave" } });
    await waitFor(() => expect(saveWebSearchEnabled).toHaveBeenCalledWith(true, { provider: "brave" }));
    cleanup();
    renderCard({ webSearchProvider: "brave", skillApiKeys: { brave: "secret" } });
    expect((screen.getByLabelText("API key") as HTMLInputElement).value).toBe("");
    fireEvent.click(screen.getByRole("button", { name: "Remove key" }));
    await waitFor(() => expect(saveWebSearchEnabled).toHaveBeenCalledWith(true, { provider: "brave", apiKey: "" }));
  });

  it("keeps background and other people's searches off until allowed", async () => {
    renderCard();
    const background = screen.getByTestId("web-search-background") as HTMLInputElement;
    const peers = screen.getByTestId("web-search-peers") as HTMLInputElement;
    expect(background.checked).toBe(false);
    expect(peers.checked).toBe(false);
    fireEvent.click(background);
    await waitFor(() => expect(saveWebSearchEnabled).toHaveBeenCalledWith(true, { background: true }));
    await waitFor(() => expect(peers.disabled).toBe(false));
    fireEvent.click(peers);
    await waitFor(() => expect(saveWebSearchEnabled).toHaveBeenCalledWith(true, { peers: true }));
  });

  it("fully supports services saved under older key names", () => {
    renderCard({ webSearchProvider: "grok", skillApiKeys: { xai: "secret" } });
    expect(screen.getByTestId("web-search-research")).toBeDefined();
    expect(screen.getByRole("button", { name: "Remove key" })).toBeDefined();
    expect(screen.getByRole("option", { name: "Perplexity" })).toBeDefined();
  });

  it("asks for a server address for SearXNG", async () => {
    renderCard();
    fireEvent.change(screen.getByLabelText("Search service"), { target: { value: "searxng" } });
    const input = screen.getByLabelText("Server address");
    const save = screen.getByRole("button", { name: "Save address" }) as HTMLButtonElement;
    fireEvent.change(input, { target: { value: "search.example.com" } });
    expect(save.disabled).toBe(true);
    fireEvent.change(input, { target: { value: "https://search.example.com" } });
    fireEvent.click(save);
    await waitFor(() => expect(saveWebSearchEnabled).toHaveBeenCalledWith(true, { provider: "searxng", apiKey: "https://search.example.com" }));
  });

  it("shows an error when saving fails", async () => {
    saveWebSearchEnabled.mockResolvedValue({ ok: false });
    renderCard();
    fireEvent.click(screen.getByTestId("web-search-enabled"));
    expect(await screen.findByText("Couldn't save web search settings.")).toBeDefined();
  });
});

describe("WebSources", () => {
  it("only links to web pages", () => {
    renderWithI18n(<WebSources sources={[{ title: "Bad", url: "javascript:alert(1)" }, { title: "Good", url: "https://www.example.com/a" }]} />);
    expect(screen.queryByText("Bad")).toBeNull();
    expect(screen.getByText("example.com")).toBeDefined();
  });
});

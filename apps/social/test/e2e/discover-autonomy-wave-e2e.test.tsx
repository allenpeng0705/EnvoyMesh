/**
 * @vitest-environment jsdom
 *
 * E2E (UI integration) for Wave 1–2 Discover refinements:
 * - People | Friends' books tabs
 * - Empty-state wan-default + Discoverable CTAs
 * - Provisional LAN "Identifying…" cards
 * - Discovery troubleshooter operator checklist
 *
 * Mocks node RPCs — no live DHT/relay. Run with:
 *   RUN_E2E=1 npx vitest run apps/social/test/e2e/discover-autonomy-wave-e2e.test.tsx
 */
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { HumanProfile, NodeConfig, PeerSearchResult } from "@envoymesh/api";
import { SearchView } from "../../src/components/views/SearchView.js";
import { renderWithI18n } from "../helpers/render-with-i18n.js";
import { partialNodeService } from "../helpers/node-service-mock.js";
import { resetDiscoverReadinessMemo } from "../../src/lib/discover-readiness.js";

const searchPeers = vi.fn();
const updateNodeConfig = vi.fn().mockResolvedValue(undefined);
const updateHumanProfile = vi.fn().mockResolvedValue(undefined);
const refreshNodeConfig = vi.fn().mockResolvedValue(undefined);
const getDiscoveryStatus = vi.fn();
const getCircuitReservationStatus = vi.fn();
const getMorningReport = vi.fn().mockResolvedValue([]);
const runCapabilityDiscovery = vi.fn().mockResolvedValue(undefined);
const discoverPublishedLibrary = vi.fn().mockResolvedValue([]);
const showToast = vi.fn();

let humanProfile: HumanProfile | null = null;
let nodeConfig: Partial<NodeConfig> = {};
let discoveredPeers: PeerSearchResult[] = [];

vi.mock("../../src/hooks/useNodeService.js", () => ({
  useNodeService: () =>
    partialNodeService({
      searchPeers,
      updateNodeConfig,
      updateHumanProfile,
      getDiscoveryStatus,
      getCircuitReservationStatus,
      getMorningReport,
      runCapabilityDiscovery,
      discoverPublishedLibrary,
      getPeerProfile: vi.fn().mockResolvedValue(null),
      getSetupSponsorFriendStatus: vi.fn().mockResolvedValue({
        config: null,
        state: {},
        sponsorProofTokenRequired: false,
      }),
      requestMultiHopDiscovery: vi.fn(),
      getMultiHopDiscoverySession: vi.fn(),
      applyWanJoinInvite: vi.fn(),
      on: vi.fn(() => () => {}),
    }),
}));

vi.mock("../../src/hooks/useToast.js", () => ({
  useToast: () => ({ showToast }),
  useToastOptional: () => ({ showToast }),
  ToastProvider: ({ children }: { children: React.ReactNode }) => children,
}));

vi.mock("../../src/context/NodeStateContext.js", () => ({
  useNodeState: () => ({
    humanProfile,
    bonds: [],
    nodeStatus: "running",
    nodeConfig,
    refreshNodeConfig,
    refreshHumanProfile: vi.fn().mockResolvedValue(undefined),
    sendHello: vi.fn(),
    discoveredPeers,
    refreshDiscoveredPeers: vi.fn(async () => ({ peered: 0, resolved: 0, unreachable: 0 })),
    pendingHellOs: [],
    acceptHello: vi.fn(),
    declineHello: vi.fn(),
  }),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  resetDiscoverReadinessMemo();
});

beforeEach(() => {
  resetDiscoverReadinessMemo();
  humanProfile = {
    version: "0.1",
    ownerId: "envoy:owner:me",
    displayName: "Me",
    username: "me01",
    hobbies: ["music"],
    knowledge: [],
    profileVisibility: "private",
    updatedAt: "2026-05-28T12:00:00.000Z",
    signature: "sig",
  };
  nodeConfig = {
    discoveryProfile: "lan-fast",
    enableMdns: true,
    bootstrapPresets: [],
  };
  discoveredPeers = [];
  searchPeers.mockResolvedValue([]);
  getMorningReport.mockResolvedValue([]);
  getCircuitReservationStatus.mockResolvedValue({
    state: "reserved",
    live: true,
    everReserved: true,
    relayPeerIds: ["12D3KooWRelay"],
    checkedAt: new Date().toISOString(),
  });
  getDiscoveryStatus.mockResolvedValue({
    checkedAt: new Date().toISOString(),
    lan: {
      mdnsEnabled: true,
      discoveryProfile: "lan-fast",
      candidateCount: 0,
      nearbyCardCount: 0,
    },
    wan: {
      discoveryProfile: "lan-fast",
      dhtEnabled: false,
      routingTableSize: 0,
      hasPublicReachability: false,
      profileVisibility: "private",
      advertisedTopicCount: 0,
      reservation: {
        state: "reserved",
        live: true,
        everReserved: true,
        relayPeerIds: [],
        checkedAt: new Date().toISOString(),
      },
    },
  });
});

describe("E2E Discover autonomy wave (UI)", () => {
  it("exposes People and Friends' books tabs and embeds Friends' files", async () => {
    renderWithI18n(<SearchView embedded />);

    const mainTabs = screen.getByRole("tablist", { name: /Discover/i });
    expect(within(mainTabs).getByRole("tab", { name: /^People$/i })).toBeDefined();
    const booksTab = within(mainTabs).getByTestId("discover-tab-friends-books");
    fireEvent.click(booksTab);

    expect(await screen.findByRole("heading", { name: /friends' files/i })).toBeDefined();
    expect(screen.getByTestId("friends-files-show")).toBeDefined();
  });

  it("shows Identifying… for provisional LAN pending peers", async () => {
    discoveredPeers = [
      {
        nodeId: "12D3KooWPendingLanPeer11111111111111",
        ownerId: "",
        displayName: "",
        interests: [],
        profileVisibility: "private",
        discoverySource: "mdns",
        profileStatus: "pending",
      },
    ];
    renderWithI18n(<SearchView embedded />);

    expect(await screen.findByText(/Identifying/i)).toBeDefined();
    expect(screen.getByText(/Heard on this Wi/i)).toBeDefined();
  });

  it("offers wan-default + Discoverable CTAs on empty wider search", async () => {
    renderWithI18n(<SearchView embedded />);

    const subTabs = screen.getByRole("tablist", { name: /Search type/i });
    fireEvent.click(within(subTabs).getByRole("button", { name: /^By topic$/i }));

    const input = screen.getByPlaceholderText(/Interest, capability, or published topic/i);
    fireEvent.change(input, { target: { value: "jazz" } });
    fireEvent.click(screen.getByRole("button", { name: /^Search$/i }));

    await waitFor(() => {
      expect(searchPeers).toHaveBeenCalled();
    });

    expect(await screen.findByTestId("discover-enable-wan-default")).toBeDefined();
    expect(screen.getByTestId("discover-make-discoverable")).toBeDefined();

    fireEvent.click(screen.getByTestId("discover-enable-wan-default"));
    await waitFor(() => {
      expect(updateNodeConfig).toHaveBeenCalledWith(
        expect.objectContaining({
          discoveryProfile: "wan-default",
          enableMdns: true,
        }),
      );
    });

    fireEvent.click(screen.getByTestId("discover-make-discoverable"));
    await waitFor(() => {
      expect(updateHumanProfile).toHaveBeenCalledWith(
        expect.objectContaining({ profileVisibility: "public" }),
      );
    });
  });

  it("toasts when Discoverable CTA is clicked before profile is ready", async () => {
    humanProfile = null;
    renderWithI18n(<SearchView embedded />);

    const subTabs = screen.getByRole("tablist", { name: /Search type/i });
    fireEvent.click(within(subTabs).getByRole("button", { name: /^By topic$/i }));
    fireEvent.change(screen.getByPlaceholderText(/Interest, capability, or published topic/i), {
      target: { value: "jazz" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Search$/i }));

    await waitFor(() => {
      expect(screen.getByTestId("discover-make-discoverable")).toBeDefined();
    });
    fireEvent.click(screen.getByTestId("discover-make-discoverable"));
    await waitFor(() => {
      expect(showToast).toHaveBeenCalledWith(
        expect.stringMatching(/still loading|try again/i),
        "error",
      );
    });
    expect(updateHumanProfile).not.toHaveBeenCalled();
  });

  it("renders Discovery troubleshooter checklist when nearby is empty", async () => {
    renderWithI18n(<SearchView embedded />);

    const summary = await screen.findByText(/Not seeing anyone/i);
    fireEvent.click(summary);

    await waitFor(() => {
      expect(screen.getByTestId("discover-operator-checklist")).toBeDefined();
    });
    expect(getDiscoveryStatus).toHaveBeenCalled();
    expect(screen.getByTestId("discover-operator-checklist").textContent).toMatch(
      /Discoverable|relay|Explore public mesh/i,
    );
  });

  it("does not show wan-default CTA when already on Explore public mesh", async () => {
    nodeConfig = {
      discoveryProfile: "wan-default",
      enableMdns: true,
      bootstrapPresets: ["public-libp2p"],
    };
    humanProfile = {
      ...humanProfile!,
      profileVisibility: "public",
      hobbies: ["music"],
    };
    renderWithI18n(<SearchView embedded />);

    const subTabs = screen.getByRole("tablist", { name: /Search type/i });
    fireEvent.click(within(subTabs).getByRole("button", { name: /^By topic$/i }));
    const input = screen.getByPlaceholderText(/Interest, capability, or published topic/i);
    fireEvent.change(input, { target: { value: "jazz" } });
    fireEvent.click(screen.getByRole("button", { name: /^Search$/i }));

    await waitFor(() => {
      expect(searchPeers).toHaveBeenCalled();
    });
    expect(screen.queryByTestId("discover-enable-wan-default")).toBeNull();
    expect(screen.queryByTestId("discover-make-discoverable")).toBeNull();
  });
});

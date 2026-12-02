/** @vitest-environment jsdom */
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { I18nTestProvider } from "../../src/context/I18nContext.js";
import { partialNodeService } from "../helpers/node-service-mock.js";

const mocks = vi.hoisted(() => {
  const getDiscoveryStatus = vi.fn();
  return {
    getDiscoveryStatus,
    nodeService: { getDiscoveryStatus },
  };
});

vi.mock("../../src/hooks/useNodeService.js", () => ({
  useNodeService: () => partialNodeService(mocks.nodeService),
}));

describe("DiscoveryTroubleshooter", () => {
  beforeEach(() => {
    mocks.getDiscoveryStatus.mockReset();
    mocks.getDiscoveryStatus.mockResolvedValue({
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
          live: false,
          state: "off",
          everReserved: false,
          relayPeerIds: [],
          checkedAt: new Date().toISOString(),
        },
      },
    });
  });

  it("renders operator checklist and WAN weakness when empty", async () => {
    const { DiscoveryTroubleshooter } = await import(
      "../../src/components/discover/DiscoveryTroubleshooter.js"
    );
    render(
      <I18nTestProvider locale="en">
        <DiscoveryTroubleshooter
          nodeStatus="running"
          nodeConfig={{ discoveryProfile: "lan-fast", enableMdns: true } as never}
          discoveredCount={0}
        />
      </I18nTestProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("discover-operator-checklist")).toBeTruthy();
    });
    expect(mocks.getDiscoveryStatus).toHaveBeenCalled();
    expect(screen.getByText(/Wider search is weak/i)).toBeTruthy();
  });

  it("hides when peers are already discovered", async () => {
    const { DiscoveryTroubleshooter } = await import(
      "../../src/components/discover/DiscoveryTroubleshooter.js"
    );
    const { container } = render(
      <I18nTestProvider locale="en">
        <DiscoveryTroubleshooter
          nodeStatus="running"
          nodeConfig={null}
          discoveredCount={2}
        />
      </I18nTestProvider>,
    );
    expect(container.querySelector(".discovery-troubleshooter")).toBeNull();
  });

  it("shows healthy WAN + advertising rows when status is green", async () => {
    mocks.getDiscoveryStatus.mockResolvedValue({
      checkedAt: new Date().toISOString(),
      lan: {
        mdnsEnabled: true,
        discoveryProfile: "wan-default",
        candidateCount: 2,
        nearbyCardCount: 0,
        lastSweepAt: new Date().toISOString(),
      },
      wan: {
        discoveryProfile: "wan-default",
        dhtEnabled: true,
        routingTableSize: 12,
        hasPublicReachability: true,
        profileVisibility: "public",
        advertisedTopicCount: 3,
        reservation: {
          live: true,
          state: "reserved",
          everReserved: true,
          relayPeerIds: ["12D3KooWRelay"],
          checkedAt: new Date().toISOString(),
        },
      },
    });
    const { DiscoveryTroubleshooter } = await import(
      "../../src/components/discover/DiscoveryTroubleshooter.js"
    );
    render(
      <I18nTestProvider locale="en">
        <DiscoveryTroubleshooter
          nodeStatus="running"
          nodeConfig={{ discoveryProfile: "wan-default", enableMdns: true } as never}
          discoveredCount={0}
        />
      </I18nTestProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Wider mesh \(DHT\) is on/i)).toBeTruthy();
      expect(screen.getByText(/interests are advertised/i)).toBeTruthy();
    });
  });
});

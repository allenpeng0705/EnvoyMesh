/**
 * Tests for node-service-connection-status.ts — getConnectionStatus.
 */
import { describe, expect, it, vi } from "vitest";

import {
  getConnectionStatusViaRuntime,
  getBridgeStatusViaRuntime,
  getOpenClawStatusViaRuntime,
  lookupSessionTokenViaRuntime,
  recordNodeErrorViaRuntime,
  type ConnectionStatusContext,
} from "../src/node-service-connection-status.js";
import type { BridgeStatus } from "@envoymesh/api";

interface MockMesh {
  peerId: string;
  multiaddrs: string[];
  getConnectionStats(): { circuitPeerIds: string[]; circuitRelayHopIds?: string[] };
}

function makeCtx(
  overrides: Partial<{
    lastError: string | undefined;
    lastErrorAt: string | undefined;
    mesh: MockMesh | undefined;
    nodeStatus: string;
    bootstrapPeers: string[];
    hasTerminalManager: boolean;
    relayBook?: Array<{ relayId: string; region?: string; addrs: string[] }>;
  }> = {},
): ConnectionStatusContext {
  const defaultBook = [
    { relayId: "12D3KooWBookedRelay", region: "eu", addrs: ["/ip4/1.2.3.4/tcp/4001"] },
  ];
  return {
    getLastNodeError: () => overrides.lastError,
    getLastNodeErrorAt: () => overrides.lastErrorAt,
    getReachableMesh: () => overrides.mesh as never,
    getNodeStatus: () => overrides.nodeStatus ?? "running",
    getRelayBootstrapPeers: () => overrides.bootstrapPeers ?? [],
    hasTerminalManager: () => overrides.hasTerminalManager ?? false,
    getRelayBook: () => overrides.relayBook ?? defaultBook,
  };
}

describe("getConnectionStatusViaRuntime", () => {
  it("returns an offline shape when the mesh is unreachable", () => {
    const out = getConnectionStatusViaRuntime(
      makeCtx({ mesh: undefined, nodeStatus: "running" }),
    );
    expect(out.online).toBe(false);
    expect(out.peerId).toBe("");
    expect(out.multiaddrs).toEqual([]);
    expect(out.connectedRelays).toEqual([]);
    expect(out.terminalsAvailable).toBe(false);
  });

  it("returns an offline shape when nodeStatus is not 'running'", () => {
    const out = getConnectionStatusViaRuntime(
      makeCtx({
        mesh: {
          peerId: "peer-1",
          multiaddrs: ["/ip4/1.2.3.4/tcp/4001"],
          getConnectionStats: () => ({ circuitPeerIds: ["relay-1"] }),
        },
        nodeStatus: "starting",
      }),
    );
    expect(out.online).toBe(false);
    expect(out.peerId).toBe(""); // mesh exists but node not running yet
  });

  it("returns the online shape with mesh metadata when running", () => {
    const out = getConnectionStatusViaRuntime(
      makeCtx({
        mesh: {
          peerId: "peer-1",
          multiaddrs: ["/ip4/1.2.3.4/tcp/4001"],
          // circuitPeerIds are relayed CONTACTS (not relays); only live
          // relay hop ids may feed the Connected Relays labels.
          getConnectionStats: () => ({
            circuitPeerIds: ["contact-1"],
            circuitRelayHopIds: ["relay-1"],
          }),
        },
        nodeStatus: "running",
        bootstrapPeers: ["/dns4/relay-a.example/tcp/443"],
        hasTerminalManager: true,
        relayBook: [],
      }),
    );
    expect(out.online).toBe(true);
    expect(out.peerId).toBe("peer-1");
    expect(out.multiaddrs).toEqual(["/ip4/1.2.3.4/tcp/4001"]);
    expect(out.connectedRelays).toEqual(["relay-1"]);
    expect(out.terminalsAvailable).toBe(true);
    expect(out.bootstrapPeers).toEqual(["/dns4/relay-a.example/tcp/443"]);
    expect(out.bondedPeers).toBe(0);
  });

  it("preserves lastError diagnostics when present", () => {
    const out = getConnectionStatusViaRuntime(
      makeCtx({
        mesh: undefined,
        lastError: "boot failed: missing config",
        lastErrorAt: "2026-06-30T00:00:00Z",
      }),
    );
    expect(out.online).toBe(false);
    expect(out.lastError).toBe("boot failed: missing config");
    expect(out.lastErrorAt).toBe("2026-06-30T00:00:00Z");
  });

  it("keeps Connected Relays populated from /p2p-circuit/ multiaddrs when no live circuit peer is open", () => {
    // Advertised circuits are /p2p/<relayId>/p2p-circuit/p2p/<selfId> — the
    // label must be the relay hop (Relay1), never the trailing self id.
    const out = getConnectionStatusViaRuntime(
      makeCtx({
        mesh: {
          peerId: "self",
          multiaddrs: [
            "/ip4/127.0.0.1/tcp/50825/p2p/self",
            "/ip4/185.255.131.86/tcp/4001/p2p/12D3KooWRelay1/p2p-circuit/p2p/12D3KooWRelay2",
          ],
          getConnectionStats: () => ({ circuitPeerIds: [] }),
        },
        relayBook: [],
      }),
    );
    expect(out.connectedRelays).toEqual(["12D3KooWRelay1"]);
  });

  it("labels reservation-style addrs ending in /p2p-circuit with their relay id", () => {
    const out = getConnectionStatusViaRuntime(
      makeCtx({
        mesh: {
          peerId: "self",
          multiaddrs: [
            "/ip4/185.255.131.86/tcp/4001/p2p/12D3KooWRelay1/p2p-circuit",
          ],
          getConnectionStats: () => ({ circuitPeerIds: [] }),
        },
        relayBook: [],
      }),
    );
    expect(out.connectedRelays).toEqual(["12D3KooWRelay1"]);
  });

  it("unions live circuit peers with relay-book entries (live leads, book fills churn gaps)", () => {
    const out = getConnectionStatusViaRuntime(
      makeCtx({
        mesh: {
          peerId: "self",
          multiaddrs: [
            "/ip4/185.255.131.86/tcp/4001/p2p/12D3KooWRelay2/p2p-circuit/p2p/12D3KooWBookedRelay",
          ],
          getConnectionStats: () => ({
            circuitPeerIds: ["12D3KooWContact2"],
            circuitRelayHopIds: ["12D3KooWRelay2"],
          }),
        },
      }),
    );
    expect(out.connectedRelays).toEqual(["12D3KooWRelay2", "12D3KooWBookedRelay"]);
  });

  it("never labels a relayed chat contact as a Connected Relay (regression)", () => {
    const out = getConnectionStatusViaRuntime(
      makeCtx({
        mesh: {
          peerId: "peer-1",
          multiaddrs: [],
          // A chat contact reached over a circuit: remotePeer = contact,
          // hop = the real relay. Only the hop id may surface as a relay.
          getConnectionStats: () => ({
            circuitPeerIds: ["12D3KooWContact"],
            circuitRelayHopIds: ["12D3KooWRelayLive"],
          }),
        },
        nodeStatus: "running",
        bootstrapPeers: [],
        relayBook: [],
      }),
    );
    expect(out.connectedRelays).toEqual(["12D3KooWRelayLive"]);
    expect(out.connectedRelays).not.toContain("12D3KooWContact");
  });

  it("falls back to relay-book entries when live stats and multiaddrs have no circuit info", () => {
    const out = getConnectionStatusViaRuntime(
      makeCtx({
        mesh: {
          peerId: "self",
          multiaddrs: ["/ip4/192.168.3.85/tcp/50825/p2p/self"],
          getConnectionStats: () => ({ circuitPeerIds: [] }),
        },
      }),
    );
    expect(out.connectedRelays).toEqual(["12D3KooWBookedRelay"]);
  });
});

describe("getBridgeStatusViaRuntime", () => {
  it("returns the default when no bridge status is set", () => {
    const ctx: ConnectionStatusContext = {
      ...makeCtx(),
      getBridgeStatus: () => undefined,
    };
    const out = getBridgeStatusViaRuntime(ctx);
    expect(out.enabled).toBe(false);
    expect(out.agentPeerId).toBe("");
    expect(out.listenPort).toBe(0);
  });

  it("returns the current bridge status when set", () => {
    const bridge: BridgeStatus = {
      enabled: true,
      agentPeerId: "agent-peer-1",
      agentUrl: "ws://example",
      listenPort: 4001,
      agentName: "my-agent",
      agentType: "openclaw",
    };
    const ctx: ConnectionStatusContext = {
      ...makeCtx(),
      getBridgeStatus: () => bridge,
    };
    expect(getBridgeStatusViaRuntime(ctx)).toEqual(bridge);
  });
});

describe("getOpenClawStatusViaRuntime", () => {
  it("returns the openclaw status with child pid when running", async () => {
    const out = await getOpenClawStatusViaRuntime({
      isOpenClawEnabled: async () => true,
      isOpenClawReady: () => true,
      getAssistantAgentUrl: () => "http://127.0.0.1:9999",
      getOpenClawGatewayChild: () => ({ killed: false, pid: 12345 }),
    });
    expect(out.enabled).toBe(true);
    expect(out.running).toBe(true);
    expect(out.url).toBe("http://127.0.0.1:9999");
    expect(out.childPid).toBe(12345);
  });

  it("returns childPid: undefined when child is killed", async () => {
    const out = await getOpenClawStatusViaRuntime({
      isOpenClawEnabled: async () => true,
      isOpenClawReady: () => false,
      getAssistantAgentUrl: () => "http://127.0.0.1:9999",
      getOpenClawGatewayChild: () => ({ killed: true }),
    });
    expect(out.childPid).toBeUndefined();
    expect(out.running).toBe(false);
  });
});

describe("lookupSessionTokenViaRuntime", () => {
  it("returns undefined when no session-token store is wired", async () => {
    const out = await lookupSessionTokenViaRuntime(
      { getSessionTokenStore: () => undefined },
      "tok",
    );
    expect(out).toBeUndefined();
  });

  it("returns undefined when the store has no matching token", async () => {
    const out = await lookupSessionTokenViaRuntime(
      {
        getSessionTokenStore: () => ({
          getTokenByValue: () => undefined,
        }),
      },
      "tok",
    );
    expect(out).toBeUndefined();
  });

  it("trims the input token before lookup", async () => {
    const seen: string[] = [];
    const out = await lookupSessionTokenViaRuntime(
      {
        getSessionTokenStore: () => ({
          getTokenByValue: (t: string) => {
            seen.push(t);
            return undefined;
          },
        }),
      },
      "  tok  ",
    );
    expect(seen).toEqual(["tok"]);
    expect(out).toBeUndefined();
  });
});

describe("recordNodeErrorViaRuntime", () => {
  it("stores the context-tagged error message", () => {
    let lastError: string | undefined;
    let lastErrorAt: string | undefined;
    recordNodeErrorViaRuntime(
      {
        getLastNodeError: () => lastError,
        setLastNodeError: (v: string) => {
          lastError = v;
        },
        getLastNodeErrorAt: () => lastErrorAt,
        setLastNodeErrorAt: (v: string) => {
          lastErrorAt = v;
        },
      },
      "boot",
      new Error("missing config"),
    );
    expect(lastError).toBe("boot: missing config");
    expect(lastErrorAt).toBeDefined();
  });

  it("serialises non-Error values as strings", () => {
    let lastError: string | undefined;
    recordNodeErrorViaRuntime(
      {
        getLastNodeError: () => undefined,
        setLastNodeError: (v: string) => {
          lastError = v;
        },
        getLastNodeErrorAt: () => undefined,
        setLastNodeErrorAt: () => {},
      },
      "ctx",
      "plain string",
    );
    expect(lastError).toBe("ctx: plain string");
  });
});

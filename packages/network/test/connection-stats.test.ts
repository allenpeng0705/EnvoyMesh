import { describe, expect, it } from "vitest";
import {
  scanLibp2pConnectionsFlat,
  scanLibp2pConnectionsMap,
} from "../src/connection-stats.js";

describe("scanLibp2pConnectionsFlat", () => {
  it("groups libp2p getConnections() output by remotePeer", () => {
    const stats = scanLibp2pConnectionsFlat([
      {
        status: "open",
        remotePeer: { toString: () => "12D3KooWRelay" },
        remoteAddr: { toString: () => "/ip4/1.2.3.4/tcp/4001/p2p-circuit/p2p/12D3KooWClient" },
      },
      {
        status: "open",
        remotePeer: { toString: () => "12D3KooWDht" },
        remoteAddr: { toString: () => "/ip4/8.8.8.8/tcp/4001/p2p/12D3KooWDht" },
      },
    ]);

    expect(stats).toEqual({
      totalPeerIds: 2,
      totalConnections: 2,
      circuitPeerIds: ["12D3KooWRelay"],
      circuitConnections: 1,
      // Legacy-layout circuit addr: hop id falls back to the trailing segment.
      circuitRelayHopIds: ["12D3KooWClient"],
      connectedPeerIds: ["12D3KooWRelay", "12D3KooWDht"],
    });
  });

  it("extracts relay hop ids from standard circuit addrs, deduped across connections", () => {
    const stats = scanLibp2pConnectionsFlat([
      {
        status: "open",
        remotePeer: { toString: () => "12D3KooWContactA" },
        remoteAddr: {
          toString: () => "/ip4/47.93.11.212/tcp/4001/p2p/12D3KooWRelayCN/p2p-circuit/p2p/12D3KooWContactA",
        },
      },
      {
        status: "open",
        remotePeer: { toString: () => "12D3KooWContactB" },
        remoteAddr: {
          toString: () => "/ip4/47.93.11.212/tcp/4001/p2p/12D3KooWRelayCN/p2p-circuit/p2p/12D3KooWContactB",
        },
      },
      {
        status: "open",
        remotePeer: { toString: () => "12D3KooWContactC" },
        remoteAddr: {
          toString: () => "/ip4/47.251.91.97/tcp/4001/p2p/12D3KooWRelayUS/p2p-circuit/p2p/12D3KooWContactC",
        },
      },
      {
        status: "open",
        remotePeer: { toString: () => "12D3KooWDirect" },
        remoteAddr: { toString: () => "/ip4/8.8.8.8/tcp/4001/p2p/12D3KooWDirect" },
      },
    ]);

    // circuitPeerIds are the relayed CONTACTS; hop ids are the RELAYS.
    expect(stats.circuitPeerIds).toEqual(["12D3KooWContactA", "12D3KooWContactB", "12D3KooWContactC"]);
    expect(stats.circuitRelayHopIds).toEqual(["12D3KooWRelayCN", "12D3KooWRelayUS"]);
  });
});

describe("scanLibp2pConnectionsMap", () => {
  it("matches legacy map scanning", () => {
    const map = new Map([
      [
        "12D3KooWPeer",
        [{ status: "open", remoteAddr: { toString: () => "/ip4/10.0.0.1/tcp/4001/p2p/12D3KooWPeer" } }],
      ],
    ]);
    expect(scanLibp2pConnectionsMap(map)).toEqual({
      totalPeerIds: 1,
      totalConnections: 1,
      circuitPeerIds: [],
      circuitConnections: 0,
      circuitRelayHopIds: [],
      connectedPeerIds: ["12D3KooWPeer"],
    });
  });
});

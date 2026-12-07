/**
 * Coverage for `EnvoyMesh.getPeerConnectionInfo` — the classifier behind
 * the Social UI's "direct" / "via relay" connection labels.
 *
 * Uses the established fake-node pattern from
 * relay-reservation-verify.test.ts: construct the mesh, then install a
 * fake libp2p node whose `getConnections()` returns canned connections.
 */
import { describe, expect, it } from "vitest";
import { EnvoyMesh } from "../src/index.js";

const CN_RELAY = "12D3KooWLNR4WYWHBswe8ux5zWsy6cuGywnYPJbdbaAbbpmJMjbo";
const US_RELAY = "12D3KooWAWiVSpsCjpjauz83ijLugxwScRJi89N4PA1VQ1Czsncb";

interface FakeConn {
  status?: string;
  remoteAddr: string;
}

function makeMesh(conns: FakeConn[] | undefined): EnvoyMesh {
  const mesh = new EnvoyMesh({ enableRelay: true, enableP2pDebug: false });
  if (conns !== undefined) {
    const fakeNode = {
      getConnections: (_pid?: unknown) =>
        conns.map((c) => ({ status: c.status, remoteAddr: { toString: () => c.remoteAddr } })),
    };
    (mesh as unknown as { node: unknown }).node = fakeNode;
  }
  return mesh;
}

describe("getPeerConnectionInfo", () => {
  it("reports disconnected when the mesh is not started", () => {
    const mesh = makeMesh(undefined);
    expect(mesh.getPeerConnectionInfo(US_RELAY)).toEqual({ connected: false, direct: false });
  });

  it("reports disconnected when there are no connections to the peer", () => {
    const mesh = makeMesh([]);
    expect(mesh.getPeerConnectionInfo(US_RELAY)).toEqual({ connected: false, direct: false });
  });

  it("ignores connections that are not open", () => {
    const mesh = makeMesh([
      { status: "closing", remoteAddr: `/ip4/203.0.113.5/tcp/4001/p2p/${US_RELAY}` },
      { status: "closed", remoteAddr: `/ip4/203.0.113.6/tcp/4001/p2p/${US_RELAY}` },
    ]);
    expect(mesh.getPeerConnectionInfo(US_RELAY)).toEqual({ connected: false, direct: false });
  });

  it("classifies a direct TCP connection as direct", () => {
    const mesh = makeMesh([{ status: "open", remoteAddr: `/ip4/203.0.113.5/tcp/4001/p2p/${US_RELAY}` }]);
    expect(mesh.getPeerConnectionInfo(US_RELAY)).toEqual({ connected: true, direct: true });
  });

  it("classifies a QUIC connection as direct", () => {
    const mesh = makeMesh([
      { status: "open", remoteAddr: `/ip4/203.0.113.5/udp/4001/quic-v1/p2p/${US_RELAY}` },
    ]);
    expect(mesh.getPeerConnectionInfo(US_RELAY)).toEqual({ connected: true, direct: true });
  });

  it("treats connections without a status field as open", () => {
    const mesh = makeMesh([{ remoteAddr: `/ip4/203.0.113.5/tcp/4001/p2p/${US_RELAY}` }]);
    expect(mesh.getPeerConnectionInfo(US_RELAY)).toEqual({ connected: true, direct: true });
  });

  it("extracts the relay peer id from a standard circuit-relay-v2 connection", () => {
    const mesh = makeMesh([
      {
        status: "open",
        remoteAddr: `/ip4/47.93.11.212/tcp/4001/p2p/${CN_RELAY}/p2p-circuit/p2p/${US_RELAY}`,
      },
    ]);
    expect(mesh.getPeerConnectionInfo(US_RELAY)).toEqual({
      connected: true,
      direct: false,
      relayPeerId: CN_RELAY,
    });
  });

  it("extracts the relay peer id from a legacy-layout circuit addr", () => {
    const mesh = makeMesh([
      {
        status: "open",
        remoteAddr: `/ip4/203.0.113.9/tcp/4001/p2p-circuit/p2p/${CN_RELAY}/p2p/${US_RELAY}`,
      },
    ]);
    expect(mesh.getPeerConnectionInfo(US_RELAY)).toEqual({
      connected: true,
      direct: false,
      relayPeerId: CN_RELAY,
    });
  });

  it("prefers a direct connection when both direct and circuit connections exist", () => {
    const mesh = makeMesh([
      {
        status: "open",
        remoteAddr: `/ip4/47.93.11.212/tcp/4001/p2p/${CN_RELAY}/p2p-circuit/p2p/${US_RELAY}`,
      },
      { status: "open", remoteAddr: `/ip4/203.0.113.5/tcp/4001/p2p/${US_RELAY}` },
    ]);
    expect(mesh.getPeerConnectionInfo(US_RELAY)).toEqual({ connected: true, direct: true });
  });

  it("reports disconnected (not a crash) for envoy-style peer ids that are not libp2p ids", () => {
    const mesh = makeMesh([{ status: "open", remoteAddr: `/ip4/203.0.113.5/tcp/4001/p2p/${US_RELAY}` }]);
    expect(mesh.getPeerConnectionInfo("envoy_0123456789abcdef")).toEqual({
      connected: false,
      direct: false,
    });
  });
});

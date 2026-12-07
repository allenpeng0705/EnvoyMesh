/**
 * Unit coverage for relay circuit dial-hint helpers, including
 * `relayPeerIdFromCircuitAddr` — the parser used to label relayed
 * connections with the relay's peer ID.
 *
 * Background: standard circuit-relay-v2 addresses put the relay hop
 * BEFORE `/p2p-circuit` (`/p2p/<relay>/p2p-circuit/p2p/<target>`). An
 * earlier regex expected the relay AFTER `/p2p-circuit`, which never
 * matches real libp2p remote addrs, so `relayPeerId` was always
 * undefined. These tests pin the real formats.
 */
import { describe, expect, it } from "vitest";
import {
  buildSyntheticRelayCircuitHints,
  dedupeDialHintStrings,
  isPrivateRelayHopCircuitDialHint,
  isPublicRelayHopCircuitDialHint,
  preferPublicHopCircuitCandidates,
  prioritizeCircuitDialHints,
  relayCircuitToPeer,
  relayPeerIdFromCircuitAddr,
} from "../src/relay-circuit-hints.js";

const CN_RELAY = "12D3KooWLNR4WYWHBswe8ux5zWsy6cuGywnYPJbdbaAbbpmJMjbo";
const US_RELAY = "12D3KooWAWiVSpsCjpjauz83ijLugxwScRJi89N4PA1VQ1Czsncb";
const CN_ADDR = `/ip4/47.93.11.212/tcp/4001/p2p/${CN_RELAY}`;
const US_ADDR = `/ip4/47.251.91.97/tcp/4001/p2p/${US_RELAY}`;

describe("relayPeerIdFromCircuitAddr", () => {
  it("extracts the relay id from a standard circuit-relay-v2 dial addr (relay before p2p-circuit)", () => {
    expect(relayPeerIdFromCircuitAddr(`${CN_ADDR}/p2p-circuit/p2p/${US_RELAY}`)).toBe(CN_RELAY);
  });

  it("extracts the relay id from a reservation-style addr ending in /p2p-circuit", () => {
    expect(relayPeerIdFromCircuitAddr(`${CN_ADDR}/p2p-circuit`)).toBe(CN_RELAY);
  });

  it("extracts the relay id from a QUIC circuit addr", () => {
    const quicCircuit = `/ip4/47.93.11.212/udp/4001/quic-v1/p2p/${CN_RELAY}/p2p-circuit/p2p/${US_RELAY}`;
    expect(relayPeerIdFromCircuitAddr(quicCircuit)).toBe(CN_RELAY);
  });

  it("falls back to the legacy layout with the relay after /p2p-circuit", () => {
    const legacy = `/ip4/203.0.113.9/tcp/4001/p2p-circuit/p2p/${CN_RELAY}/p2p/${US_RELAY}`;
    expect(relayPeerIdFromCircuitAddr(legacy)).toBe(CN_RELAY);
  });

  it("trims surrounding whitespace", () => {
    expect(relayPeerIdFromCircuitAddr(`  ${CN_ADDR}/p2p-circuit  `)).toBe(CN_RELAY);
  });

  it("returns undefined for direct (non-circuit) addrs", () => {
    expect(relayPeerIdFromCircuitAddr(CN_ADDR)).toBeUndefined();
  });

  it("returns undefined for non-multiaddr garbage", () => {
    expect(relayPeerIdFromCircuitAddr("not-a-multiaddr")).toBeUndefined();
  });
});

describe("relayCircuitToPeer", () => {
  it("appends /p2p-circuit/p2p/<target> to a relay base", () => {
    expect(relayCircuitToPeer(CN_ADDR, US_RELAY)).toBe(`${CN_ADDR}/p2p-circuit/p2p/${US_RELAY}`);
  });

  it("trims a trailing slash on the base", () => {
    expect(relayCircuitToPeer(`${CN_ADDR}/`, US_RELAY)).toBe(`${CN_ADDR}/p2p-circuit/p2p/${US_RELAY}`);
  });

  it("rejects a base without a /p2p/ component", () => {
    expect(relayCircuitToPeer("/ip4/47.93.11.212/tcp/4001", US_RELAY)).toBeUndefined();
  });

  it("rejects a base that is already a circuit addr", () => {
    expect(relayCircuitToPeer(`${CN_ADDR}/p2p-circuit/p2p/${US_RELAY}`, US_RELAY)).toBeUndefined();
  });

  it("rejects a circuit whose relay hop is the target itself", () => {
    expect(relayCircuitToPeer(CN_ADDR, CN_RELAY)).toBeUndefined();
  });
});

describe("dedupeDialHintStrings", () => {
  it("dedupes, trims, drops empties, and preserves first-seen order", () => {
    expect(dedupeDialHintStrings([CN_ADDR, ` ${US_ADDR} `, CN_ADDR, "", "   ", US_ADDR])).toEqual([
      CN_ADDR,
      US_ADDR,
    ]);
  });
});

describe("buildSyntheticRelayCircuitHints", () => {
  it("builds one circuit hint per valid base", () => {
    expect(buildSyntheticRelayCircuitHints(US_RELAY, [CN_ADDR, US_ADDR], 4)).toEqual([
      `${CN_ADDR}/p2p-circuit/p2p/${US_RELAY}`,
    ]);
  });

  it("caps the number of synthetic hints", () => {
    const lanRelay = `/ip4/192.168.1.10/tcp/4001/p2p/${CN_RELAY}`;
    const out = buildSyntheticRelayCircuitHints(US_RELAY, [CN_ADDR, lanRelay], 1);
    expect(out).toHaveLength(1);
  });

  it("invalid bases do not consume the cap", () => {
    const out = buildSyntheticRelayCircuitHints(US_RELAY, ["/ip4/1.2.3.4/tcp/4001", CN_ADDR], 1);
    expect(out).toEqual([`${CN_ADDR}/p2p-circuit/p2p/${US_RELAY}`]);
  });

  it("dedupes repeated bases", () => {
    const out = buildSyntheticRelayCircuitHints(US_RELAY, [CN_ADDR, CN_ADDR], 4);
    expect(out).toHaveLength(1);
  });
});

describe("isPrivateRelayHopCircuitDialHint / isPublicRelayHopCircuitDialHint", () => {
  const cases: Array<{ addr: string; private: boolean }> = [
    { addr: `/ip4/10.0.0.5/tcp/4001/p2p/${CN_RELAY}/p2p-circuit/p2p/${US_RELAY}`, private: true },
    { addr: `/ip4/172.16.0.5/tcp/4001/p2p/${CN_RELAY}/p2p-circuit/p2p/${US_RELAY}`, private: true },
    { addr: `/ip4/172.31.255.5/tcp/4001/p2p/${CN_RELAY}/p2p-circuit/p2p/${US_RELAY}`, private: true },
    { addr: `/ip4/172.15.0.5/tcp/4001/p2p/${CN_RELAY}/p2p-circuit/p2p/${US_RELAY}`, private: false },
    { addr: `/ip4/172.32.0.5/tcp/4001/p2p/${CN_RELAY}/p2p-circuit/p2p/${US_RELAY}`, private: false },
    { addr: `/ip4/192.168.1.5/tcp/4001/p2p/${CN_RELAY}/p2p-circuit/p2p/${US_RELAY}`, private: true },
    { addr: `/ip4/169.254.0.5/tcp/4001/p2p/${CN_RELAY}/p2p-circuit/p2p/${US_RELAY}`, private: true },
    { addr: `/ip4/127.0.0.1/tcp/4001/p2p/${CN_RELAY}/p2p-circuit/p2p/${US_RELAY}`, private: true },
    { addr: `${CN_ADDR}/p2p-circuit/p2p/${US_RELAY}`, private: false },
  ];

  for (const { addr, private: expected } of cases) {
    it(`classifies ${addr.slice(0, 32)}… as ${expected ? "private" : "public"} hop`, () => {
      expect(isPrivateRelayHopCircuitDialHint(addr)).toBe(expected);
      expect(isPublicRelayHopCircuitDialHint(addr)).toBe(!expected);
    });
  }

  it("non-circuit addrs are neither private nor public circuit hints", () => {
    expect(isPrivateRelayHopCircuitDialHint(`/ip4/10.0.0.5/tcp/4001/p2p/${CN_RELAY}`)).toBe(false);
    expect(isPublicRelayHopCircuitDialHint(CN_ADDR)).toBe(false);
  });
});

describe("preferPublicHopCircuitCandidates", () => {
  it("drops private-hop circuits when a public hop exists, keeping direct addrs", () => {
    const priv = `/ip4/192.168.1.10/tcp/4001/p2p/${CN_RELAY}/p2p-circuit/p2p/${US_RELAY}`;
    const pub = `${CN_ADDR}/p2p-circuit/p2p/${US_RELAY}`;
    expect(preferPublicHopCircuitCandidates([priv, US_ADDR, pub])).toEqual([pub, US_ADDR]);
  });

  it("keeps private-hop circuits when no public hop exists", () => {
    const priv = `/ip4/192.168.1.10/tcp/4001/p2p/${CN_RELAY}/p2p-circuit/p2p/${US_RELAY}`;
    expect(preferPublicHopCircuitCandidates([priv, US_ADDR])).toEqual([priv, US_ADDR]);
  });
});

describe("prioritizeCircuitDialHints", () => {
  it("orders public circuits first, then direct addrs, then private circuits", () => {
    const priv = `/ip4/10.0.0.5/tcp/4001/p2p/${CN_RELAY}/p2p-circuit/p2p/${US_RELAY}`;
    const pub = `${CN_ADDR}/p2p-circuit/p2p/${US_RELAY}`;
    expect(prioritizeCircuitDialHints([priv, US_ADDR, pub])).toEqual([pub, US_ADDR, priv]);
  });
});

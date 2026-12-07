/**
 * call-ice-servers — ICE resolution + Path 2 detection tests.
 */

import { describe, it, expect } from "vitest";
import {
  resolveCallIceServers,
  isPath2Call,
  DEFAULT_CALL_ICE_SERVERS,
} from "../../src/lib/call-ice-servers.js";

describe("resolveCallIceServers", () => {
  it("prefers invite ICE over node config and defaults", () => {
    const invite = [{ urls: "stun:invite.example.com:3478" }];
    const node = [{ urls: "stun:node.example.com:3478" }];
    expect(resolveCallIceServers(invite, node)).toEqual(invite);
  });

  it("falls back to node config, then public defaults", () => {
    const node = [{ urls: "stun:node.example.com:3478" }];
    expect(resolveCallIceServers(undefined, node)).toEqual(node);
    expect(resolveCallIceServers(undefined, undefined)).toEqual(DEFAULT_CALL_ICE_SERVERS);
  });
});

describe("isPath2Call", () => {
  it("is true when the invite carries ICE servers", () => {
    expect(isPath2Call([{ urls: "stun:stun.example.com:3478" }])).toBe(true);
  });

  it("is false for an empty invite ICE list (explicit Path 1)", () => {
    expect(isPath2Call([])).toBe(false);
  });

  it("is false when the invite omits ICE servers — defaults must not make it Path 2", () => {
    // Previously this fell back to DEFAULT_CALL_ICE_SERVERS and returned
    // true for every invite, mislabeling the path in diagnostics.
    expect(isPath2Call(undefined)).toBe(false);
  });
});

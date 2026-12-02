import { describe, expect, it } from "vitest";
import {
  LAN_DISCOVERY_SWEEP_FORCE_EVERY_N,
  LAN_DISCOVERY_SWEEP_INTERVAL_MS,
  shouldRunLanDiscoverySweep,
} from "../src/lan-discovery-sweep.js";

describe("lan-discovery-sweep", () => {
  it("runs for Office LAN auto-bond or lan-fast profile", () => {
    expect(shouldRunLanDiscoverySweep({ lanAutoBondEnabled: true })).toBe(true);
    expect(
      shouldRunLanDiscoverySweep({
        lanAutoBondEnabled: true,
        discoveryProfile: "lan-fast",
      }),
    ).toBe(true);
  });

  it("runs soft sweep for lan-fast when mDNS is on", () => {
    expect(shouldRunLanDiscoverySweep({ discoveryProfile: "lan-fast" })).toBe(true);
    expect(
      shouldRunLanDiscoverySweep({
        discoveryProfile: "lan-fast",
        enableMdns: true,
      }),
    ).toBe(true);
  });

  it("stays off for wan-default without LAN auto-bond, and lan-fast with mDNS off", () => {
    expect(shouldRunLanDiscoverySweep(undefined)).toBe(false);
    expect(shouldRunLanDiscoverySweep({})).toBe(false);
    expect(
      shouldRunLanDiscoverySweep({
        lanAutoBondEnabled: false,
        discoveryProfile: "wan-default",
      }),
    ).toBe(false);
    expect(
      shouldRunLanDiscoverySweep({
        discoveryProfile: "lan-fast",
        enableMdns: false,
      }),
    ).toBe(false);
  });

  it("keeps a ~20s soft / ~60s force cadence", () => {
    expect(LAN_DISCOVERY_SWEEP_INTERVAL_MS).toBe(20_000);
    expect(LAN_DISCOVERY_SWEEP_FORCE_EVERY_N * LAN_DISCOVERY_SWEEP_INTERVAL_MS).toBe(60_000);
  });
});

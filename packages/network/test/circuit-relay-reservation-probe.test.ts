/**
 * Coverage for `EnvoyMesh.getLiveCircuitRelayReservationExpireAt` — the
 * O(1) reservation-store probe used by relay checkin handlers instead of
 * walking `inspectCircuitRelayReservations()` (O(reservations) with
 * per-entry toString) on every checkin.
 */
import { describe, expect, it, vi } from "vitest";
import { EnvoyMesh } from "../src/index.js";

const PEER = "12D3KooWLNR4WYWHBswe8ux5zWsy6cuGywnYPJbdbaAbbpmJMjbo";

function makeMeshWithStore(
  reservationStore: unknown,
  opts: { enableRelayServer?: boolean; withNode?: boolean } = {},
): EnvoyMesh {
  const mesh = new EnvoyMesh({
    enableRelay: true,
    enableRelayServer: opts.enableRelayServer ?? true,
    enableP2pDebug: false,
  });
  if (opts.withNode !== false) {
    (mesh as unknown as { node: unknown }).node = {
      services: { relay: { reservationStore } },
    };
  }
  return mesh;
}

describe("getLiveCircuitRelayReservationExpireAt", () => {
  it("returns the expiry for a live reservation", () => {
    const expireAt = Date.now() + 60_000;
    const get = vi.fn(() => ({ expiry: new Date(expireAt) }));
    const mesh = makeMeshWithStore({ get });
    expect(mesh.getLiveCircuitRelayReservationExpireAt(PEER)).toBe(expireAt);
    expect(get).toHaveBeenCalledTimes(1);
  });

  it("returns undefined for an expired reservation", () => {
    const mesh = makeMeshWithStore({ get: () => ({ expiry: new Date(Date.now() - 1_000) }) });
    expect(mesh.getLiveCircuitRelayReservationExpireAt(PEER)).toBeUndefined();
  });

  it("returns undefined when the peer holds no reservation", () => {
    const mesh = makeMeshWithStore({ get: () => undefined });
    expect(mesh.getLiveCircuitRelayReservationExpireAt(PEER)).toBeUndefined();
  });

  it("accepts a numeric expiry (store duck-type variant)", () => {
    const expireAt = Date.now() + 30_000;
    const mesh = makeMeshWithStore({ get: () => ({ expiry: expireAt }) });
    expect(mesh.getLiveCircuitRelayReservationExpireAt(PEER)).toBe(expireAt);
  });

  it("falls back to reservationStore.reservations.get when store.get is absent", () => {
    const expireAt = Date.now() + 60_000;
    const mesh = makeMeshWithStore({
      reservations: { get: () => ({ expiry: new Date(expireAt) }) },
    });
    expect(mesh.getLiveCircuitRelayReservationExpireAt(PEER)).toBe(expireAt);
  });

  it("returns undefined when the reservation store is missing", () => {
    const mesh = makeMeshWithStore(undefined);
    expect(mesh.getLiveCircuitRelayReservationExpireAt(PEER)).toBeUndefined();
  });

  it("returns undefined when the mesh is not started", () => {
    const mesh = makeMeshWithStore({ get: () => ({ expiry: new Date() }) }, { withNode: false });
    expect(mesh.getLiveCircuitRelayReservationExpireAt(PEER)).toBeUndefined();
  });

  it("returns undefined when the relay server is disabled", () => {
    const mesh = makeMeshWithStore(
      { get: () => ({ expiry: new Date(Date.now() + 60_000) }) },
      { enableRelayServer: false },
    );
    expect(mesh.getLiveCircuitRelayReservationExpireAt(PEER)).toBeUndefined();
  });

  it("returns undefined (not a crash) for a non-libp2p peer id", () => {
    const mesh = makeMeshWithStore({ get: () => ({ expiry: new Date(Date.now() + 60_000) }) });
    expect(mesh.getLiveCircuitRelayReservationExpireAt("envoy_0123456789abcdef")).toBeUndefined();
  });
});

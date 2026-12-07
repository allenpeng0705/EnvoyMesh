import { describe, expect, it, vi } from "vitest";
import { EnvoyMesh } from "../src/index.js";

const TARGET = "12D3KooWPHxYJMNDeDKRqHShpDsTTEUgKQnC2LGEwnAYRKQK7vVT";

function makeMesh(enableDht: boolean): EnvoyMesh {
  return new EnvoyMesh({
    listen: ["/ip4/127.0.0.1/tcp/0"],
    enableMdns: false,
    enableDht,
    dhtClientMode: true,
  });
}

describe("EnvoyMesh.findPeer", () => {
  it("returns undefined when peer routing is unavailable (DHT disabled)", async () => {
    const mesh = makeMesh(false);
    await mesh.start();
    try {
      expect(await mesh.findPeer(TARGET)).toBeUndefined();
    } finally {
      await mesh.stop();
    }
  });

  it("delegates to peerRouting.findPeer with a parsed PeerId and maps addrs", async () => {
    const mesh = makeMesh(true);
    await mesh.start();
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const node = (mesh as any).node;
      const calls: Array<{ id: string; opts: unknown }> = [];
      node.peerRouting.findPeer = vi.fn(async (id: { toString(): string }, opts: unknown) => {
        calls.push({ id: id.toString(), opts });
        return {
          id,
          multiaddrs: [{ toString: () => `/ip4/1.2.3.4/tcp/4001/p2p/${TARGET}` }],
        };
      });

      const found = await mesh.findPeer(TARGET, { timeoutMs: 4321 });
      expect(found?.peerId).toBe(TARGET);
      expect(found?.multiaddrs).toEqual([`/ip4/1.2.3.4/tcp/4001/p2p/${TARGET}`]);
      expect(calls).toHaveLength(1);
      expect(calls[0]!.id).toBe(TARGET);
      expect(calls[0]!.opts).toEqual({ timeout: 4321 });
    } finally {
      await mesh.stop();
    }
  });

  it("rejects when routing exists but the peer is not found (caller falls back)", async () => {
    const mesh = makeMesh(true);
    await mesh.start();
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const node = (mesh as any).node;
      node.peerRouting.findPeer = vi.fn(async () => {
        throw new Error("not found");
      });
      await expect(mesh.findPeer(TARGET)).rejects.toThrow("not found");
    } finally {
      await mesh.stop();
    }
  });
});

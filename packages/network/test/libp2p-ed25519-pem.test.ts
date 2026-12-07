import { describe, expect, it } from "vitest";
import { sign, verify } from "node:crypto";
import { generateKeyPair } from "@libp2p/crypto/keys";
import { peerIdFromPrivateKey } from "@libp2p/peer-id";
import { privateKeyPemFromLibp2pKey, publicKeyPemFromPeerId } from "../src/libp2p-ed25519-pem.js";

describe("libp2p Ed25519 ↔ PEM conversion", () => {
  it("roundtrips: sign with extracted private PEM, verify with public PEM from peerId", async () => {
    // This is the self-contained verification loop: the advertiser signs with
    // its libp2p node key, the searcher derives the public key from the
    // provider's peerId alone (Ed25519 peerIds embed the key).
    const key = await generateKeyPair("Ed25519");
    const peerId = peerIdFromPrivateKey(key);

    const privatePem = privateKeyPemFromLibp2pKey({ type: key.type, raw: key.raw });
    const publicPem = publicKeyPemFromPeerId(peerId.toString());
    expect(privatePem).toBeTruthy();
    expect(publicPem).toBeTruthy();

    const data = Buffer.from("envoymesh capability record test vector");
    const signature = sign(null, data, privatePem!);
    expect(verify(null, data, publicPem!, signature)).toBe(true);
    expect(verify(null, Buffer.from("tampered"), publicPem!, signature)).toBe(false);
  });

  it("publicKeyPemFromPeerId returns undefined for invalid peerId strings", () => {
    expect(publicKeyPemFromPeerId("not-a-peer-id")).toBeUndefined();
    expect(publicKeyPemFromPeerId("")).toBeUndefined();
  });

  it("privateKeyPemFromLibp2pKey returns undefined for non-Ed25519 keys", async () => {
    const secp = await generateKeyPair("secp256k1");
    expect(privateKeyPemFromLibp2pKey({ type: secp.type, raw: secp.raw })).toBeUndefined();
  });
});

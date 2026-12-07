/**
 * Convert between libp2p Ed25519 key material and the PEM format used by
 * node:crypto (and therefore by the capability-topic signing helpers).
 *
 * Why: the DHT capability-topic signed record must be verifiable from the
 * provider's peerId alone (self-contained). Ed25519 libp2p peerIds embed the
 * public key in an identity multihash, so any searcher can extract the
 * publisher's public key without a directory lookup.
 */
import { createPrivateKey, createPublicKey } from "node:crypto";
import { peerIdFromString } from "@libp2p/peer-id";

/** DER prefix for a PKCS8 Ed25519 private key wrapping a 32-byte seed. */
const PKCS8_ED25519_PREFIX = Buffer.from("302e020100300506032b657004220420", "hex");
/** DER prefix for an SPKI Ed25519 public key wrapping 32 raw bytes. */
const SPKI_ED25519_PREFIX = Buffer.from("302a300506032b6570032100", "hex");

/**
 * SPKI PEM for the Ed25519 public key embedded in a libp2p peerId string.
 * Returns undefined when the peerId does not embed a key (e.g. hashed RSA
 * peerIds) or the string is not a valid peerId.
 */
export function publicKeyPemFromPeerId(peerId: string): string | undefined {
  try {
    const parsed = peerIdFromString(peerId.trim());
    const raw = (parsed as { publicKey?: { raw?: Uint8Array } }).publicKey?.raw;
    if (!raw || raw.length !== 32) {
      return undefined;
    }
    const key = createPublicKey({
      key: Buffer.concat([SPKI_ED25519_PREFIX, Buffer.from(raw)]),
      format: "der",
      type: "spki",
    });
    return key.export({ format: "pem", type: "spki" });
  } catch {
    return undefined;
  }
}

/**
 * PKCS8 PEM for a libp2p Ed25519 private key. libp2p stores `raw` as the
 * 64-byte libsodium seed‖pubkey pair; the PKCS8 wrapper takes the 32-byte
 * seed (first half). Returns undefined for non-Ed25519 keys.
 */
export function privateKeyPemFromLibp2pKey(key: { type: string; raw: Uint8Array }): string | undefined {
  try {
    if (key.type !== "Ed25519" || key.raw.length < 32) {
      return undefined;
    }
    const keyObject = createPrivateKey({
      key: Buffer.concat([PKCS8_ED25519_PREFIX, Buffer.from(key.raw.subarray(0, 32))]),
      format: "der",
      type: "pkcs8",
    });
    return keyObject.export({ format: "pem", type: "pkcs8" });
  } catch {
    return undefined;
  }
}

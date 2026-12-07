import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildVaultIndex } from "@envoymesh/vault";
import { createRagService } from "../src/rag-service.js";

let workspaceDir: string;
let vaultDir: string;
let profileDir: string;

beforeEach(async () => {
  workspaceDir = join(tmpdir(), `envoymesh-rag-service-${randomUUID()}`);
  vaultDir = join(workspaceDir, "shared");
  profileDir = join(workspaceDir, "profile");
  await mkdir(join(vaultDir, "knowledge"), { recursive: true });
  await mkdir(profileDir, { recursive: true });
});

afterEach(async () => {
  await rm(workspaceDir, { recursive: true, force: true });
});

describe("createRagService", () => {
  it("retrieves semantically related chat history via vector search", async () => {
    const rag = await createRagService({
      profileDir,
      knowledgeBase: { ragMode: "vector", embedding: { mode: "mock" } },
    });

    await rag.indexChatMessage("envoy:owner:alice", {
      messageId: "old-plan",
      sender: "Alice",
      text: "Remember the EnvoyMesh relay deployment plan?",
      timestamp: "2025-01-01T00:00:00.000Z",
    });

    const filler = Array.from({ length: 22 }, (_, i) => ({
      messageId: `msg-${i}`,
      sender: "Alice",
      text: `filler ${i}`,
      timestamp: new Date(Date.now() - i * 60_000).toISOString(),
    }));

    const hits = await rag.searchChatHistoryRag({
      threadOwnerId: "envoy:owner:alice",
      query: "EnvoyMesh relay deployment",
      messages: filler,
      recentLimit: 20,
      ragLimit: 3,
    });

    expect(hits.some((m) => m.messageId === "old-plan")).toBe(true);
  });

  it("retrieves vault knowledge via vector search", async () => {
    await writeFile(
      join(vaultDir, "knowledge", "product.md"),
      "EnvoyMesh is a decentralized P2P mesh for autonomous AI agents.",
    );
    const vaultIndex = await buildVaultIndex({ rootDir: vaultDir });
    const rag = await createRagService({
      profileDir,
      knowledgeBase: {
        enabled: true,
        ragMode: "vector",
        embedding: { mode: "mock" },
        publicVaultPaths: ["knowledge/"],
      },
    });
    await rag.reindexVault({ vaultIndex });

    const hits = await rag.searchVaultKnowledgeBase({
      vaultIndex,
      query: "decentralized autonomous agents",
      knowledgeAccess: "public",
      knowledgeScope: "public",
    });

    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0]?.document.relativePath.startsWith("knowledge/")).toBe(true);
  });

  it("skips unchanged vault files on subsequent reindex", async () => {
    await writeFile(
      join(vaultDir, "knowledge", "product.md"),
      "EnvoyMesh is a decentralized P2P mesh for autonomous AI agents.",
    );
    const vaultIndex = await buildVaultIndex({ rootDir: vaultDir });
    const rag = await createRagService({
      profileDir,
      knowledgeBase: {
        enabled: true,
        ragMode: "vector",
        embedding: { mode: "mock" },
        publicVaultPaths: ["knowledge/"],
      },
    });

    await rag.reindexVault({ vaultIndex });
    expect(rag.getIndexStatus().progress.indexed).toBeGreaterThan(0);

    await rag.reindexVault({ vaultIndex });
    expect(rag.getIndexStatus().progress.skipped).toBeGreaterThan(0);
    expect(rag.getIndexStatus().progress.indexed).toBe(0);
  });

  it("serializes concurrent reindex runs so the second sees the first's manifest", async () => {
    await writeFile(
      join(vaultDir, "knowledge", "product.md"),
      "EnvoyMesh is a decentralized P2P mesh for autonomous AI agents.",
    );
    await writeFile(
      join(vaultDir, "knowledge", "roadmap.md"),
      "Phase 63 ships Envoy Market for Social and EnvoyGo.",
    );
    const vaultIndex = await buildVaultIndex({ rootDir: vaultDir });
    const rag = await createRagService({
      profileDir,
      knowledgeBase: {
        enabled: true,
        ragMode: "vector",
        embedding: { mode: "mock" },
        publicVaultPaths: ["knowledge/"],
      },
    });

    await Promise.all([rag.reindexVault({ vaultIndex }), rag.reindexVault({ vaultIndex })]);

    // The second run must start only after the first persisted its manifest,
    // so it skips both documents instead of re-indexing them over a stale
    // (empty) manifest snapshot.
    const progress = rag.getIndexStatus().progress;
    expect(progress.indexed).toBe(0);
    expect(progress.skipped).toBe(2);
    const { loadRagVaultManifest } = await import("@envoymesh/rag");
    const manifest = await loadRagVaultManifest(profileDir);
    expect(Object.keys(manifest.documents)).toHaveLength(2);
  });

  it("purges chat voice-note paths from the vault RAG manifest", async () => {
    const { loadRagVaultManifest, saveRagVaultManifest, ragVaultManifestKey } = await import(
      "@envoymesh/rag"
    );
    await mkdir(join(vaultDir, "chat", "out", "att-1"), { recursive: true });
    await writeFile(join(vaultDir, "chat", "out", "att-1", "voice-note.wav"), "audio-bytes");
    await writeFile(
      join(vaultDir, "knowledge", "product.md"),
      "EnvoyMesh is a decentralized P2P mesh for autonomous AI agents.",
    );

    // Simulate a stale index entry from before chat/ was excluded from KB.
    await saveRagVaultManifest(profileDir, {
      version: "0.1",
      documents: {
        [ragVaultManifestKey("public", "chat/out/att-1/voice-note.wav")]: {
          relativePath: "chat/out/att-1/voice-note.wav",
          documentId: "voice-doc",
          contentHash: "v1",
          chunkCount: 1,
          tier: "public",
          modelKey: "mock",
          chunkSizeChars: 1000,
          chunkOverlapChars: 100,
          indexedAt: "2026-01-01T00:00:00.000Z",
        },
      },
    });

    const vaultIndex = await buildVaultIndex({ rootDir: vaultDir });
    const rag = await createRagService({
      profileDir,
      knowledgeBase: {
        enabled: true,
        ragMode: "vector",
        embedding: { mode: "mock" },
        publicVaultPaths: ["knowledge/", "chat/"],
      },
    });

    expect(
      (await loadRagVaultManifest(profileDir)).documents[
        ragVaultManifestKey("public", "chat/out/att-1/voice-note.wav")
      ],
    ).toBeUndefined();

    await rag.reindexVault({ vaultIndex });
    const after = await loadRagVaultManifest(profileDir);
    expect(after.documents[ragVaultManifestKey("public", "chat/out/att-1/voice-note.wav")]).toBeUndefined();
    expect(
      Object.values(after.documents).some((d) => d.relativePath.startsWith("knowledge/")),
    ).toBe(true);

    const hits = await rag.searchVaultKnowledgeBase({
      vaultIndex,
      query: "audio",
      knowledgeAccess: "public",
      knowledgeScope: "public",
    });
    expect(hits.every((h) => !h.document.relativePath.startsWith("chat/"))).toBe(true);
  });

  it("probeEmbedding confirms mock provider without rebuilding", async () => {
    const rag = await createRagService({
      profileDir,
      knowledgeBase: { ragMode: "vector", embedding: { mode: "mock" } },
    });
    const result = await rag.probeEmbedding();
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.dimensions).toBeGreaterThan(0);
    expect(result.mode).toBe("mock");
    expect(result.modelKey.length).toBeGreaterThan(0);
    expect(rag.getIndexStatus().lastEmbedError).toBeUndefined();
  });
});

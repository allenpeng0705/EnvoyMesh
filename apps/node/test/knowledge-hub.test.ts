import { mkdir, mkdtemp, readFile, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  listLinkedObsidianMarkdownFiles,
  resolveLinkedObsidianAbsolutePath,
  resolveLinkedObsidianRootByLabel,
} from "../src/linked-obsidian-files.js";
import {
  clearLinkedObsidianSearchMemoForTests,
  clearMcpRemoteCacheForTests,
  exportNotesToLinkedObsidianViaRuntime,
  exportNotesToMcpViaRuntime,
  formatLinkedObsidianKnowledgeSection,
  importLinkedObsidianNotesViaRuntime,
  KNOWLEDGE_SYNC_CAPS,
  listExternalMcpKnowledgeViaRuntime,
  readMcpRemoteFileContent,
  searchLinkedObsidianKnowledge,
  seedMcpRemoteCacheForTests,
} from "../src/knowledge-hub.js";
import { notesImportsObsidianPathForLinked } from "@envoymesh/vault";

vi.mock("@envoymesh/rag", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@envoymesh/rag")>();
  return {
    ...actual,
    searchExternalMcpKnowledge: vi.fn(),
    writeExternalMcpKnowledge: vi.fn(),
  };
});

import {
  searchExternalMcpKnowledge,
  writeExternalMcpKnowledge,
} from "@envoymesh/rag";

describe("linked-obsidian-files", () => {
  it("lists markdown under a vault root with browse paths", async () => {
    const root = await mkdtemp(join(tmpdir(), "envoy-linked-obs-"));
    await mkdir(join(root, "folder"), { recursive: true });
    await writeFile(join(root, "folder", "hello.md"), "# Hello\n世界", "utf8");
    await writeFile(join(root, "skip.txt"), "nope", "utf8");

    const items = await listLinkedObsidianMarkdownFiles([root]);
    expect(items).toHaveLength(1);
    expect(items[0]!.source).toBe("linked-obsidian");
    expect(items[0]!.relativePath).toMatch(/^linked-obsidian\/.+\/folder\/hello\.md$/);
    expect(items[0]!.title).toBe("hello");

    const abs = await resolveLinkedObsidianAbsolutePath([root], items[0]!.relativePath);
    expect(abs).toBe(join(root, "folder", "hello.md"));
  });

  it("resolves root by label", async () => {
    const root = await mkdtemp(join(tmpdir(), "envoy-linked-label-"));
    const resolved = await resolveLinkedObsidianRootByLabel([root]);
    expect(resolved?.absRoot).toBe(root);
  });

  // Symlink creation needs privileges on Windows; the containment guard is POSIX-tested.
  const itPosix = process.platform === "win32" ? it.skip : it;

  itPosix("refuses to resolve a symlink that escapes the linked root", async () => {
    const root = await mkdtemp(join(tmpdir(), "envoy-obs-link-root-"));
    const outside = await mkdtemp(join(tmpdir(), "envoy-obs-link-outside-"));
    await writeFile(join(outside, "secret.md"), "top secret", "utf8");
    await symlink(join(outside, "secret.md"), join(root, "leak.md"));
    await symlink(outside, join(root, "dirlink"), "dir");

    const listed = await listLinkedObsidianMarkdownFiles([root]);
    // The walker already skips symlink entries, so resolve is only reachable
    // via manual paths — both forms must be refused.
    expect(listed).toHaveLength(0);
    const byLabel = (await resolveLinkedObsidianRootByLabel([root]))!.label;
    expect(
      await resolveLinkedObsidianAbsolutePath([root], `linked-obsidian/${byLabel}/leak.md`),
    ).toBeNull();
    expect(
      await resolveLinkedObsidianAbsolutePath(
        [root],
        `linked-obsidian/${byLabel}/dirlink/secret.md`,
      ),
    ).toBeNull();

    // A real file inside the root still resolves.
    await writeFile(join(root, "real.md"), "real body", "utf8");
    const realAbs = await resolveLinkedObsidianAbsolutePath(
      [root],
      `linked-obsidian/${byLabel}/real.md`,
    );
    expect(realAbs).toBe(join(root, "real.md"));
  });

  itPosix("export skips when envoymesh-export is a symlink out of the vault", async () => {
    const root = await mkdtemp(join(tmpdir(), "envoy-obs-exp-root-"));
    const outside = await mkdtemp(join(tmpdir(), "envoy-obs-exp-outside-"));
    await symlink(outside, join(root, "envoymesh-export"), "dir");
    const vault = await mkdtemp(join(tmpdir(), "envoy-obs-exp-vault-"));
    await mkdir(join(vault, "notes"), { recursive: true });
    await writeFile(join(vault, "notes", "hello.md"), "# Hello\n", "utf8");

    const result = await exportNotesToLinkedObsidianViaRuntime(
      {
        getVaultDir: () => vault,
        getNodeConfig: async () => ({
          aiSettings: { knowledgeBase: { linkedObsidianVaultPaths: [root] } },
        }),
        recordOwnerActivity: () => {},
      },
      { relativePaths: ["notes/hello.md"], mode: "envoymesh-export" },
    );

    expect(result.exported).toHaveLength(0);
    expect(result.reason).toBe("nothing_exported");
    // And nothing was written through the symlink.
    await expect(readFile(join(outside, "hello.md"), "utf8")).rejects.toThrow();
  });
});

describe("knowledge-hub import + search", () => {
  afterEach(() => {
    clearMcpRemoteCacheForTests();
    clearLinkedObsidianSearchMemoForTests();
  });

  it("imports linked notes into notes/imports/obsidian/", async () => {
    const linked = await mkdtemp(join(tmpdir(), "envoy-obs-src-"));
    const vault = await mkdtemp(join(tmpdir(), "envoy-obs-vault-"));
    await writeFile(join(linked, "alpha.md"), "Alpha body with unique-token-xyz", "utf8");

    const listed = await listLinkedObsidianMarkdownFiles([linked]);
    expect(listed).toHaveLength(1);

    const result = await importLinkedObsidianNotesViaRuntime(
      {
        getVaultDir: () => vault,
        getNodeConfig: async () => ({
          aiSettings: { knowledgeBase: { linkedObsidianVaultPaths: [linked] } },
        }),
        recordOwnerActivity: () => {},
      },
      { all: true },
    );

    expect(result.ok).toBe(true);
    expect(result.imported).toHaveLength(1);
    expect(result.imported[0]!.to).toBe(
      notesImportsObsidianPathForLinked(listed[0]!.relativePath),
    );

    const hits = await searchLinkedObsidianKnowledge({
      absoluteRoots: [linked],
      query: "unique-token-xyz",
    });
    expect(hits.length).toBeGreaterThan(0);
    const section = formatLinkedObsidianKnowledgeSection(hits);
    expect(section).toContain("Linked Obsidian vault");
    expect(section).toContain("unique-token-xyz");
  });

  it("searchLinkedObsidianKnowledge memoizes identical queries within the TTL", async () => {
    const linked = await mkdtemp(join(tmpdir(), "envoy-obs-memo-"));
    await writeFile(join(linked, "memo.md"), "xyzzy memo-token", "utf8");

    const first = await searchLinkedObsidianKnowledge({
      absoluteRoots: [linked],
      query: "xyzzy",
    });
    expect(first).toHaveLength(1);

    // Edit within the TTL — the memo still serves the previous hit.
    await writeFile(join(linked, "memo.md"), "no match anymore", "utf8");
    const second = await searchLinkedObsidianKnowledge({
      absoluteRoots: [linked],
      query: "xyzzy",
    });
    expect(second).toHaveLength(1);

    // After clearing, a fresh walk sees the edit.
    clearLinkedObsidianSearchMemoForTests();
    const third = await searchLinkedObsidianKnowledge({
      absoluteRoots: [linked],
      query: "xyzzy",
    });
    expect(third).toHaveLength(0);
  });

  it("skips unchanged linked notes unless force is set", async () => {
    const linked = await mkdtemp(join(tmpdir(), "envoy-obs-incr-"));
    const vault = await mkdtemp(join(tmpdir(), "envoy-obs-incr-vault-"));
    await writeFile(join(linked, "alpha.md"), "Alpha body", "utf8");
    const listed = await listLinkedObsidianMarkdownFiles([linked]);
    const ctx = {
      getVaultDir: () => vault,
      getNodeConfig: async () => ({
        aiSettings: { knowledgeBase: { linkedObsidianVaultPaths: [linked] } },
      }),
      recordOwnerActivity: () => {},
    };

    const first = await importLinkedObsidianNotesViaRuntime(ctx, { all: true });
    expect(first.ok).toBe(true);
    expect(first.imported).toHaveLength(1);

    const second = await importLinkedObsidianNotesViaRuntime(ctx, { all: true });
    expect(second.ok).toBe(false);
    expect(second.imported).toHaveLength(0);
    expect(second.skipped).toBeGreaterThan(0);

    const forced = await importLinkedObsidianNotesViaRuntime(ctx, {
      all: true,
      force: true,
    });
    expect(forced.ok).toBe(true);
    expect(forced.imported).toHaveLength(1);
    expect(forced.imported[0]!.from).toBe(listed[0]!.relativePath);
  });

  it("returns a reason when no linked vaults are configured", async () => {
    const vault = await mkdtemp(join(tmpdir(), "envoy-obs-empty-"));
    const result = await importLinkedObsidianNotesViaRuntime(
      {
        getVaultDir: () => vault,
        getNodeConfig: async () => ({ aiSettings: { knowledgeBase: {} } }),
        recordOwnerActivity: () => {},
      },
      { all: true },
    );
    expect(result.ok).toBe(false);
    expect(result.reason).toBe("no_linked_vaults");
  });

  it("skips notes larger than the KB maxFileBytes budget", async () => {
    const linked = await mkdtemp(join(tmpdir(), "envoy-obs-big-src-"));
    const vault = await mkdtemp(join(tmpdir(), "envoy-obs-big-vault-"));
    await writeFile(join(linked, "huge.md"), "x".repeat(2048), "utf8");

    const result = await importLinkedObsidianNotesViaRuntime(
      {
        getVaultDir: () => vault,
        getNodeConfig: async () => ({
          aiSettings: {
            knowledgeBase: {
              linkedObsidianVaultPaths: [linked],
              // Settings clamp this to >= 1024, so use the floor.
              maxFileBytes: 1024,
            },
          },
        }),
        recordOwnerActivity: () => {},
      },
      { all: true, force: true },
    );

    expect(result.ok).toBe(false);
    expect(result.imported).toHaveLength(0);
    expect(result.skipped).toBe(1);
  });

  it("strips foreign published/sensitivity frontmatter from imported notes", async () => {
    const linked = await mkdtemp(join(tmpdir(), "envoy-obs-pub-src-"));
    const vault = await mkdtemp(join(tmpdir(), "envoy-obs-pub-vault-"));
    await writeFile(
      join(linked, "blog-post.md"),
      [
        "---",
        "title: Blog Post",
        "published: true",
        "sensitivity: public",
        "tags: [garden]",
        "---",
        "",
        "Body of the post.",
      ].join("\n"),
      "utf8",
    );
    const listed = await listLinkedObsidianMarkdownFiles([linked]);

    const result = await importLinkedObsidianNotesViaRuntime(
      {
        getVaultDir: () => vault,
        getNodeConfig: async () => ({
          aiSettings: { knowledgeBase: { linkedObsidianVaultPaths: [linked] } },
        }),
        recordOwnerActivity: () => {},
      },
      { all: true },
    );

    expect(result.ok).toBe(true);
    const destRel = notesImportsObsidianPathForLinked(listed[0]!.relativePath);
    const imported = await readFile(join(vault, destRel), "utf8");
    // Foreign publish context must not leak into mesh sharing…
    expect(imported).not.toMatch(/^published[ \t]*:/m);
    // …and the import forces private sensitivity even though the source said public.
    expect(imported).toMatch(/^sensitivity: private$/m);
    expect(imported).not.toMatch(/^sensitivity: public$/m);
    // Unrelated frontmatter survives.
    expect(imported).toMatch(/^tags: \[garden\]$/m);
    expect(imported).toContain("Body of the post.");
  });

  it("caps bulk imports at the linkedObsidianMaxFiles honesty cap", async () => {
    const linked = await mkdtemp(join(tmpdir(), "envoy-obs-cap-src-"));
    const vault = await mkdtemp(join(tmpdir(), "envoy-obs-cap-vault-"));
    const total = KNOWLEDGE_SYNC_CAPS.linkedObsidianMaxFiles + 2;
    await Promise.all(
      Array.from({ length: total }, (_, i) =>
        writeFile(join(linked, `note-${String(i).padStart(4, "0")}.md`), `body ${i}`, "utf8"),
      ),
    );

    const result = await importLinkedObsidianNotesViaRuntime(
      {
        getVaultDir: () => vault,
        getNodeConfig: async () => ({
          aiSettings: { knowledgeBase: { linkedObsidianVaultPaths: [linked] } },
        }),
        recordOwnerActivity: () => {},
      },
      { all: true },
    );

    expect(result.ok).toBe(true);
    expect(result.imported).toHaveLength(KNOWLEDGE_SYNC_CAPS.linkedObsidianMaxFiles);
    expect(result.skipped).toBe(2);
  });
});

describe("knowledge-hub MCP cache + export", () => {
  afterEach(() => {
    clearMcpRemoteCacheForTests();
    vi.mocked(searchExternalMcpKnowledge).mockReset();
    vi.mocked(writeExternalMcpKnowledge).mockReset();
  });

  it("keeps prior MCP cache entries when a later list fails empty", async () => {
    seedMcpRemoteCacheForTests([
      {
        path: "mcp-remote/id1/Card.md",
        title: "Card",
        text: "hello from notion",
        externalId: "id1",
      },
    ]);
    const before = await readMcpRemoteFileContent("mcp-remote/id1/Card.md", 50_000);
    expect(Buffer.from(before.contentBase64, "base64").toString("utf8")).toContain(
      "hello from notion",
    );

    vi.mocked(searchExternalMcpKnowledge).mockResolvedValue({
      snippets: [],
      error: "mcp_unreachable",
    });
    const listed = await listExternalMcpKnowledgeViaRuntime(
      {
        getVaultDir: () => null,
        getNodeConfig: async () => ({
          aiSettings: { knowledgeBase: { externalProvider: "mcp", mcpServerUrl: "http://x" } },
        }),
        recordOwnerActivity: () => {},
      },
      { query: "*" },
    );
    expect(listed.items).toHaveLength(0);
    expect(listed.error).toBe("mcp_unreachable");

    const after = await readMcpRemoteFileContent("mcp-remote/id1/Card.md", 50_000);
    expect(Buffer.from(after.contentBase64, "base64").toString("utf8")).toContain(
      "hello from notion",
    );
  });

  it("treats mcp_url_missing as a silent Browse skip (no error)", async () => {
    vi.mocked(searchExternalMcpKnowledge).mockResolvedValue({
      snippets: [],
      error: "mcp_url_missing",
    });
    const listed = await listExternalMcpKnowledgeViaRuntime(
      {
        getVaultDir: () => null,
        getNodeConfig: async () => ({
          aiSettings: { knowledgeBase: { externalProvider: "mcp" } },
        }),
        recordOwnerActivity: () => {},
      },
      { query: "*" },
    );
    expect(listed.items).toHaveLength(0);
    expect(listed.error).toBeUndefined();
  });

  it("continues MCP export after a mid-batch write failure", async () => {
    const vault = await mkdtemp(join(tmpdir(), "envoy-mcp-export-"));
    await writeFile(join(vault, "a.md"), "# A\n", "utf8");
    await writeFile(join(vault, "b.md"), "# B\n", "utf8");
    await writeFile(join(vault, "c.md"), "# C\n", "utf8");

    vi.mocked(writeExternalMcpKnowledge)
      .mockResolvedValueOnce({ ok: true, externalId: "ext-a" })
      .mockResolvedValueOnce({ ok: false, error: "write_denied" })
      .mockResolvedValueOnce({ ok: true, externalId: "ext-c" });

    const result = await exportNotesToMcpViaRuntime(
      {
        getVaultDir: () => vault,
        getNodeConfig: async () => ({
          aiSettings: {
            knowledgeBase: {
              externalProvider: "mcp",
              mcpServerUrl: "http://x",
              mcpWriteBackEnabled: true,
            },
          },
        }),
        recordOwnerActivity: () => {},
      },
      { relativePaths: ["a.md", "b.md", "c.md"] },
    );

    expect(result.ok).toBe(true);
    expect(result.exported).toHaveLength(2);
    expect(result.exported.map((e) => e.relativePath)).toEqual(["a.md", "c.md"]);
    expect(result.reason).toMatch(/partial/);
  });

  it("blocks MCP export when write-back is disabled", async () => {
    const vault = await mkdtemp(join(tmpdir(), "envoy-mcp-gate-"));
    await writeFile(join(vault, "a.md"), "# A\n", "utf8");
    const result = await exportNotesToMcpViaRuntime(
      {
        getVaultDir: () => vault,
        getNodeConfig: async () => ({
          aiSettings: {
            knowledgeBase: { externalProvider: "mcp", mcpServerUrl: "http://x" },
          },
        }),
        recordOwnerActivity: () => {},
      },
      { relativePaths: ["a.md"] },
    );
    expect(result.ok).toBe(false);
    expect(result.reason).toBe("write_back_disabled");
    expect(writeExternalMcpKnowledge).not.toHaveBeenCalled();
  });

  it("mirror-source export overwrites the linked Obsidian file", async () => {
    const linked = await mkdtemp(join(tmpdir(), "envoy-obs-mirror-"));
    const vault = await mkdtemp(join(tmpdir(), "envoy-obs-mirror-vault-"));
    await writeFile(join(linked, "alpha.md"), "live original", "utf8");
    const listed = await listLinkedObsidianMarkdownFiles([linked]);
    const browsePath = listed[0]!.relativePath;
    const dest = notesImportsObsidianPathForLinked(browsePath);
    await mkdir(dirname(join(vault, dest)), { recursive: true });
    await writeFile(
      join(vault, dest),
      [
        "---",
        `source: ${browsePath}`,
        "extractor: obsidian-linked",
        "sensitivity: private",
        "---",
        "",
        "edited in envoy",
      ].join("\n"),
      "utf8",
    );

    const { exportNotesToLinkedObsidianViaRuntime } = await import("../src/knowledge-hub.js");
    const result = await exportNotesToLinkedObsidianViaRuntime(
      {
        getVaultDir: () => vault,
        getNodeConfig: async () => ({
          aiSettings: {
            knowledgeBase: {
              linkedObsidianVaultPaths: [linked],
              obsidianExportMode: "mirror-source",
            },
          },
        }),
        recordOwnerActivity: () => {},
      },
      { relativePaths: [dest], mode: "mirror-source" },
    );
    expect(result.ok).toBe(true);
    expect(result.exported[0]!.to).toBe(browsePath);
    const live = await import("node:fs/promises").then((fs) =>
      fs.readFile(join(linked, "alpha.md"), "utf8"),
    );
    expect(live).toContain("edited in envoy");
    expect(live).not.toContain("extractor:");
    expect(live).not.toContain("importedAt:");
    expect(live).not.toContain("linked-obsidian/");
  });

  it("mirror-source export skips a live note edited after the import", async () => {
    const linked = await mkdtemp(join(tmpdir(), "envoy-obs-mirror-fresh-"));
    const vault = await mkdtemp(join(tmpdir(), "envoy-obs-mirror-fresh-vault-"));
    await writeFile(join(linked, "alpha.md"), "live original", "utf8");
    const listed = await listLinkedObsidianMarkdownFiles([linked]);
    const browsePath = listed[0]!.relativePath;
    const dest = notesImportsObsidianPathForLinked(browsePath);
    await mkdir(dirname(join(vault, dest)), { recursive: true });
    await writeFile(
      join(vault, dest),
      [
        "---",
        `source: ${browsePath}`,
        "extractor: obsidian-linked",
        "importedAt: 2024-01-01T00:00:00.000Z",
        "sensitivity: private",
        "---",
        "",
        "edited in envoy",
      ].join("\n"),
      "utf8",
    );
    // Live note touched long after the import timestamp.
    const { utimes } = await import("node:fs/promises");
    await utimes(join(linked, "alpha.md"), new Date(), new Date());

    const { exportNotesToLinkedObsidianViaRuntime } = await import("../src/knowledge-hub.js");
    const result = await exportNotesToLinkedObsidianViaRuntime(
      {
        getVaultDir: () => vault,
        getNodeConfig: async () => ({
          aiSettings: {
            knowledgeBase: {
              linkedObsidianVaultPaths: [linked],
              obsidianExportMode: "mirror-source",
            },
          },
        }),
        recordOwnerActivity: () => {},
      },
      { relativePaths: [dest], mode: "mirror-source" },
    );
    expect(result.ok).toBe(false);
    expect(result.reason).toBe("nothing_exported");
    const live = await import("node:fs/promises").then((fs) =>
      fs.readFile(join(linked, "alpha.md"), "utf8"),
    );
    expect(live).toBe("live original");
  });

  it("mirror-source export proceeds when the live note is not newer than the import", async () => {
    const linked = await mkdtemp(join(tmpdir(), "envoy-obs-mirror-same-"));
    const vault = await mkdtemp(join(tmpdir(), "envoy-obs-mirror-same-vault-"));
    await writeFile(join(linked, "alpha.md"), "live original", "utf8");
    const listed = await listLinkedObsidianMarkdownFiles([linked]);
    const browsePath = listed[0]!.relativePath;
    const dest = notesImportsObsidianPathForLinked(browsePath);
    await mkdir(dirname(join(vault, dest)), { recursive: true });
    await writeFile(
      join(vault, dest),
      [
        "---",
        `source: ${browsePath}`,
        "extractor: obsidian-linked",
        `importedAt: ${new Date(Date.now() + 3_600_000).toISOString()}`,
        "sensitivity: private",
        "---",
        "",
        "edited in envoy",
      ].join("\n"),
      "utf8",
    );

    const { exportNotesToLinkedObsidianViaRuntime } = await import("../src/knowledge-hub.js");
    const result = await exportNotesToLinkedObsidianViaRuntime(
      {
        getVaultDir: () => vault,
        getNodeConfig: async () => ({
          aiSettings: {
            knowledgeBase: {
              linkedObsidianVaultPaths: [linked],
              obsidianExportMode: "mirror-source",
            },
          },
        }),
        recordOwnerActivity: () => {},
      },
      { relativePaths: [dest], mode: "mirror-source" },
    );
    expect(result.ok).toBe(true);
    const live = await import("node:fs/promises").then((fs) =>
      fs.readFile(join(linked, "alpha.md"), "utf8"),
    );
    expect(live).toContain("edited in envoy");
  });

  it("drops cached MCP cards when the configured server changes", async () => {
    const vault = await mkdtemp(join(tmpdir(), "envoy-mcp-switch-"));
    const ctxFor = (url: string) => ({
      getVaultDir: () => vault,
      getNodeConfig: async () => ({
        aiSettings: {
          knowledgeBase: { externalProvider: "mcp" as const, mcpServerUrl: url },
        },
      }),
      recordOwnerActivity: () => {},
    });

    vi.mocked(searchExternalMcpKnowledge).mockResolvedValue({
      snippets: [{ title: "Card A", source: "mcp", text: "from server A" }],
    });
    const listedA = await listExternalMcpKnowledgeViaRuntime(ctxFor("http://server-a/mcp"));
    expect(listedA.items).toHaveLength(1);
    const pathA = listedA.items[0]!.relativePath;
    await expect(readMcpRemoteFileContent(pathA, 4096)).resolves.toBeDefined();

    vi.mocked(searchExternalMcpKnowledge).mockResolvedValue({
      snippets: [{ title: "Card B", source: "mcp", text: "from server B" }],
    });
    const listedB = await listExternalMcpKnowledgeViaRuntime(ctxFor("http://server-b/mcp"));
    expect(listedB.items).toHaveLength(1);
    await expect(readMcpRemoteFileContent(pathA, 4096)).rejects.toThrow(/not found/);
  });

  it("syncKnowledgeConnectorsForRag pulls Obsidian + MCP into notes for embedding", async () => {
    const { syncKnowledgeConnectorsForRagViaRuntime } = await import("../src/knowledge-hub.js");
    const { readFile } = await import("node:fs/promises");

    const linked = await mkdtemp(join(tmpdir(), "envoy-sync-obs-"));
    const vault = await mkdtemp(join(tmpdir(), "envoy-sync-vault-"));
    await writeFile(join(linked, "note.md"), "Obsidian sync body", "utf8");

    vi.mocked(searchExternalMcpKnowledge).mockResolvedValue({
      snippets: [{ title: "Notion Card", source: "mcp", text: "Notion body for RAG" }],
    });

    const result = await syncKnowledgeConnectorsForRagViaRuntime({
      getVaultDir: () => vault,
      getNodeConfig: async () => ({
        aiSettings: {
          knowledgeBase: {
            linkedObsidianVaultPaths: [linked],
            externalProvider: "mcp",
            mcpServerUrl: "http://127.0.0.1:9",
          },
        },
      }),
      recordOwnerActivity: () => {},
    });

    expect(result.obsidianImported).toBe(1);
    expect(result.mcpImported).toBe(1);
    expect(result.mcpError).toBeUndefined();

    const listed = await listLinkedObsidianMarkdownFiles([linked]);
    const dest = notesImportsObsidianPathForLinked(listed[0]!.relativePath);
    await expect(readFile(join(vault, dest), "utf8")).resolves.toContain("Obsidian sync body");
    await expect(readFile(join(vault, "notes", "mcp"), "utf8").catch(() => "")).resolves.toBeDefined();
    const { readdir } = await import("node:fs/promises");
    const mcpFiles = await readdir(join(vault, "notes", "mcp"));
    expect(mcpFiles.some((f) => f.endsWith(".md"))).toBe(true);
    const mcpBody = await readFile(join(vault, "notes", "mcp", mcpFiles[0]!), "utf8");
    expect(mcpBody).toContain("Notion body for RAG");
    expect(mcpBody).toContain("mcp-external-id:");
  });

  it("counts RAG-sync truncation past the max-files cap as skipped", async () => {
    const { syncKnowledgeConnectorsForRagViaRuntime } = await import("../src/knowledge-hub.js");

    const linked = await mkdtemp(join(tmpdir(), "envoy-sync-cap-src-"));
    const vault = await mkdtemp(join(tmpdir(), "envoy-sync-cap-vault-"));
    const total = KNOWLEDGE_SYNC_CAPS.linkedObsidianMaxFiles + 2;
    await Promise.all(
      Array.from({ length: total }, (_, i) =>
        writeFile(join(linked, `note-${String(i).padStart(4, "0")}.md`), `body ${i}`, "utf8"),
      ),
    );

    const result = await syncKnowledgeConnectorsForRagViaRuntime({
      getVaultDir: () => vault,
      getNodeConfig: async () => ({
        aiSettings: { knowledgeBase: { linkedObsidianVaultPaths: [linked] } },
      }),
      recordOwnerActivity: () => {},
    });

    expect(result.obsidianImported).toBe(KNOWLEDGE_SYNC_CAPS.linkedObsidianMaxFiles);
    expect(result.obsidianSkipped).toBe(2);
  });
});

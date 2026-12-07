import { mkdtemp, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createPublishedLibraryStore } from "../src/published-library-store.js";

describe("published-library-store", () => {
  it("round-trips publish and unpublish", async () => {
    const dir = await mkdtemp(join(tmpdir(), "envoy-published-store-"));
    const store = createPublishedLibraryStore(dir);

    await store.setPublished("doc_a", true);
    await store.setPublished("doc_b", true);
    expect(await store.loadDocumentIds()).toEqual(new Set(["doc_a", "doc_b"]));

    await store.setPublished("doc_a", false);
    expect(await store.loadDocumentIds()).toEqual(new Set(["doc_b"]));
  });

  it("concurrent setPublished calls serialize and don't lose updates", async () => {
    const dir = await mkdtemp(join(tmpdir(), "envoy-published-store-"));
    const store = createPublishedLibraryStore(dir);

    await Promise.all(
      Array.from({ length: 20 }, (_, i) => store.setPublished(`doc_${i}`, true)),
    );
    expect((await store.loadDocumentIds()).size).toBe(20);
  });

  it("writes the state file with mode 0o600", async () => {
    const dir = await mkdtemp(join(tmpdir(), "envoy-published-store-"));
    const store = createPublishedLibraryStore(dir);
    await store.setPublished("doc_perm", true);

    const fileStat = await stat(join(dir, "published-library.json"));
    expect(fileStat.mode & 0o777).toBe(0o600);
  });
});

import { readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";

export interface PublishedLibraryStore {
  loadDocumentIds(): Promise<Set<string>>;
  setPublished(documentId: string, published: boolean): Promise<void>;
}

export function createPublishedLibraryStore(profileDir: string): PublishedLibraryStore {
  const path = join(profileDir, "published-library.json");
  // Serialize read-modify-write so concurrent setPublished calls don't lose updates.
  let queue: Promise<unknown> = Promise.resolve();

  async function loadDocumentIds(): Promise<Set<string>> {
    try {
      const raw = await readFile(path, "utf8");
      const j = JSON.parse(raw) as { documentIds?: string[] };
      return new Set(j.documentIds ?? []);
    } catch {
      return new Set();
    }
  }

  return {
    loadDocumentIds,

    setPublished(documentId: string, published: boolean): Promise<void> {
      const run = queue.then(async () => {
        const cur = await loadDocumentIds();
        if (published) {
          cur.add(documentId);
        } else {
          cur.delete(documentId);
        }
        // Crash-safe write: tmp file + rename, same pattern as the other stores.
        const tmp = `${path}.${process.pid}.${Date.now()}.tmp`;
        await writeFile(
          tmp,
          `${JSON.stringify({ documentIds: [...cur].sort() }, null, 2)}\n`,
          { mode: 0o600 },
        );
        await rename(tmp, path);
      });
      // Keep the chain alive across failures; the caller still sees its own error.
      queue = run.catch(() => {});
      return run;
    },
  };
}

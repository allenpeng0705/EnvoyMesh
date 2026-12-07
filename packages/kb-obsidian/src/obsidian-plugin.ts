/**
 * Phase 44D — Obsidian Knowledge Base Plugin.
 *
 * A `KnowledgeBasePlugin` implementation that:
 * 1. Parses YAML frontmatter from `.md` vault files
 * 2. Syncs `published: true/false` to the sensitivity override store
 * 3. Builds a wiki-link graph from `[[wiki-links]]` in note content
 * 4. Enriches vault document metadata with frontmatter data + link info
 *
 * Config (passed during `activate()`):
 * ```json
 * {
 *   "vaultDir": "/path/to/vault",
 *   "profileDir": "/path/to/profile",
 *   "autoSyncPublished": true
 * }
 * ```
 *
 * The plugin reads `.md` files from the vault, parses them, and writes:
 * - Sensitivity overrides (via callback, not direct store access — keeps
 *   the package dependency-free beyond `@envoymesh/api`)
 * - Link graph to `{profileDir}/plugins/obsidian/link-graph.json`
 */

import { readFile } from "node:fs/promises"
import { basename, extname, sep } from "node:path"
import type {
  KbPluginActivateResult,
  KbPluginMetadataEntry,
  KbPluginMetadataMap,
  KnowledgeBasePlugin,
} from "@envoymesh/api/core"
import {
  parseFrontmatter,
  frontmatterString,
  frontmatterStringArray,
  frontmatterBoolean,
  type ParsedFrontmatter,
} from "./frontmatter.js"
import {
  buildLinkGraph,
  loadLinkGraph,
  saveLinkGraph,
  deleteLinkGraph,
  resolveLinksForNote,
  getBacklinks,
  type LinkGraph,
} from "./wiki-links.js"
import {
  resolveLinksWithSensitivity,
  resolveBacklinksWithSensitivity,
  traverseLinks,
  type SensitivityLevel,
  type NoteSensitivityMap,
  type NoteSensitivityMap as SensitivityMap,
} from "./link-resolver.js"

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Callback invoked when the plugin detects a `published` frontmatter field. */
export type SensitivitySyncCallback = (
  documentId: string,
  published: boolean,
) => Promise<void>;

/** Callback to read the vault directory content for a specific file. */
export type ReadVaultFileCallback = (
  relativePath: string,
) => Promise<string | undefined>;

export interface ObsidianPluginConfig {
  /** Absolute path to the vault root directory. */
  vaultDir?: string
  /** Absolute path to the profile directory (for link graph storage). */
  profileDir?: string
  /** When true, automatically sync `published` to sensitivity overrides. */
  autoSyncPublished?: boolean
}

// ---------------------------------------------------------------------------
// Note index (in-memory during activation)
// ---------------------------------------------------------------------------

interface NoteEntry {
  /** Vault document id (sensitivity / published-library key). */
  documentId: string
  /** Relative path from vault root (e.g. "notes/project.md"). */
  relativePath: string
  /** Filename without extension (used as wiki-link target). */
  title: string
  /** Parsed frontmatter. */
  frontmatter: ParsedFrontmatter
  /** Raw markdown content (full file). */
  rawContent: string
  /** Host-reported file size — freshness token for the incremental index. */
  byteLength: number
}

/** Import copies under notes/imports/ carry provenance frontmatter, not owner
 * intent — published sync must never act on them (defense-in-depth alongside
 * the import-time strip in knowledge-hub). */
function isImportedCopyPath(relativePath: string): boolean {
  return relativePath.startsWith("notes/imports/")
}

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------

export interface ObsidianPluginDeps {
  /** Called to read a vault file's content by relative path. */
  readVaultFile: ReadVaultFileCallback
  /** Called to set sensitivity based on `published` frontmatter. */
  onSensitivitySync?: SensitivitySyncCallback
}

/**
 * Create the Obsidian KB plugin.
 *
 * The plugin keeps an incremental in-memory note index across `enrichMetadata()`
 * calls: unchanged files (same path, documentId, byteLength) are not re-read,
 * published sync fires only on state changes, and the link graph is rebuilt +
 * persisted only when the index changed. Steady-state calls are in-memory only.
 */
export function createObsidianPlugin(deps: ObsidianPluginDeps): KnowledgeBasePlugin {
  // Note index keyed by relativePath (unique). Previously keyed by title,
  // which merged duplicate-basename notes — the loser's published flag was
  // silently dropped and both documents got the winner's metadata.
  const notes = new Map<string, NoteEntry>()
  let graph: LinkGraph = {}
  let profileDir: string | undefined
  let autoSyncPublished = true
  /** documentId → last synced published state (delta sync, no per-call store writes). */
  const lastSyncedPublished = new Map<string, boolean>()

  // ---------------------------------------------------------------------------
  // Internal: incremental note-index maintenance
  // ---------------------------------------------------------------------------

  /**
   * Bring the index up to date with the given documents. Re-reads only new or
   * size-changed files (byteLength is the freshness token — a same-size edit
   * is a documented miss) and evicts entries whose file became unreadable.
   * Returns whether anything changed, so callers can skip downstream rebuilds.
   * Entries for files not present in this (possibly filtered) document list
   * are kept — a filtered list must not flush the cache.
   */
  async function updateNoteIndex(
    documents: Array<{
      documentId: string
      relativePath: string
      extension: string
      byteLength: number
    }>,
  ): Promise<boolean> {
    let changed = false

    for (const doc of documents) {
      if (doc.extension !== ".md") continue

      const cached = notes.get(doc.relativePath)
      if (
        cached &&
        cached.byteLength === doc.byteLength &&
        cached.documentId === doc.documentId
      ) {
        continue
      }

      try {
        const content = await deps.readVaultFile(doc.relativePath)
        if (!content) {
          if (notes.delete(doc.relativePath)) changed = true
          continue
        }

        const frontmatter = parseFrontmatter(content)
        const title = basename(doc.relativePath, extname(doc.relativePath))

        notes.set(doc.relativePath, {
          documentId: doc.documentId,
          relativePath: doc.relativePath,
          title,
          frontmatter,
          rawContent: content,
          byteLength: doc.byteLength,
        })
        changed = true
      } catch {
        // Individual file errors are non-fatal.
      }
    }

    return changed
  }

  // ---------------------------------------------------------------------------
  // Internal: sync published → sensitivity (delta only)
  // ---------------------------------------------------------------------------

  async function syncPublishedFrontmatter(): Promise<void> {
    if (!deps.onSensitivitySync || !autoSyncPublished) return

    const seen = new Set<string>()
    for (const [, entry] of notes) {
      if (isImportedCopyPath(entry.relativePath)) continue
      const published = frontmatterBoolean(entry.frontmatter.data, "published")
      if (published === undefined) continue
      seen.add(entry.documentId)
      if (lastSyncedPublished.get(entry.documentId) === published) continue
      try {
        // Must key by vault documentId (same as Library Published toggle / RAG).
        await deps.onSensitivitySync(entry.documentId, published)
        lastSyncedPublished.set(entry.documentId, published)
      } catch {
        // Non-fatal — individual sync failures don't block other notes.
      }
    }
    // Forget docs that no longer carry a published key, so re-adding the key
    // later re-syncs. (Removing the key does not unpublish — same semantics as
    // before; the Library Published toggle is the way to unpublish.)
    for (const id of [...lastSyncedPublished.keys()]) {
      if (!seen.has(id)) lastSyncedPublished.delete(id)
    }
  }

  // ---------------------------------------------------------------------------
  // Internal: rebuild link graph (only when the index changed)
  // ---------------------------------------------------------------------------

  async function rebuildGraph(changed: boolean): Promise<void> {
    if (!changed) return

    // Collect title → full markdown content for graph builder. First note
    // wins on duplicate basenames (same ambiguity Obsidian has with wiki-links).
    const notesContent = new Map<string, string>()
    for (const [, entry] of notes) {
      if (!notesContent.has(entry.title)) {
        notesContent.set(entry.title, entry.rawContent)
      }
    }

    graph = buildLinkGraph(notesContent)

    // Persist to disk if we have a profile dir.
    if (profileDir) {
      await saveLinkGraph(profileDir, graph)
    }
  }

  // ---------------------------------------------------------------------------
  // Plugin implementation
  // ---------------------------------------------------------------------------

  const plugin: KnowledgeBasePlugin = {
    id: "obsidian",
    displayName: "Obsidian",
    description: "YAML frontmatter parsing, wiki-link graph, and published-note sensitivity sync",
    version: "1.0.0",

    async activate(config: Record<string, unknown>): Promise<KbPluginActivateResult> {
      const cfg = config as ObsidianPluginConfig

      if (cfg.vaultDir) {
        // Validate vaultDir doesn't escape expected bounds.
        if (cfg.vaultDir.includes("..") || cfg.vaultDir.includes(sep + "envoy" + sep)) {
          return { ok: false, reason: "vaultDir path is invalid" }
        }
      }

      profileDir = cfg.profileDir as string | undefined
      // Default true: hosts that predate the flag expect the sync to run.
      autoSyncPublished = cfg.autoSyncPublished !== false

      // Load existing link graph from disk (if available). Rebuilt on the
      // first enrichMetadata that detects index changes.
      if (profileDir) {
        graph = await loadLinkGraph(profileDir)
      }

      return { ok: true }
    },

    async deactivate(): Promise<void> {
      // Drop plugin-owned link graph only. Notes stay in the vault; sensitivity
      // overrides and published-library entries are preserved (57C).
      if (profileDir) {
        await deleteLinkGraph(profileDir)
      }
      notes.clear()
      lastSyncedPublished.clear()
      graph = {}
    },

    async enrichMetadata(documents: Array<{
      documentId: string
      relativePath: string
      title: string
      extension: string
      byteLength: number
    }>): Promise<KbPluginMetadataMap> {
      const meta = new Map<string, KbPluginMetadataEntry[]>()

      // Only process .md files.
      const mdDocs = documents.filter((d) => d.extension === ".md")
      if (mdDocs.length === 0) return meta

      // Incremental index update — unchanged files are not re-read.
      const changed = await updateNoteIndex(mdDocs)

      // Sync published frontmatter → sensitivity overrides (delta only).
      await syncPublishedFrontmatter()

      // Rebuild link graph (no-op when nothing changed).
      await rebuildGraph(changed)

      // Enrich each document with frontmatter metadata and link info.
      for (const doc of mdDocs) {
        // Exact per-path lookup — duplicate basenames no longer cross-apply.
        const note = notes.get(doc.relativePath)
        if (!note) continue
        const title = note.title

        const entries: KbPluginMetadataEntry[] = []

        // --- Frontmatter fields ---
        const fm = note.frontmatter.data

        const tags = frontmatterStringArray(fm, "tags")
        if (tags && tags.length > 0) {
          entries.push({
            pluginId: "obsidian",
            key: "frontmatter:tags",
            value: JSON.stringify(tags),
          })
        }

        const aliases = frontmatterStringArray(fm, "aliases")
        if (aliases && aliases.length > 0) {
          entries.push({
            pluginId: "obsidian",
            key: "frontmatter:aliases",
            value: JSON.stringify(aliases),
          })
        }

        const date = frontmatterString(fm, "date")
        if (date) {
          entries.push({
            pluginId: "obsidian",
            key: "frontmatter:date",
            value: date,
          })
        }

        const published = frontmatterBoolean(fm, "published")
        if (published !== undefined) {
          entries.push({
            pluginId: "obsidian",
            key: "frontmatter:published",
            value: String(published),
          })
        }

        const category = frontmatterString(fm, "category")
        if (category) {
          entries.push({
            pluginId: "obsidian",
            key: "frontmatter:category",
            value: category,
          })
        }

        // --- Link graph info ---
        const outgoing = resolveLinksForNote(title, graph)
        if (outgoing.length > 0) {
          entries.push({
            pluginId: "obsidian",
            key: "links:outgoing",
            value: JSON.stringify(outgoing),
          })
        }

        const backlinks = getBacklinks(title, graph)
        if (backlinks.length > 0) {
          entries.push({
            pluginId: "obsidian",
            key: "links:backlinks",
            value: JSON.stringify(backlinks),
          })
        }

        if (entries.length > 0) {
          meta.set(doc.documentId, entries)
        }
      }

      return meta
    },
  }

  return plugin
}

// ---------------------------------------------------------------------------
// Re-export traversal helpers for agent use
// ---------------------------------------------------------------------------

export {
  resolveLinksWithSensitivity,
  resolveBacklinksWithSensitivity,
  traverseLinks,
  type SensitivityLevel,
  type NoteSensitivityMap,
}

export type {
  LinkGraph,
}

import { randomBytes } from "node:crypto";
import { mkdir, open, readdir, readFile, realpath, rm, stat, writeFile } from "node:fs/promises";
import { basename, extname, isAbsolute, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

import type { EnvoyAiFile } from "@envoymesh/api";

import { openPathWithDefaultApp, revealPathInFileManager } from "../vault-file-open.js";
import { buildCsv, buildDocx, buildHtml, buildPptx, buildXlsx, parseMarkdown, tableRows } from "./office.js";

export const MAX_FILE_BYTES = 20 * 1024 * 1024;
const MAX_MARKDOWN = 500_000;
/** Keeps each chunked reply well under the relay tunnel's frame limit. */
const MAX_CHUNK_BYTES = 256 * 1024;
const MAX_STORED_BYTES = 1024 * 1024 * 1024;

const MIME: Record<string, string> = {
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  pdf: "application/pdf",
  csv: "text/csv",
  md: "text/markdown",
  txt: "text/plain",
  html: "text/html",
  json: "application/json",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  svg: "image/svg+xml",
  bmp: "image/bmp",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  m4a: "audio/mp4",
  ogg: "audio/ogg",
  flac: "audio/flac",
  mp4: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
  zip: "application/zip",
  rtf: "application/rtf",
  doc: "application/msword",
  xls: "application/vnd.ms-excel",
  ppt: "application/vnd.ms-powerpoint",
  odt: "application/vnd.oasis.opendocument.text",
  ods: "application/vnd.oasis.opendocument.spreadsheet",
  odp: "application/vnd.oasis.opendocument.presentation",
  epub: "application/epub+zip",
  xml: "application/xml",
  yaml: "text/yaml",
  yml: "text/yaml",
  tsv: "text/tab-separated-values",
  log: "text/plain",
  ics: "text/calendar",
};

export const DOCUMENT_FORMATS = ["docx", "xlsx", "pptx", "pdf", "csv", "md", "html", "txt"] as const;

export type PdfPrinter = (html: string) => Promise<Buffer>;

export class FileStore {
  private readonly dir: string;

  constructor(dir: string) {
    this.dir = join(dir, "envoy-ai", "files");
  }

  async save(name: string, data: Buffer | string): Promise<EnvoyAiFile> {
    const bytes = typeof data === "string" ? Buffer.from(data, "utf-8") : data;
    if (bytes.length > MAX_FILE_BYTES) throw new Error("That file is too large to attach.");
    const safe = safeName(name);
    const ext = extname(safe).slice(1).toLowerCase();
    const file: EnvoyAiFile = {
      id: randomBytes(10).toString("hex"),
      name: safe,
      mimeType: MIME[ext] ?? "application/octet-stream",
      size: bytes.length,
    };
    await mkdir(join(this.dir, file.id), { recursive: true, mode: 0o700 });
    await writeFile(join(this.dir, file.id, file.name), bytes, { mode: 0o600 });
    await writeFile(join(this.dir, `${file.id}.json`), JSON.stringify(file), { mode: 0o600 });
    await this.prune(file.id).catch(() => undefined);
    return file;
  }

  async read(id: string, offset?: number, length?: number): Promise<{ name: string; mimeType: string; contentBase64: string; size: number }> {
    const { meta, path } = await this.locate(id);
    const data = await (offset === undefined ? readFile(path) : readChunk(path, offset, length)).catch(() => {
      throw new Error("That file is no longer available.");
    });
    return { name: meta.name, mimeType: meta.mimeType, contentBase64: data.toString("base64"), size: meta.size };
  }

  async remove(ids: Iterable<string>): Promise<void> {
    for (const id of ids) {
      if (!/^[a-f0-9]{20}$/.test(id)) continue;
      await rm(join(this.dir, id), { recursive: true, force: true });
      await rm(join(this.dir, `${id}.json`), { force: true });
    }
  }

  /** Drops the oldest files once storage is full. */
  private async prune(keep: string): Promise<void> {
    const names = (await readdir(this.dir)).filter((n) => n.endsWith(".json"));
    const stored = await Promise.all(names.map(async (n) => {
      const path = join(this.dir, n);
      const [info, raw] = await Promise.all([stat(path), readFile(path, "utf-8")]);
      const meta = JSON.parse(raw) as EnvoyAiFile;
      return { id: meta.id, size: meta.size, at: info.mtimeMs };
    }));
    let total = stored.reduce((sum, f) => sum + f.size, 0);
    for (const f of stored.sort((a, b) => a.at - b.at)) {
      if (total <= MAX_STORED_BYTES) break;
      if (f.id === keep) continue;
      await this.remove([f.id]);
      total -= f.size;
    }
  }

  /** Opens known file types; anything else is shown in its folder instead of being run. */
  async open(id: string): Promise<{ ok: boolean; revealed?: boolean }> {
    const { meta, path } = await this.locate(id);
    if (!MIME[extname(meta.name).slice(1).toLowerCase()]) {
      await revealPathInFileManager(path);
      return { ok: true, revealed: true };
    }
    await openPathWithDefaultApp(path);
    return { ok: true };
  }

  private async locate(id: string): Promise<{ meta: EnvoyAiFile; path: string }> {
    if (!/^[a-f0-9]{20}$/.test(id)) throw new Error("That file is no longer available.");
    try {
      const meta = JSON.parse(await readFile(join(this.dir, `${id}.json`), "utf-8")) as EnvoyAiFile;
      return { meta, path: join(this.dir, id, safeName(meta.name)) };
    } catch {
      throw new Error("That file is no longer available.");
    }
  }

  /** Copies a file EnvoyAI created inside one of its own folders. */
  async import(path: string, roots: string[]): Promise<EnvoyAiFile | undefined> {
    let local = path.trim();
    if (local.startsWith("file://")) {
      try {
        local = fileURLToPath(local);
      } catch {
        return undefined;
      }
    } else if (/^[a-z]+:\/\//i.test(local)) return undefined;
    for (const root of roots) {
      try {
        const base = await realpath(root);
        const target = await realpath(isAbsolute(local) ? local : resolve(base, local));
        if (!target.startsWith(base + sep)) continue;
        const info = await stat(target);
        if (!info.isFile() || info.size > MAX_FILE_BYTES) return undefined;
        return await this.save(mediaName(basename(target)), await readFile(target));
      } catch {
        /* try the next folder */
      }
    }
    return undefined;
  }

  async export(input: { title: string; format: string; content: string }, printPdf: PdfPrinter): Promise<EnvoyAiFile> {
    const format = input.format.toLowerCase();
    if (!(DOCUMENT_FORMATS as readonly string[]).includes(format)) {
      throw new Error(`Choose one of these formats: ${DOCUMENT_FORMATS.join(", ")}.`);
    }
    if (!input.content.trim()) throw new Error("The document has no content.");
    if (input.content.length > MAX_MARKDOWN) throw new Error("That document is too long.");
    const title = input.title.trim() || "Document";
    const blocks = parseMarkdown(input.content);
    const data = (() => {
      switch (format) {
        case "docx": return buildDocx(blocks);
        case "xlsx": return buildXlsx(tableRows(blocks));
        case "pptx": return buildPptx(title, blocks);
        case "csv": return buildCsv(tableRows(blocks));
        case "html": return buildHtml(title, blocks);
        case "pdf": return printPdf(buildHtml(title, blocks));
        default: return input.content;
      }
    })();
    return this.save(`${title.replace(/\.[a-z0-9]{2,4}$/i, "")}.${format}`, await data);
  }
}

async function readChunk(path: string, offset: number, length = MAX_CHUNK_BYTES): Promise<Buffer> {
  const start = Number.isFinite(offset) ? Math.max(0, Math.floor(offset)) : 0;
  const size = Number.isFinite(length) ? Math.min(MAX_CHUNK_BYTES, Math.max(1, Math.floor(length))) : MAX_CHUNK_BYTES;
  const handle = await open(path, "r");
  try {
    const buffer = Buffer.alloc(size);
    const { bytesRead } = await handle.read(buffer, 0, size, start);
    return buffer.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }
}

function safeName(name: string): string {
  const cleaned = basename(name.replace(/\\/g, "/"))
    .replace(/[\u0000-\u001f<>:"/\\|?*]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^\.+/, "")
    .trim();
  const ext = extname(cleaned).slice(0, 10);
  const stem = cleaned.slice(0, cleaned.length - extname(cleaned).length).slice(0, 80).trim() || "file";
  return `${stem}${ext}`;
}

/** Drops the unique suffix OpenClaw adds to stored media. */
function mediaName(name: string): string {
  return name.replace(/---[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?=\.[^.]*$|$)/i, "");
}

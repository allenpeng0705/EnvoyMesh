import { deflateRawSync } from "node:zlib";

export type Block =
  | { kind: "heading"; level: number; text: string }
  | { kind: "para"; text: string }
  | { kind: "item"; text: string }
  | { kind: "table"; rows: string[][] };

function plain(text: string): string {
  return text
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1 ($2)")
    .replace(/\*\*([^*]+)\*\*|__([^_]+)__/g, "$1$2")
    .replace(/`([^`]+)`/g, "$1")
    .trim();
}

export function parseMarkdown(markdown: string): Block[] {
  const blocks: Block[] = [];
  let para: string[] = [];
  let table: string[][] = [];
  let code = false;
  const flush = () => {
    if (para.length) blocks.push({ kind: "para", text: plain(para.join(" ")) });
    if (table.length) blocks.push({ kind: "table", rows: table });
    para = [];
    table = [];
  };
  for (const raw of markdown.split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith("```")) {
      flush();
      code = !code;
      continue;
    }
    if (code) {
      blocks.push({ kind: "para", text: raw });
      continue;
    }
    if (line.startsWith("|") && line.endsWith("|") && line.length > 1) {
      if (para.length) flush();
      const cells = line.slice(1, -1).split("|").map(plain);
      if (!cells.every((c) => /^:?-{2,}:?$/.test(c))) table.push(cells);
      continue;
    }
    if (table.length) flush();
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    const item = /^(?:[-*+]|\d+[.)])\s+(.*)$/.exec(line);
    if (!line || /^-{3,}$/.test(line)) flush();
    else if (heading) {
      flush();
      blocks.push({ kind: "heading", level: heading[1]!.length, text: plain(heading[2]!) });
    } else if (item) {
      flush();
      blocks.push({ kind: "item", text: plain(item[1]!) });
    } else para.push(line.replace(/^>\s?/, ""));
  }
  flush();
  return blocks;
}

export function xml(text: string): string {
  return text
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(data: Buffer): number {
  let c = 0xffffffff;
  for (const byte of data) c = CRC[(c ^ byte) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export function zip(files: Record<string, string>): Buffer {
  const parts: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const data = Buffer.from(content, "utf-8");
    const packed = deflateRawSync(data);
    const file = Buffer.from(name, "utf-8");
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0);
    head.writeUInt16LE(20, 4);
    head.writeUInt16LE(0x0800, 6);
    head.writeUInt16LE(8, 8);
    head.writeUInt16LE(0x21, 12);
    head.writeUInt32LE(crc32(data), 14);
    head.writeUInt32LE(packed.length, 18);
    head.writeUInt32LE(data.length, 22);
    head.writeUInt16LE(file.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(20, 4);
    head.copy(entry, 6, 4, 28);
    entry.writeUInt32LE(offset, 42);
    parts.push(head, file, packed);
    central.push(entry, file);
    offset += head.length + file.length + packed.length;
  }
  const dir = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  const count = Object.keys(files).length;
  end.writeUInt16LE(count, 8);
  end.writeUInt16LE(count, 10);
  end.writeUInt32LE(dir.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, dir, end]);
}

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

function rels(items: Array<[string, string]>): string {
  return `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${items
    .map(([type, target], i) => `<Relationship Id="rId${i + 1}" Type="${R}/${type}" Target="${target}"/>`)
    .join("")}</Relationships>`;
}

function types(items: Array<[string, string]>): string {
  return `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${items
    .map(([part, type]) => `<Override PartName="/${part}" ContentType="application/vnd.openxmlformats-officedocument.${type}+xml"/>`)
    .join("")}</Types>`;
}

export function buildDocx(blocks: Block[]): Buffer {
  const p = (text: string, size = 22, bold = false, indent = 0) =>
    `<w:p><w:pPr><w:spacing w:after="120"/>${indent ? `<w:ind w:left="${indent}"/>` : ""}</w:pPr><w:r><w:rPr>${bold ? "<w:b/>" : ""}<w:sz w:val="${size}"/></w:rPr><w:t xml:space="preserve">${xml(text)}</w:t></w:r></w:p>`;
  const border = ["top", "left", "bottom", "right", "insideH", "insideV"]
    .map((side) => `<w:${side} w:val="single" w:sz="4" w:color="BBBBBB"/>`)
    .join("");
  const body = blocks
    .map((b) => {
      if (b.kind === "heading") return p(b.text, Math.max(24, 40 - b.level * 4), true);
      if (b.kind === "item") return p(`• ${b.text}`, 22, false, 360);
      if (b.kind === "para") return p(b.text);
      const cols = Math.max(...b.rows.map((r) => r.length));
      const width = Math.floor(9000 / cols);
      return `<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders>${border}</w:tblBorders></w:tblPr><w:tblGrid>${`<w:gridCol w:w="${width}"/>`.repeat(cols)}</w:tblGrid>${b.rows
        .map((row, i) => `<w:tr>${Array.from({ length: cols }, (_, c) => `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/></w:tcPr>${p(row[c] ?? "", 22, i === 0)}</w:tc>`).join("")}</w:tr>`)
        .join("")}</w:tbl><w:p/>`;
    })
    .join("");
  return zip({
    "[Content_Types].xml": types([["word/document.xml", "wordprocessingml.document.main"]]),
    "_rels/.rels": rels([["officeDocument", "word/document.xml"]]),
    "word/document.xml": `${HEAD}<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr/></w:body></w:document>`,
  });
}

export function tableRows(blocks: Block[]): string[][] {
  const tables = blocks.flatMap((b) => (b.kind === "table" ? b.rows : []));
  return tables.length ? tables : blocks.map((b) => [b.kind === "table" ? "" : b.text]);
}

function column(index: number): string {
  let name = "";
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  return name;
}

export function buildXlsx(rows: string[][]): Buffer {
  const ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const data = rows
    .map((row, r) => `<row r="${r + 1}">${row
      .map((cell, c) => {
        const ref = `${column(c)}${r + 1}`;
        return /^-?(0|[1-9]\d{0,14})(\.\d+)?$/.test(cell)
          ? `<c r="${ref}"><v>${cell}</v></c>`
          : `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xml(cell)}</t></is></c>`;
      })
      .join("")}</row>`)
    .join("");
  return zip({
    "[Content_Types].xml": types([["xl/workbook.xml", "spreadsheetml.sheet.main"], ["xl/worksheets/sheet1.xml", "spreadsheetml.worksheet"]]),
    "_rels/.rels": rels([["officeDocument", "xl/workbook.xml"]]),
    "xl/workbook.xml": `${HEAD}<workbook xmlns="${ns}" xmlns:r="${R}"><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": rels([["worksheet", "worksheets/sheet1.xml"]]),
    "xl/worksheets/sheet1.xml": `${HEAD}<worksheet xmlns="${ns}"><sheetData>${data}</sheetData></worksheet>`,
  });
}

export function buildCsv(rows: string[][]): string {
  return rows
    .map((row) => row
      .map((cell) => {
        const safe = /^[=+@]|^-(?!\d)/.test(cell) ? `'${cell}` : cell;
        return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
      })
      .join(","))
    .join("\n");
}

export function buildHtml(title: string, blocks: Block[]): string {
  const body = blocks
    .map((b) => {
      if (b.kind === "heading") return `<h${b.level}>${xml(b.text)}</h${b.level}>`;
      if (b.kind === "item") return `<p style="margin:4px 0 4px 20px">• ${xml(b.text)}</p>`;
      if (b.kind === "para") return `<p>${xml(b.text)}</p>`;
      return `<table>${b.rows.map((row, i) => `<tr>${row.map((c) => `<${i ? "td" : "th"}>${xml(c)}</${i ? "td" : "th"}>`).join("")}</tr>`).join("")}</table>`;
    })
    .join("\n");
  return `<!doctype html><html><head><meta charset="utf-8"><title>${xml(title)}</title><style>body{font-family:sans-serif;line-height:1.5;margin:32px}table{border-collapse:collapse}td,th{border:1px solid #bbb;padding:4px 8px}</style></head><body>${body}</body></html>`;
}

const A = "http://schemas.openxmlformats.org/drawingml/2006/main";
const P = "http://schemas.openxmlformats.org/presentationml/2006/main";
const NS = `xmlns:a="${A}" xmlns:r="${R}" xmlns:p="${P}"`;
const TREE = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>';

function theme(): string {
  const colors = ["dk2:1F2937", "lt2:F3F4F6", "accent1:2563EB", "accent2:16A34A", "accent3:D97706", "accent4:DC2626", "accent5:7C3AED", "accent6:0891B2", "hlink:2563EB", "folHlink:7C3AED"]
    .map((c) => c.split(":"))
    .map(([n, v]) => `<a:${n}><a:srgbClr val="${v}"/></a:${n}>`)
    .join("");
  const fill = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
  const font = '<a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/>';
  return `${HEAD}<a:theme xmlns:a="${A}" name="EnvoyAI"><a:themeElements><a:clrScheme name="EnvoyAI"><a:dk1><a:srgbClr val="111827"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1>${colors}</a:clrScheme><a:fontScheme name="EnvoyAI"><a:majorFont>${font}</a:majorFont><a:minorFont>${font}</a:minorFont></a:fontScheme><a:fmtScheme name="EnvoyAI"><a:fillStyleLst>${fill.repeat(3)}</a:fillStyleLst><a:lnStyleLst>${`<a:ln w="9525">${fill}</a:ln>`.repeat(3)}</a:lnStyleLst><a:effectStyleLst>${"<a:effectStyle><a:effectLst/></a:effectStyle>".repeat(3)}</a:effectStyleLst><a:bgFillStyleLst>${fill.repeat(3)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`;
}

function slidesOf(title: string, blocks: Block[]): Array<{ title: string; lines: string[] }> {
  const slides: Array<{ title: string; lines: string[] }> = [];
  let current: { title: string; lines: string[] } | undefined;
  for (const b of blocks) {
    if (b.kind === "heading") {
      current = { title: b.text, lines: [] };
      slides.push(current);
      continue;
    }
    const lines = b.kind === "table" ? b.rows.map((r) => r.join("   |   ")) : [b.kind === "item" ? `• ${b.text}` : b.text];
    for (const line of lines) {
      if (!current || current.lines.length >= 8) {
        current = { title: current?.title ?? title, lines: [] };
        slides.push(current);
      }
      current.lines.push(line);
    }
  }
  return slides.length ? slides.slice(0, 100) : [{ title, lines: [] }];
}

export function buildPptx(title: string, blocks: Block[]): Buffer {
  const slides = slidesOf(title, blocks);
  const box = (id: number, y: number, h: number, lines: string[], size: number, bold = false) =>
    `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Text ${id}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="609600" y="${y}"/><a:ext cx="10972800" cy="${h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr wrap="square"><a:normAutofit/></a:bodyPr><a:lstStyle/>${(lines.length ? lines : [""])
      .map((l) => `<a:p><a:r><a:rPr lang="en-US" sz="${size}"${bold ? ' b="1"' : ""}><a:solidFill><a:srgbClr val="111827"/></a:solidFill></a:rPr><a:t>${xml(l)}</a:t></a:r></a:p>`)
      .join("")}</p:txBody></p:sp>`;
  const clr = '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>';
  const files: Record<string, string> = {
    "[Content_Types].xml": types([
      ["ppt/presentation.xml", "presentationml.presentation.main"],
      ["ppt/slideMasters/slideMaster1.xml", "presentationml.slideMaster"],
      ["ppt/slideLayouts/slideLayout1.xml", "presentationml.slideLayout"],
      ["ppt/theme/theme1.xml", "theme"],
      ...slides.map((_, i): [string, string] => [`ppt/slides/slide${i + 1}.xml`, "presentationml.slide"]),
    ]),
    "_rels/.rels": rels([["officeDocument", "ppt/presentation.xml"]]),
    "ppt/presentation.xml": `${HEAD}<p:presentation ${NS}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${slides
      .map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 2}"/>`)
      .join("")}</p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`,
    "ppt/_rels/presentation.xml.rels": rels([
      ["slideMaster", "slideMasters/slideMaster1.xml"],
      ...slides.map((_, i): [string, string] => ["slide", `slides/slide${i + 1}.xml`]),
      ["theme", "theme/theme1.xml"],
    ]),
    "ppt/slideMasters/slideMaster1.xml": `${HEAD}<p:sldMaster ${NS}><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree>${TREE}</p:spTree></p:cSld>${clr}<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>`,
    "ppt/slideMasters/_rels/slideMaster1.xml.rels": rels([["slideLayout", "../slideLayouts/slideLayout1.xml"], ["theme", "../theme/theme1.xml"]]),
    "ppt/slideLayouts/slideLayout1.xml": `${HEAD}<p:sldLayout ${NS} type="blank"><p:cSld><p:spTree>${TREE}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`,
    "ppt/slideLayouts/_rels/slideLayout1.xml.rels": rels([["slideMaster", "../slideMasters/slideMaster1.xml"]]),
    "ppt/theme/theme1.xml": theme(),
  };
  slides.forEach((slide, i) => {
    files[`ppt/slides/slide${i + 1}.xml`] = `${HEAD}<p:sld ${NS}><p:cSld><p:spTree>${TREE}${box(2, 400000, 1000000, [slide.title], 3600, true)}${box(3, 1600000, 4800000, slide.lines, 2200)}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;
    files[`ppt/slides/_rels/slide${i + 1}.xml.rels`] = rels([["slideLayout", "../slideLayouts/slideLayout1.xml"]]);
  });
  return zip(files);
}

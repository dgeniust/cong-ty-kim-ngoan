/**
 * Minimal XLSX (Excel) writer and reader for the admin – browser only, no heavy dependency.
 *
 * Writer: builds a real .xlsx (zip of XML parts, via fflate) with several sheets, a styled + frozen header row,
 * column widths, wrapped text and drop-down lists (data validation), which is all the product import template
 * needs. Cells are inline strings, so there is no shared-string table to maintain.
 *
 * Reader: returns the cells of one sheet as text rows. Understands what Excel, Google Sheets and LibreOffice
 * write: shared strings (incl. rich-text runs), inline strings, numbers, booleans, formulas' cached values.
 */
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

/* --------------------------------- writer --------------------------------- */

export type SheetSpec = {
  name: string;
  /** Rows of text; row 0 is the header when `header` is true. */
  rows: string[][];
  header?: boolean;
  /** Column widths in characters. */
  widths?: number[];
  /** Drop-down lists: `range` like "A2:A500", `source` = inline values or a formula like `'Danh mục'!$D$2:$D$40`. */
  lists?: { range: string; values?: string[]; formula?: string; prompt?: string }[];
};

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** 0 → A, 25 → Z, 26 → AA */
export const colName = (i: number): string => (i < 26 ? String.fromCharCode(65 + i) : colName(Math.floor(i / 26) - 1) + String.fromCharCode(65 + (i % 26)));

function sheetXml(sheet: SheetSpec): string {
  const cols = sheet.widths?.length
    ? `<cols>${sheet.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols>`
    : "";
  const view = sheet.header
    ? `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
    : `<sheetViews><sheetView workbookViewId="0"/></sheetViews>`;
  const rows = sheet.rows
    .map((row, r) => {
      const style = sheet.header && r === 0 ? 1 : 2; // 1 = header, 2 = wrapped text
      const cells = row.map((v, c) => `<c r="${colName(c)}${r + 1}" t="inlineStr" s="${style}"><is><t xml:space="preserve">${esc(v)}</t></is></c>`).join("");
      return `<row r="${r + 1}"${sheet.header && r === 0 ? ' ht="30" customHeight="1"' : ""}>${cells}</row>`;
    })
    .join("");
  const lists = sheet.lists?.length
    ? `<dataValidations count="${sheet.lists.length}">${sheet.lists
        .map((l) => {
          const formula = l.formula ?? `"${l.values!.map((v) => v.replace(/"/g, "")).join(",")}"`;
          const prompt = l.prompt ? ` showInputMessage="1" promptTitle="Chọn trong danh sách" prompt="${esc(l.prompt)}"` : "";
          return `<dataValidation type="list" allowBlank="1" showErrorMessage="1" errorTitle="Giá trị không hợp lệ" error="Hãy chọn một giá trị trong danh sách."${prompt} sqref="${l.range}"><formula1>${esc(formula)}</formula1></dataValidation>`;
        })
        .join("")}</dataValidations>`
    : "";
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${view}<sheetFormatPr defaultRowHeight="18"/>${cols}<sheetData>${rows}</sheetData>${lists}</worksheet>`;
}

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0B5D36"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

/** Build an .xlsx file. */
export function buildXlsx(sheets: SheetSpec[]): Blob {
  const files: Record<string, Uint8Array> = {
    "[Content_Types].xml": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets
        .map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`)
        .join("")}</Types>`,
    ),
    "_rels/.rels": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    ),
    "xl/workbook.xml": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView activeTab="0"/></bookViews><sheets>${sheets
        .map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
        .join("")}</sheets></workbook>`,
    ),
    "xl/_rels/workbook.xml.rels": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets
        .map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`)
        .join("")}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    ),
    "xl/styles.xml": strToU8(STYLES),
  };
  sheets.forEach((s, i) => (files[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(sheetXml(s))));
  const bytes = zipSync(files, { level: 6 });
  return new Blob([bytes.slice().buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

/* --------------------------------- reader --------------------------------- */

const parseXml = (text: string) => new DOMParser().parseFromString(text, "application/xml");
const all = (node: Document | Element, local: string) => Array.from(node.getElementsByTagNameNS("*", local));
const textOf = (el: Element | undefined) => (el ? all(el, "t").map((t) => t.textContent ?? "").join("") : "");

/** "BC12" → 54 (0-based column). */
function colIndex(ref: string): number {
  const letters = /^[A-Z]+/i.exec(ref)?.[0].toUpperCase() ?? "A";
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

/**
 * Rows (text) of the sheet named `preferred` (falls back to the first sheet). Throws an Error with a
 * Vietnamese message when the file is not a readable .xlsx.
 */
export function readXlsx(data: Uint8Array, preferred?: string): { sheet: string; sheets: string[]; rows: string[][] } {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(data);
  } catch {
    throw new Error("File không phải Excel (.xlsx) hợp lệ. Hãy lưu lại dạng “Excel Workbook (.xlsx)” rồi thử lại.");
  }
  const get = (path: string) => (files[path] ? strFromU8(files[path]) : undefined);
  const workbook = get("xl/workbook.xml");
  if (!workbook) throw new Error("File không phải Excel (.xlsx) hợp lệ.");
  const rels = parseXml(get("xl/_rels/workbook.xml.rels") ?? "<Relationships/>");
  const target = new Map(all(rels, "Relationship").map((r) => [r.getAttribute("Id"), r.getAttribute("Target") ?? ""]));
  const sheets = all(parseXml(workbook), "sheet").map((s) => ({
    name: s.getAttribute("name") ?? "",
    path: (() => {
      const t = target.get(s.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id") ?? s.getAttribute("r:id")) ?? "";
      return t.startsWith("/") ? t.slice(1) : `xl/${t.replace(/^\.\//, "")}`;
    })(),
  }));
  if (!sheets.length) throw new Error("File Excel không có trang tính nào.");
  const norm = (s: string) => s.normalize("NFC").trim().toLowerCase();
  const sheet = sheets.find((s) => preferred && norm(s.name) === norm(preferred)) ?? sheets[0];

  const shared = all(parseXml(get("xl/sharedStrings.xml") ?? "<sst/>"), "si").map((si) =>
    // rich text runs (<r><t>) are joined; phonetic hints (<rPh>) are ignored
    all(si, "t").filter((t) => (t.parentNode as Element | null)?.localName !== "rPh").map((t) => t.textContent ?? "").join(""),
  );
  const xml = get(sheet.path);
  if (!xml) throw new Error(`Không đọc được trang tính “${sheet.name}”.`);
  const rows: string[][] = [];
  for (const row of all(parseXml(xml), "row")) {
    const r = Number(row.getAttribute("r") ?? rows.length + 1) - 1;
    const out: string[] = [];
    for (const c of all(row, "c")) {
      const t = c.getAttribute("t");
      const v = all(c, "v")[0]?.textContent ?? "";
      const value = t === "s" ? (shared[Number(v)] ?? "") : t === "inlineStr" ? textOf(all(c, "is")[0]) : t === "b" ? (v === "1" ? "TRUE" : "FALSE") : v;
      out[colIndex(c.getAttribute("r") ?? "A")] = value;
    }
    rows[r] = Array.from(out, (x) => x ?? "");
  }
  return { sheet: sheet.name, sheets: sheets.map((s) => s.name), rows: Array.from(rows, (x) => x ?? []) };
}

/** CSV (comma or semicolon, quoted fields, UTF-8 with or without BOM) → rows. */
export function readCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const firstLine = src.split(/\r?\n/, 1)[0] ?? "";
  const sep = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

/** Trigger a download of `blob` as `name`. */
export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

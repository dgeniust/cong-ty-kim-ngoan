/**
 * Bulk product import from Excel (admin → Sản phẩm → "Nhập từ Excel").
 *
 * 1. `buildTemplate()` – the STANDARD file: sheet "Sản phẩm" (one product per row, drop-down lists for the
 *    sector and the category), sheet "Danh mục" (the categories that exist right now) and sheet "Hướng dẫn".
 * 2. `parseImport()` – reads the filled file (.xlsx, or .csv), finds the columns by their header text (column
 *    order may change), and checks every row against the backend rules BEFORE anything is created.
 * 3. `createDrafts()` – creates the valid rows one by one as DRAFTS (`is_published = false`): the admin then adds
 *    photos and the long description and publishes them (bulk "Đăng công khai" in the product list).
 *
 * The rules mirror the backend: name 1–200 chars, slug `^[a-z0-9]+(-[a-z0-9]+)*$` ≤ 220 and unique among ALL
 * products, the category must belong to the chosen sector.
 */
import { browserApi } from "@/lib/api/browser";
import { batchAdminWrites } from "@/lib/api/browser-transport";
import { isApiError } from "@/lib/api/errors";
import { MAX_PER_PAGE } from "@/lib/api/constants";
import { SITE_TYPE_OF } from "@/lib/api/site-map";
import { plainTextToHtml, richTextTooLarge } from "@/lib/rich-text/format";
import type { VerticalId } from "@/lib/verticals";
import type { Category } from "@/types/api";
import { buildXlsx, readCsv, readXlsx } from "./xlsx";

/* ------------------------------ the standard ------------------------------ */

export const IMPORT_SHEET = "Sản phẩm";
export const MAX_IMPORT_ROWS = 500;

export const SECTORS: { id: VerticalId; label: string }[] = [
  { id: "phanbon", label: "Phân bón & thuốc BVTV" },
  { id: "lopxe", label: "Lốp xe" },
  { id: "satthep", label: "Sắt thép" },
];

/** Columns of the standard file. `aliases` = other header texts accepted (accents / case / "*" ignored). */
export const IMPORT_COLUMNS = [
  { key: "sector", header: "Ngành *", aliases: ["nganh", "nganh hang", "chuyen trang", "site"], width: 24, note: "Chọn trong danh sách: Phân bón & thuốc BVTV · Lốp xe · Sắt thép" },
  { key: "category", header: "Danh mục *", aliases: ["danh muc", "nhom", "loai", "category"], width: 34, note: "Chọn trong danh sách (xem trang “Danh mục”). Phải thuộc đúng ngành." },
  { key: "name", header: "Tên sản phẩm *", aliases: ["ten san pham", "ten", "san pham", "name"], width: 36, note: "1–200 ký tự" },
  { key: "short", header: "Mô tả ngắn *", aliases: ["mo ta ngan", "tom tat", "short description"], width: 48, note: "1–2 câu hiện trên thẻ sản phẩm; nên ≤ 160 ký tự" },
  { key: "slug", header: "Đường dẫn (tuỳ chọn)", aliases: ["duong dan", "slug", "url"], width: 30, note: "Để trống: tự tạo từ tên. Chỉ chữ thường không dấu, số, dấu gạch ngang" },
  { key: "long", header: "Mô tả chi tiết (tuỳ chọn)", aliases: ["mo ta chi tiet", "mo ta dai", "mo ta", "long description"], width: 60, note: "Có thể bỏ trống và viết sau trong admin. Mỗi dòng (Alt+Enter) = 1 đoạn" },
] as const;
type ColKey = (typeof IMPORT_COLUMNS)[number]["key"];

/** "Phân bón › NPK" – how a category is written in the file (unique per sector). */
export function categoryLabel(c: Category, all: Category[]): string {
  const parent = c.parent_id !== null ? all.find((x) => x.id === c.parent_id) : undefined;
  return parent ? `${parent.name} › ${c.name}` : c.name;
}

export type ImportCategories = Record<VerticalId, Category[]>;

/** Categories of the three sectors (for the template and the checks). */
export async function loadImportCategories(): Promise<ImportCategories> {
  const [phanbon, lopxe, satthep] = await Promise.all((["phanbon", "lopxe", "satthep"] as const).map((s) => browserApi.categories.list({ site_type: SITE_TYPE_OF[s] })));
  return { phanbon, lopxe, satthep };
}

/** The standard Excel file to fill in. */
export function buildTemplate(categories: ImportCategories): Blob {
  const catRows = SECTORS.flatMap((s) => categories[s.id].map((c) => [s.label, categoryLabel(c, categories[s.id]), c.slug]));
  // An Excel list cannot depend on another cell without named ranges, so the category list holds every sector's
  // categories; the import checks that the chosen one belongs to the sector in column A.
  const lastCat = Math.max(2, catRows.length + 1);
  return buildXlsx([
    {
      name: IMPORT_SHEET,
      header: true,
      widths: IMPORT_COLUMNS.map((c) => c.width),
      rows: [IMPORT_COLUMNS.map((c) => c.header)],
      lists: [
        { range: `A2:A${MAX_IMPORT_ROWS + 1}`, values: SECTORS.map((s) => s.label), prompt: "Ngành của sản phẩm" },
        { range: `B2:B${MAX_IMPORT_ROWS + 1}`, formula: `'Danh mục'!$B$2:$B$${lastCat}`, prompt: "Danh mục phải thuộc đúng ngành ở cột A" },
      ],
    },
    {
      name: "Danh mục",
      header: true,
      widths: [24, 40, 34],
      rows: [["Ngành", "Danh mục (chép đúng chữ này)", "Mã danh mục"], ...catRows],
    },
    {
      name: "Hướng dẫn",
      header: true,
      widths: [28, 90],
      rows: [
        ["Mục", "Hướng dẫn"],
        ["Cách dùng", `Mỗi dòng ở trang “${IMPORT_SHEET}” là 1 sản phẩm (tối đa ${MAX_IMPORT_ROWS} dòng). Không đổi tên trang tính và dòng tiêu đề.`],
        ["Sau khi nhập", "Sản phẩm được tạo ở trạng thái NHÁP (chưa hiện trên website). Vào Admin → Sản phẩm → tab “Nháp” để thêm ảnh, viết mô tả chi tiết, rồi chọn nhiều sản phẩm và bấm “Đăng công khai”."],
        ...IMPORT_COLUMNS.map((c) => [c.header, c.note]),
        ["Ví dụ", "Phân bón & thuốc BVTV | Phân bón › Phân NPK | Phân bón NPK 16-16-8 | Phân hỗn hợp cho lúa, rau màu giai đoạn nuôi cây. | (trống) | (trống)"],
        ["Ảnh", "Chưa nhập ảnh từ Excel được – thêm ảnh cho từng sản phẩm trong admin (kéo thả nhiều ảnh một lần)."],
        ["Danh mục chưa có", "Tạo danh mục trước ở Admin → Danh mục, rồi tải lại file mẫu để có danh sách mới."],
      ],
    },
  ]);
}

/* ------------------------------- checking ------------------------------- */

export type ImportRow = {
  /** Row number in the file (as Excel shows it). */
  line: number;
  sector?: VerticalId;
  sectorText: string;
  categoryText: string;
  category?: Category;
  name: string;
  short: string;
  slug: string;
  long: string;
  errors: string[];
  warnings: string[];
};

const fold = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[*()]/g, " ").replace(/[›>/|]/g, " ").replace(/\s+/g, " ").trim();

export function slugify(s: string) {
  return fold(s).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 200);
}
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Every product slug that exists (all sectors, drafts included) – slugs are unique across the whole catalog. */
async function existingSlugs(): Promise<Set<string>> {
  const out = new Set<string>();
  for (let page = 1; page <= 30; page++) {
    // admin list: drafts included (the public list has published products only)
    const res = await browserApi.products.adminList({ page, per_page: MAX_PER_PAGE });
    for (const p of res.items) out.add(p.slug);
    if (page >= res.pages) break;
  }
  return out;
}

/**
 * Read and check a filled file. Throws an Error (Vietnamese message) when the file itself is unusable
 * (wrong format, missing required columns, too many rows); row problems are returned per row.
 */
export async function parseImport(file: File, categories: ImportCategories): Promise<{ rows: ImportRow[]; sheet: string }> {
  const isCsv = /\.csv$/i.test(file.name) || file.type === "text/csv";
  const { rows: raw, sheet } = isCsv ? { rows: readCsv(await file.text()), sheet: "CSV" } : readXlsx(new Uint8Array(await file.arrayBuffer()), IMPORT_SHEET);

  // header = first row that names at least the required columns
  const headerIndex = raw.findIndex((r) => r && r.some((c) => fold(c ?? "").startsWith("ten")));
  if (headerIndex < 0) throw new Error(`Không thấy dòng tiêu đề (Ngành, Danh mục, Tên sản phẩm…) trong trang “${sheet}”. Hãy dùng file mẫu.`);
  const header = raw[headerIndex].map((h) => fold(h ?? ""));
  // exact header text first, then aliases ("mo ta" alone must not grab the "Mô tả ngắn" column), never twice
  const col: Partial<Record<ColKey, number>> = {};
  const used = new Set<number>();
  const claim = (match: (h: string, c: (typeof IMPORT_COLUMNS)[number]) => boolean) => {
    for (const c of IMPORT_COLUMNS) {
      if (col[c.key] !== undefined) continue;
      const i = header.findIndex((h, idx) => h && !used.has(idx) && match(h, c));
      if (i >= 0) {
        col[c.key] = i;
        used.add(i);
      }
    }
  };
  claim((h, c) => h === fold(c.header));
  claim((h, c) => c.aliases.some((a) => h === a));
  claim((h, c) => c.aliases.some((a) => h.startsWith(a)));
  const missing = IMPORT_COLUMNS.filter((c) => c.header.includes("*") && col[c.key] === undefined).map((c) => c.header.replace(" *", ""));
  if (missing.length) throw new Error(`File thiếu cột: ${missing.join(", ")}. Hãy dùng file mẫu.`);

  const cell = (r: string[], k: ColKey) => (col[k] !== undefined ? (r[col[k]!] ?? "") : "").replace(/\r\n?/g, "\n").trim();
  const body = raw.slice(headerIndex + 1).map((r, i) => ({ r: r ?? [], line: headerIndex + 2 + i })).filter(({ r }) => r.some((c) => (c ?? "").trim()));
  if (!body.length) throw new Error("File chưa có dòng sản phẩm nào.");
  if (body.length > MAX_IMPORT_ROWS) throw new Error(`File có ${body.length} dòng – tối đa ${MAX_IMPORT_ROWS} dòng mỗi lần. Hãy chia thành nhiều file.`);

  const taken = await existingSlugs();
  const inFile = new Map<string, number>();
  const rows: ImportRow[] = body.map(({ r, line }) => {
    const row: ImportRow = { line, sectorText: cell(r, "sector"), categoryText: cell(r, "category"), name: cell(r, "name").replace(/\s+/g, " "), short: cell(r, "short"), slug: cell(r, "slug").toLowerCase(), long: cell(r, "long"), errors: [], warnings: [] };

    const s = fold(row.sectorText);
    row.sector = SECTORS.find((x) => fold(x.label) === s || x.id === s || (s && fold(x.label).startsWith(s)))?.id;
    if (!row.sectorText) row.errors.push("Thiếu ngành");
    else if (!row.sector) row.errors.push(`Ngành “${row.sectorText}” không đúng – chọn Phân bón & thuốc BVTV, Lốp xe hoặc Sắt thép`);

    if (!row.categoryText) row.errors.push("Thiếu danh mục");
    else if (row.sector) {
      const list = categories[row.sector];
      const want = fold(row.categoryText);
      const byLabel = list.filter((c) => fold(categoryLabel(c, list)) === want || c.slug === row.categoryText.trim().toLowerCase());
      const byName = byLabel.length ? byLabel : list.filter((c) => fold(c.name) === want);
      if (byName.length === 1) row.category = byName[0];
      else if (byName.length > 1) row.errors.push(`Có nhiều danh mục tên “${row.categoryText}” – chọn đúng dòng trong danh sách (dạng “Nhóm › Danh mục”)`);
      else {
        const other = SECTORS.find((x) => x.id !== row.sector && categories[x.id].some((c) => fold(categoryLabel(c, categories[x.id])) === want || fold(c.name) === want));
        row.errors.push(other ? `Danh mục “${row.categoryText}” thuộc ngành ${other.label}, không phải ngành đã chọn` : `Danh mục “${row.categoryText}” chưa có – tạo ở Admin → Danh mục trước`);
      }
    }

    if (!row.name) row.errors.push("Thiếu tên sản phẩm");
    else if (row.name.length > 200) row.errors.push(`Tên dài ${row.name.length} ký tự (tối đa 200)`);

    if (!row.short) row.errors.push("Thiếu mô tả ngắn");
    else if (row.short.length > 160) row.warnings.push(`Mô tả ngắn ${row.short.length} ký tự – thẻ sản phẩm chỉ hiện ~2 dòng`);

    if (!row.slug) row.slug = slugify(row.name);
    if (!row.slug) row.errors.push("Không tạo được đường dẫn – thêm chữ cái hoặc số vào tên");
    else if (!SLUG.test(row.slug) || row.slug.length > 220) row.errors.push(`Đường dẫn “${row.slug}” sai: chỉ chữ thường không dấu, số và dấu gạch ngang (gợi ý: ${slugify(row.slug)})`);
    else if (taken.has(row.slug)) row.errors.push(`Đường dẫn “${row.slug}” đã có sản phẩm khác dùng – đổi tên hoặc điền đường dẫn khác`);
    else if (inFile.has(row.slug)) row.errors.push(`Trùng đường dẫn với dòng ${inFile.get(row.slug)} trong file`);
    if (row.slug) inFile.set(row.slug, inFile.get(row.slug) ?? line);

    if (row.long) {
      const tooLarge = richTextTooLarge(plainTextToHtml(row.long));
      if (tooLarge) row.errors.push(`Mô tả chi tiết: ${tooLarge}`);
    }
    return row;
  });
  return { rows, sheet };
}

/* -------------------------------- creating -------------------------------- */

export type CreateOutcome = { line: number; name: string; ok: boolean; error?: string; sector?: VerticalId };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Create the valid rows as DRAFTS, one by one (the backend has no bulk create). A rate-limit answer (429) waits
 * and retries; other errors are reported for that row and the import continues.
 */
export async function createDrafts(rows: ImportRow[], onProgress: (done: number, total: number) => void): Promise<CreateOutcome[]> {
  const valid = rows.filter((r) => !r.errors.length && r.sector && r.category);
  const out: CreateOutcome[] = [];
  await batchAdminWrites(async () => {
    for (const [i, r] of valid.entries()) {
      for (let attempt = 0; ; attempt++) {
        try {
          await browserApi.products.create({
            site_type: SITE_TYPE_OF[r.sector!],
            name: r.name,
            slug: r.slug,
            category_id: r.category!.id,
            short_description: r.short,
            long_description: r.long ? plainTextToHtml(r.long) : "",
            is_published: false,
          });
          out.push({ line: r.line, name: r.name, ok: true, sector: r.sector });
          break;
        } catch (e) {
          if (isApiError(e) && e.status === 429 && attempt < 3) {
            await sleep(20_000); // 100 requests / minute per endpoint
            continue;
          }
          if (isApiError(e) && e.status === 401) throw e; // signed out: stop the whole import
          out.push({ line: r.line, name: r.name, ok: false, error: isApiError(e) ? e.message : "Mất kết nối – chưa tạo được", sector: r.sector });
          break;
        }
      }
      onProgress(i + 1, valid.length);
    }
  });
  return out;
}

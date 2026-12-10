/**
 * Product list filters shared by the public listings (/phanbon/san-pham, /phanbon/danh-muc/…, /lopxe|satthep/san-pham)
 * – isomorphic (used by the server pages and the client toolbar).
 *
 * URL params (Vietnamese, stable for SEO and sharing):
 *   nhan=<flag>          label filter → backend `flag` (contains, case-insensitive)
 *   sap-xep=<key>        sort field  → backend `sort_by` (cap-nhat=updated_at, ngay-dang=created_at, ten=name)
 *   thu-tu=giam|tang     direction   → backend `order` (desc|asc)
 * Old links keep working: sap-xep=moi-nhat|ten-az|ten-za|noi-bat map to the new pair.
 */
import type { ProductSortBy, SortOrder } from "@/types/api";

export type SortKey = "cap-nhat" | "ngay-dang" | "ten";
export type OrderKey = "giam" | "tang";

/** Sort fields offered to visitors (`id` is technical and only offered in the admin). */
export const SORT_FIELDS: { key: SortKey; sortBy: ProductSortBy; label: string; desc: string; asc: string }[] = [
  { key: "cap-nhat", sortBy: "updated_at", label: "Mới cập nhật", desc: "Mới → cũ", asc: "Cũ → mới" },
  { key: "ngay-dang", sortBy: "created_at", label: "Ngày đăng", desc: "Mới → cũ", asc: "Cũ → mới" },
  { key: "ten", sortBy: "name", label: "Tên sản phẩm", desc: "Z → A", asc: "A → Z" },
];

export const DEFAULT_SORT: SortKey = "cap-nhat";
/** Default direction per field: newest first for dates, A → Z for names. */
export const defaultOrder = (sort: SortKey): OrderKey => (sort === "ten" ? "tang" : "giam");

/** Backend flag max length (FRONTEND_API_INTEGRATION.md §13). */
export const FLAG_MAX = 100;

export interface ProductFilter {
  /** Label filter, already trimmed; `undefined` = every label. */
  flag?: string;
  sort: SortKey;
  order: OrderKey;
}

const LEGACY: Record<string, [SortKey, OrderKey]> = {
  "moi-nhat": ["ngay-dang", "giam"],
  "ten-az": ["ten", "tang"],
  "ten-za": ["ten", "giam"],
  "noi-bat": ["cap-nhat", "giam"],
};

/** URL params → a valid filter (unknown values fall back to the defaults). */
export function parseProductFilter(sp: { nhan?: string; "sap-xep"?: string; "thu-tu"?: string }): ProductFilter {
  const flag = sp.nhan?.trim().slice(0, FLAG_MAX) || undefined;
  const legacy = sp["sap-xep"] ? LEGACY[sp["sap-xep"]] : undefined;
  const sort = legacy?.[0] ?? (SORT_FIELDS.some((f) => f.key === sp["sap-xep"]) ? (sp["sap-xep"] as SortKey) : DEFAULT_SORT);
  const order = sp["thu-tu"] === "tang" || sp["thu-tu"] === "giam" ? sp["thu-tu"] : (legacy?.[1] ?? defaultOrder(sort));
  return { flag, sort, order };
}

/** Filter → backend query fields. */
export function toBackendSort(f: ProductFilter): { sort_by: ProductSortBy; order: SortOrder } {
  return { sort_by: SORT_FIELDS.find((s) => s.key === f.sort)!.sortBy, order: f.order === "tang" ? "asc" : "desc" };
}

/** Filter → URL params (defaults omitted so the canonical URL stays short). */
export function filterParams(f: ProductFilter): Record<string, string> {
  const out: Record<string, string> = {};
  if (f.flag) out.nhan = f.flag;
  if (f.sort !== DEFAULT_SORT) out["sap-xep"] = f.sort;
  if (f.order !== defaultOrder(f.sort)) out["thu-tu"] = f.order;
  return out;
}

/** `true` when something differs from the default list (shows "Xoá bộ lọc"). */
export const isFiltered = (f: ProductFilter) => !!f.flag || f.sort !== DEFAULT_SORT || f.order !== defaultOrder(f.sort);

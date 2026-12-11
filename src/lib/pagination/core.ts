/**
 * Pagination core – isomorphic (server pages, client hook, the Pagination component).
 *
 * Every paged list in the app uses the BACKEND page envelope `Paginated<T>` = `{ items, page, per_page, total, pages }`
 * (types/api/common.types.ts). Lists ask a page SOURCE for one page and render it; they never slice arrays themselves.
 *
 * Sources:
 *  - backend: `GET /api/v1/products?page=&per_page=…` returns the envelope directly;
 *  - `localPage`: builds the same envelope from a list already in memory, only where the backend cannot filter
 *    what a list needs (a category WITH sub-categories: `category_id` does not include children – see
 *    lib/products/paging.server.ts; news sections). Swapping the source does not change any list or component.
 */
import type { Paginated } from "@/types/api";

export type Page<T> = Paginated<T>;

/** Page sizes agreed with the client. */
export const PER_PAGE = {
  /** Public product grids: 12 = full rows at every width (4×3 desktop, 3×4 tablet, 2×6 phone). */
  catalog: 12,
  /** Admin product table. */
  admin: 15,
} as const;

/** Backend limit of `per_page`. */
export const MAX_PER_PAGE = 100;

/** `?page=` (any input) → a page number ≥ 1. The upper bound is applied once `pages` is known (`clampPage`). */
export function readPage(raw: unknown): number {
  const n = Math.floor(Number(Array.isArray(raw) ? raw[0] : raw));
  return Number.isFinite(n) && n >= 1 ? n : 1;
}

/** Page number kept inside 1…pages (`pages` 0 = empty list → 1). */
export const clampPage = (page: number, pages: number) => Math.min(Math.max(1, page), Math.max(1, pages));

/** `pages` for a total (always ≥ 1, like the backend for an empty list it is 0 → we show 1). */
export const pageCount = (total: number, perPage: number) => Math.max(1, Math.ceil(total / perPage));

/**
 * Page numbers to show, with `"gap"` for skipped ranges: first, last, current ± `siblings`.
 * 1 2 3 4 5 · 1 … 4 5 6 … 12 · 1 2 3 … 12. A gap is never used to hide a single page.
 */
export function pageWindow(page: number, pages: number, siblings = 1): (number | "gap")[] {
  const total = Math.max(1, pages);
  const slots = siblings * 2 + 5; // first + last + current + siblings + 2 gaps
  if (total <= slots) return Array.from({ length: total }, (_, i) => i + 1);
  const current = clampPage(page, total);
  let start = Math.max(2, Math.min(current - siblings, total - siblings * 2 - 2));
  let end = Math.min(total - 1, Math.max(current + siblings, siblings * 2 + 3));
  if (start === 3) start = 2; // "1 … 3" would hide one page: show it instead
  if (end === total - 2) end = total - 1;
  const out: (number | "gap")[] = [1];
  if (start > 2) out.push("gap");
  for (let p = start; p <= end; p++) out.push(p);
  if (end < total - 1) out.push("gap");
  out.push(total);
  return out;
}

/** "Hiển thị 21–40 / 57" bounds of a page (0–0 when empty). */
export function pageRange(p: Pick<Page<unknown>, "page" | "per_page" | "total">) {
  if (!p.total) return { from: 0, to: 0 };
  const from = (p.page - 1) * p.per_page + 1;
  return { from, to: Math.min(p.total, from + p.per_page - 1) };
}

/**
 * TEMPORARY source: one page of an in-memory list in the backend envelope. The page is clamped like the
 * backend's last page would be reached by the UI (an out-of-range `?page=` shows the last page, not an empty one).
 */
export function localPage<T>(list: readonly T[], page: number, perPage: number): Page<T> {
  const pages = pageCount(list.length, perPage);
  const current = clampPage(page, pages);
  return { items: list.slice((current - 1) * perPage, current * perPage), page: current, per_page: perPage, total: list.length, pages };
}

/** Same page with its items mapped (map AFTER paging so only the visible rows are converted). */
export const mapPage = <T, U>(p: Page<T>, fn: (item: T) => U): Page<U> => ({ ...p, items: p.items.map(fn) });

/** `basePath?params&page=n` – `page` omitted on page 1 so page 1 keeps one canonical URL. */
export function pageHref(basePath: string, params: Record<string, string | undefined>, page: number): string {
  const sp = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => !!e[1] && e[0] !== "page"));
  if (page > 1) sp.set("page", String(page));
  const qs = sp.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

/**
 * Search-as-you-type for the header search box (browser only).
 *
 * The browser asks the backend directly – `GET /api/v1/products?name=…` and `GET /api/v1/news?title=…` – so each
 * visitor uses their own rate-limit quota (100 requests/min/IP) instead of sharing the website server's.
 * Kept small on purpose (plain `fetch`, no API client) because it ships with every public page.
 *
 * Cost control (the box calls this while the visitor types):
 *  - the caller debounces (≈250 ms) and needs ≥ 2 characters;
 *  - a newer query aborts the older request (`signal`);
 *  - answers are remembered for the page's lifetime (same text → no request);
 *  - only a handful of items per list (`per_page`), and only the fields the box shows are kept.
 */
import { API_PREFIX } from "@/lib/api/constants";
import { flagNameOf } from "@/lib/products/flag";
import type { ProductFlagValue } from "@/types/api";
import { toMediaUrl } from "@/lib/media/url";

export type SearchScope = "phanbon" | "lopxe" | "satthep" | "all";
export type LiveHit = { key: string; title: string; href: string; image?: string; meta?: string };
export type LiveResult = { products: LiveHit[]; news: LiveHit[]; productTotal: number; newsTotal: number };

const ORIGIN = (process.env.NEXT_PUBLIC_API_ORIGIN ?? "").replace(/\/+$/, "");
/** backend site_type ↔ website section (lib/api/site-map.ts) */
const SITE_TYPE = { phanbon: 1, satthep: 2, lopxe: 3 } as const;
const SITE_OF: Record<number, Exclude<SearchScope, "all">> = { 1: "phanbon", 2: "satthep", 3: "lopxe" };
const SITE_LABEL: Record<Exclude<SearchScope, "all">, string> = { phanbon: "Phân bón", lopxe: "Lốp xe", satthep: "Sắt thép" };
const PRODUCTS = 6;
const NEWS = 3;

type Page<T> = { items: T[]; total: number };
type ProductItem = { id: number; slug: string; name: string; site_type: number; is_published?: boolean; images?: string[]; flag?: ProductFlagValue; flag_id?: number | null; category?: { name: string } | null };
type NewsItem = { id: number; slug: string; title: string; site_type: number; thumbnail?: string | null; published_at?: string | null };

const memo = new Map<string, LiveResult>();

async function get<T>(path: string, params: Record<string, string | number | undefined>, signal: AbortSignal): Promise<Page<T>> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") qs.set(k, String(v));
  const res = await fetch(`${ORIGIN}${API_PREFIX}${path}?${qs}`, { signal, headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = (await res.json()) as Page<T> | { data: Page<T> };
  return "data" in body ? body.data : body;
}

/**
 * Products (name contains) and news (title contains) for a site, or for all three sites (`"all"`, hub).
 * Input: the text (trimmed by the caller), the scope, an abort signal. Output: the hits with links; drafts removed.
 * Throws on network/HTTP errors (and `AbortError` when cancelled).
 */
export async function liveSearch(q: string, scope: SearchScope, signal: AbortSignal): Promise<LiveResult> {
  const text = q.toLocaleLowerCase("vi");
  const memoKey = `${scope}|${text}`;
  const known = memo.get(memoKey);
  if (known) return known;
  const site_type = scope === "all" ? undefined : SITE_TYPE[scope];
  const [p, n] = await Promise.all([
    get<ProductItem>("/products", { name: text, site_type, per_page: PRODUCTS, sort_by: "updated_at", order: "desc" }, signal),
    get<NewsItem>("/news", { title: text, site_type, per_page: NEWS, sort_by: "published_at", order: "desc" }, signal),
  ]);
  const products = p.items
    .filter((i) => i.is_published !== false && SITE_OF[i.site_type])
    .map((i) => {
      const site = SITE_OF[i.site_type];
      return {
        key: `p${i.id}`,
        title: i.name,
        href: `/${site}/san-pham/${i.slug}`,
        image: i.images?.[0] ? toMediaUrl(i.images[0]) : undefined,
        meta: [scope === "all" ? SITE_LABEL[site] : "", i.category?.name ?? "", flagNameOf(i) ?? ""].filter(Boolean).join(" · "),
      };
    });
  const news = n.items
    .filter((i) => SITE_OF[i.site_type])
    .map((i) => ({
      key: `n${i.id}`,
      title: i.title,
      href: `/${SITE_OF[i.site_type]}/tin-tuc/${i.slug}`,
      image: i.thumbnail ? toMediaUrl(i.thumbnail) : undefined,
      meta: [scope === "all" ? SITE_LABEL[SITE_OF[i.site_type]] : "", i.published_at ? new Date(i.published_at).toLocaleDateString("vi-VN") : ""].filter(Boolean).join(" · "),
    }));
  const result = { products, news, productTotal: p.total, newsTotal: n.total };
  memo.set(memoKey, result);
  return result;
}

import "server-only";
import { cache } from "react";
import type { CatalogProduct } from "@/types/catalog";
import type { Product } from "@/types/phanbon";
import type { CatalogSite } from "@/lib/verticals";
import { MAX_PER_PAGE } from "@/lib/api/constants";
import { SITE_OF_TYPE, SITE_TYPE_OF } from "@/lib/api/site-map";
import { serverApi } from "@/lib/api/server";
import { isPublished, toCatalogProduct, toFertilizerProduct } from "@/lib/backend/catalog.server";
import { getCatalogProducts, getFertilizerProducts } from "@/lib/products/server";
import { getLocalArticles, getPublishedArticles } from "@/lib/articles/server";
import { toArticle, type BeArticle } from "@/lib/backend/news.server";
import { toMediaUrl } from "@/lib/media/url";
import type { ArticleSite } from "@/lib/articles/schema";
import type { ArticleSection } from "@/types/phanbon";
import { isHiddenHref } from "@/constants/hidden-pages";
import { getNews, toNewsItem } from "@/lib/data/news";
import type { NewsItem } from "@/types/catalog";
import type { VerticalId } from "@/lib/verticals";
import { normalize, wordMatcher } from "./text";

/**
 * Search, done by the BACKEND:
 *  - products: `GET /api/v1/products?name=…&site_type=…&page=…&per_page=…`
 *  - news:     `GET /api/v1/news?title=…&site_type=…&page=…&per_page=…`
 * Only the requested page travels (no full list loaded into the page), and each (query, page) answer is kept
 * in the Next.js data cache with the `products` / `news` tags, so a repeated search costs no backend call and an
 * admin save refreshes it at once (lib/api/cache.ts).
 *
 * The backend matches "name/title CONTAINS the text", case-insensitive, but NOT accent-insensitive and not word by
 * word ("phan bon" or "NPK cà phê" find nothing). Only when the backend finds NOTHING, we fall back to an
 * accent-insensitive, word-by-word match on the already cached public lists (no extra backend call in practice) and
 * flag the result as `approximate`, so visitors who type without accents still get results.
 * Set {@link ACCENT_FALLBACK} to `false` to show backend results only.
 */
const ACCENT_FALLBACK = true;

export const PRODUCT_PAGE_SIZE = 24;
export const ARTICLE_PAGE_SIZE = 12;

export type SearchResult<T> = {
  items: T[];
  /** Total matches (all pages). */
  total: number;
  page: number;
  pages: number;
  /** `true` when the backend found nothing and these are accent-insensitive "close" matches. */
  approximate: boolean;
};

const empty = <T>(page = 1): SearchResult<T> => ({ items: [], total: 0, page, pages: 0, approximate: false });

/**
 * The backend is case-insensitive, so the cache key is lowercased: "NPK" and "npk" share one cached answer.
 * (`toLocaleLowerCase("vi")` keeps Vietnamese letters intact.)
 */
const key = (q: string) => q.toLocaleLowerCase("vi");

/** Slice an in-memory list into one page (fallback path). */
function pageOf<T>(all: T[], page: number, size: number, approximate: boolean): SearchResult<T> {
  const pages = Math.ceil(all.length / size);
  const p = Math.min(Math.max(1, page), Math.max(1, pages));
  return { items: all.slice((p - 1) * size, p * size), total: all.length, page: p, pages, approximate: approximate && all.length > 0 };
}

/* -------------------------------- products -------------------------------- */

/** One backend page of product name matches (drafts removed: the public API also returns them). */
const productPage = cache(async (site: "phanbon" | CatalogSite, q: string, page: number, perPage: number, categoryId?: number) => {
  const res = await serverApi.products.list({
    name: key(q),
    site_type: SITE_TYPE_OF[site],
    category_id: categoryId,
    page,
    per_page: perPage,
    sort_by: "updated_at",
    order: "desc",
  });
  const items = res.items.filter(isPublished);
  // `total` counts drafts too; when everything fits on one page the exact count is known
  const total = res.pages <= 1 ? items.length : Math.max(items.length, res.total - (res.items.length - items.length));
  return { items, total, pages: res.pages, page: res.page };
});

/**
 * Fertilizer products whose name contains `q` (backend), one page of {@link PRODUCT_PAGE_SIZE}.
 * Input: the cleaned query (lib/search/text.ts `cleanQuery`) and the 1-based page.
 */
export async function searchFertilizerProducts(q: string, page = 1, perPage = PRODUCT_PAGE_SIZE): Promise<SearchResult<Product>> {
  if (!q) return empty(page);
  const res = await productPage("phanbon", q, page, perPage);
  if (res.total > 0 || !ACCENT_FALLBACK) return { items: res.items.map(toFertilizerProduct), total: res.total, page: res.page, pages: res.pages, approximate: false };
  const match = wordMatcher(q);
  const all = (await getFertilizerProducts()).filter((p) => match([p.name, p.shortDescription, p.categoryName, p.flag ?? "", ...p.crops].join(" ")));
  return pageOf(all, page, perPage, true);
}

/**
 * Every tyre/steel product whose name contains `q` (backend), for the sector product page which filters further
 * by category tree and brand and shows everything on one page. At most 3 backend pages (300 matches).
 */
export async function searchCatalogProducts(site: CatalogSite, q: string): Promise<{ items: CatalogProduct[]; approximate: boolean }> {
  if (!q) return { items: [], approximate: false };
  const first = await productPage(site, q, 1, MAX_PER_PAGE);
  const rest = await Promise.all(Array.from({ length: Math.min(first.pages, 3) - 1 }, (_, i) => productPage(site, q, i + 2, MAX_PER_PAGE)));
  const found = [first, ...rest].flatMap((r) => r.items);
  if (found.length || !ACCENT_FALLBACK) return { items: found.map((p) => toCatalogProduct(site, p)), approximate: false };
  const match = wordMatcher(q);
  const close = (await getCatalogProducts(site)).filter((p) => match(`${p.name} ${p.brand} ${p.keySpec}`));
  return { items: close, approximate: close.length > 0 };
}

/* --------------------------------- articles -------------------------------- */

/**
 * Articles whose title contains `q`: backend news (paged) plus the site's own local articles (Giới thiệu…,
 * a handful stored in the content store, matched here – they are not in the news API) on the first page.
 */
export async function searchArticles(site: ArticleSite, q: string, page = 1, perPage = ARTICLE_PAGE_SIZE, section?: ArticleSection): Promise<SearchResult<BeArticle>> {
  // local sections only when asked for and still shown on the website (not "Dịch vụ"/"Giới thiệu" while hidden/removed)
  const visible = (s: ArticleSection) => (!section || s === section) && !isHiddenHref(`/${site}/${s}`);
  if (!q) return empty(page);
  const [res, local] = await Promise.all([
    serverApi.news.list({ title: key(q), site_type: SITE_TYPE_OF[site], page, per_page: perPage, sort_by: "published_at", order: "desc" }),
    getLocalArticles(site),
  ]);
  const needle = normalize(q);
  const localHits = local.filter((a) => !a.draft && visible(a.section) && normalize(a.title).includes(needle)) as BeArticle[];
  const news = res.items.map((n) => {
    const a = toArticle(site, n);
    return { ...a, cover: toMediaUrl(a.cover) };
  });
  const total = res.total + localHits.length;
  if (total > 0 || !ACCENT_FALLBACK) {
    return { items: page === 1 ? [...news, ...localHits] : news, total, page: res.page, pages: Math.max(res.pages, localHits.length ? 1 : 0), approximate: false };
  }
  // fallback: accent-insensitive word match on the cached published list
  const match = wordMatcher(q);
  const all = (await getPublishedArticles(site)).filter((a) => visible(a.section) && match([a.title, a.excerpt, ...(a.tags ?? [])].join(" ")));
  return pageOf(all, page, perPage, true);
}

/**
 * News whose title contains `q` (backend `GET /api/v1/news?title=…`), for the news list pages of the tyre/steel sites
 * (`site`) and of the hub (all sites). At most 100 matches, newest first; the accent-insensitive fallback as above.
 */
export async function searchNewsItems(q: string, site?: VerticalId): Promise<{ items: NewsItem[]; approximate: boolean }> {
  if (!q) return { items: [], approximate: false };
  const res = await serverApi.news.list({ title: key(q), site_type: site ? SITE_TYPE_OF[site] : undefined, per_page: MAX_PER_PAGE, sort_by: "published_at", order: "desc" });
  const items = res.items.flatMap((n) => {
    const s = SITE_OF_TYPE[n.site_type];
    if (!s) return [];
    const a = toArticle(s, n);
    return [toNewsItem({ ...a, cover: toMediaUrl(a.cover) })];
  });
  if (items.length || !ACCENT_FALLBACK) return { items, approximate: false };
  const match = wordMatcher(q);
  const close = (await getNews({ site })).filter((n) => match(`${n.title} ${n.excerpt} ${(n.tags ?? []).join(" ")}`));
  return { items: close, approximate: close.length > 0 };
}

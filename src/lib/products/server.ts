import "server-only";
import { cache } from "react";
import type { CatalogProduct } from "@/types/catalog";
import type { Product } from "@/types/phanbon";
import type { CatalogSite } from "@/lib/verticals";
import { fetchAllProducts, fetchCategories, fetchFlagCatalog, fetchProduct, fetchProductsBy, isPublished, toCatalogProduct, toFertilizerProduct } from "@/lib/backend/catalog.server";
import { flagKey } from "./flag";
import { serverApi } from "@/lib/api/server";
import { SITE_TYPE_OF } from "@/lib/api/site-map";
import { logger } from "@/lib/logger";
import type { ProductListItem } from "@/types/api";

const log = logger("Sản phẩm");
import { toBackendSort, type ProductFilter } from "./filters";

/**
 * Product access for the three sector sites — backend only (`GET /api/v1/products`, `/products/{slug}`).
 * No sample data and no local fallback: an empty backend shows empty lists, a failing backend shows the
 * error page. Fields the backend does not model yet are empty (UI commented out, see docs/BE-GAPS-CHECKLIST.md).
 *
 * DRAFTS: the backend's public API also returns draft products (`is_published: false`) and has no filter, so
 * every PUBLIC getter here drops them (lists, detail → 404, sitemap, related, search, counts). The admin uses the
 * `getAdmin…` variants, which keep drafts.
 */
export type ProductSite = "phanbon" | CatalogSite;

/** Every PUBLISHED fertilizer product. List items have no long description (the detail page loads it). */
export const getFertilizerProducts = cache(async (): Promise<Product[]> => (await fetchAllProducts("phanbon")).filter(isPublished).map(toFertilizerProduct));


/** One fertilizer product with its full description, `undefined` on 404. */
export const getFertilizerProduct = cache(async (slug: string): Promise<Product | undefined> => {
  const be = await fetchProduct("phanbon", slug);
  return be && isPublished(be) ? toFertilizerProduct(be) : undefined; // a draft is a 404 for visitors
});

/** All PUBLISHED products of a tyre/steel site from the backend, mapped to the view model. */
export const getCatalogProducts = cache(async (site: CatalogSite): Promise<CatalogProduct[]> =>
  (await fetchAllProducts(site)).filter(isPublished).map((p) => toCatalogProduct(site, p)),
);


/** One tyre/steel product with its full description, `undefined` on 404. */
export const getCatalogProduct = cache(async (site: CatalogSite, slug: string): Promise<CatalogProduct | undefined> => {
  const be = await fetchProduct(site, slug);
  return be && isPublished(be) ? toCatalogProduct(site, be) : undefined; // a draft is a 404 for visitors
});

/* ------------------------------ filtered lists ------------------------------ */

/** PUBLISHED tyre/steel products matching a listing filter (full list, for brand filter / close matches); `name` = backend name search (`?name=`) combined with the filter. */
export async function queryCatalogProducts(site: CatalogSite, filter: ProductFilter, name?: string): Promise<CatalogProduct[]> {
  return (await fetchProductsBy(site, { flag: filter.flag, name, ...toBackendSort(filter) })).filter(isPublished).map((p) => toCatalogProduct(site, p));
}

/**
 * Label catalog of a site for the label filter chips (`GET /api/v1/product-flags?site_type=`), one request,
 * sorted by name. Replaces the old way (reading EVERY product just to collect and count their labels).
 */
export const getFlagOptions = cache(async (site: ProductSite): Promise<{ id: number; flag: string }[]> =>
  (await fetchFlagCatalog(site)).map((f) => ({ id: f.id, flag: f.name })),
);

/**
 * `?nhan=<label name>` → backend query: `flag_id` when the name is a label of the site's catalog (exact filter),
 * otherwise `flag` = "name contains" (old shared links keep working). `{}` without a label.
 */
export async function flagQuery(site: ProductSite, name: string | undefined): Promise<{ flag_id?: number; flag?: string }> {
  if (!name) return {};
  const key = flagKey(name);
  const hit = (await fetchFlagCatalog(site)).find((f) => flagKey(f.name) === key);
  return hit ? { flag_id: hit.id } : { flag: name };
}

/* ------------------------------ suggestions ------------------------------ */

const SUGGESTION_POOL = 8;

/**
 * Candidates for "Sản phẩm liên quan" on a product page: the latest products of the same category + the latest of
 * the site (2 small requests, `per_page` 8, cached) instead of reading EVERY product of the site on each product
 * view. `pickSuggestions` then orders them (same category first). Suggestions are optional: on any backend error the
 * page renders without them instead of failing.
 */
async function suggestionPool(site: ProductSite, categorySlug: string): Promise<ProductListItem[]> {
  try {
    const siteType = SITE_TYPE_OF[site];
    const categoryId = (await fetchCategories(site)).find((c) => c.slug === categorySlug)?.id;
    const base = { site_type: siteType, per_page: SUGGESTION_POOL, sort_by: "updated_at" as const, order: "desc" as const };
    const [same, latest] = await Promise.all([categoryId ? serverApi.products.list({ ...base, category_id: categoryId }) : Promise.resolve({ items: [] as ProductListItem[] }), serverApi.products.list(base)]);
    const seen = new Set<number>();
    return [...same.items, ...latest.items].filter((p) => isPublished(p) && !seen.has(p.id) && !!seen.add(p.id));
  } catch (error) {
    log.warn("Không tải được sản phẩm liên quan – trang hiện không có mục này", { site, error: error instanceof Error ? error.message : String(error) });
    return [];
  }
}

/** Suggestion candidates of a fertilizer product page. */
export const getFertilizerSuggestionPool = cache(async (categorySlug: string): Promise<Product[]> => (await suggestionPool("phanbon", categorySlug)).map(toFertilizerProduct));

/** Suggestion candidates of a tyre/steel product page. */
export const getCatalogSuggestionPool = cache(async (site: CatalogSite, categorySlug: string): Promise<CatalogProduct[]> =>
  (await suggestionPool(site, categorySlug)).map((p) => toCatalogProduct(site, p)),
);

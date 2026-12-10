import "server-only";
import { cache } from "react";
import type { CatalogProduct } from "@/types/catalog";
import type { Product } from "@/types/phanbon";
import type { CatalogSite } from "@/lib/verticals";
import { fetchAllProducts, fetchProduct, fetchProductsBy, isPublished, toCatalogProduct, toFertilizerProduct } from "@/lib/backend/catalog.server";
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

/** Admin: every fertilizer product, drafts included (`published: false`). */
export const getAdminFertilizerProducts = cache(async (): Promise<Product[]> => (await fetchAllProducts("phanbon")).map(toFertilizerProduct));

/** One fertilizer product with its full description, `undefined` on 404. */
export const getFertilizerProduct = cache(async (slug: string): Promise<Product | undefined> => {
  const be = await fetchProduct("phanbon", slug);
  return be && isPublished(be) ? toFertilizerProduct(be) : undefined; // a draft is a 404 for visitors
});

/** All PUBLISHED products of a tyre/steel site from the backend, mapped to the view model. */
export const getCatalogProducts = cache(async (site: CatalogSite): Promise<CatalogProduct[]> =>
  (await fetchAllProducts(site)).filter(isPublished).map((p) => toCatalogProduct(site, p)),
);

/** Admin: every product of a tyre/steel site, drafts included. */
export const getAdminCatalogProducts = cache(async (site: CatalogSite): Promise<CatalogProduct[]> => (await fetchAllProducts(site)).map((p) => toCatalogProduct(site, p)));

/** One tyre/steel product with its full description, `undefined` on 404. */
export const getCatalogProduct = cache(async (site: CatalogSite, slug: string): Promise<CatalogProduct | undefined> => {
  const be = await fetchProduct(site, slug);
  return be && isPublished(be) ? toCatalogProduct(site, be) : undefined; // a draft is a 404 for visitors
});

/* ------------------------------ filtered lists ------------------------------ */

/**
 * PUBLISHED fertilizer products matching a listing filter. Label (`flag`), sort field and direction are applied by
 * the backend (`GET /api/v1/products?flag=&sort_by=&order=`); the category scope is applied by the caller.
 */
export async function queryFertilizerProducts(filter: ProductFilter): Promise<Product[]> {
  return (await fetchProductsBy("phanbon", { flag: filter.flag, ...toBackendSort(filter) })).filter(isPublished).map(toFertilizerProduct);
}

/** Same for a tyre/steel site; `name` = backend name search (`?name=`) combined with the filter. */
export async function queryCatalogProducts(site: CatalogSite, filter: ProductFilter, name?: string): Promise<CatalogProduct[]> {
  return (await fetchProductsBy(site, { flag: filter.flag, name, ...toBackendSort(filter) })).filter(isPublished).map((p) => toCatalogProduct(site, p));
}

/**
 * Labels used by the PUBLISHED products of a site, with how many products carry each (most used first), for the
 * label filter. Labels are free text: the same word with different case/spacing counts as one.
 */
export const getFlagOptions = cache(async (site: ProductSite): Promise<{ flag: string; count: number }[]> => {
  const counts = new Map<string, { flag: string; count: number }>();
  for (const p of await fetchAllProducts(site)) {
    const flag = p.flag.trim();
    if (!flag || !isPublished(p)) continue;
    const key = flag.toLocaleLowerCase("vi");
    const hit = counts.get(key);
    if (hit) hit.count++;
    else counts.set(key, { flag, count: 1 });
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.flag.localeCompare(b.flag, "vi"));
});

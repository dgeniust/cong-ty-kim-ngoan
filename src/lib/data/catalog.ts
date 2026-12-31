import "server-only";
import { cache } from "react";
import { fetchCategories, fetchCategoryScope, toCatalogCategories, toCatalogProduct } from "@/lib/backend/catalog.server";
import { pageProducts } from "@/lib/products/paging.server";
import { localPage, type Page } from "@/lib/pagination/core";
import type { ProductListItem } from "@/types/api";
import { getCatalogProduct, getCatalogProducts, queryCatalogProducts } from "@/lib/products/server";
import type { ProductFilter } from "@/lib/products/filters";
import type { CatalogSite } from "@/lib/verticals";
import { searchCatalogProducts } from "@/lib/search/server";
import type { CatalogCategory, CatalogProduct } from "@/types/catalog";

/**
 * Data access for /lopxe and /satthep.
 * Categories and products come ONLY from the backend (`GET /api/v1/categories`, `GET /api/v1/products`).
 * Page copy stays in code / the admin content store.
 */
export const getCategories = cache(async (site: CatalogSite): Promise<CatalogCategory[]> => toCatalogCategories(site, await fetchCategories(site)));

/** One tyre/steel category by slug, or `undefined`. */
export const getCategory = async (site: CatalogSite, slug: string) => (await getCategories(site)).find((c) => c.slug === slug);

/**
 * One page of products of a catalog site for the listing page (backend page envelope, published only).
 * - label, sort, search text (`name`) and category (+ sub-categories) go through the page source
 *   (lib/products/paging.server.ts);
 * - `brand` has no backend field yet (TODO(BE)): with a brand the list is filtered and cut here;
 * - when a search finds nothing, accent-insensitive close matches are shown instead (`approximate`), cut here.
 */
export async function findProducts(
  site: CatalogSite,
  opts: { category?: string; brand?: string; q?: string; filter: ProductFilter; page: number; perPage: number },
): Promise<Page<CatalogProduct> & { approximate: boolean }> {
  const map = (p: ProductListItem) => toCatalogProduct(site, p);
  if (!opts.brand) {
    const exact = await pageProducts(site, { filter: opts.filter, category: opts.category, name: opts.q, page: opts.page, perPage: opts.perPage }, map);
    if (!opts.q || exact.total > 0) return { ...exact, approximate: false };
  }
  // brand filter or close matches: the full list is needed
  const [scope, exact] = await Promise.all([
    opts.category ? fetchCategoryScope(site, opts.category) : Promise.resolve(undefined),
    queryCatalogProducts(site, opts.filter, opts.q),
  ]);
  let items = exact;
  let approximate = false;
  if (opts.q && exact.length === 0) {
    const close = await searchCatalogProducts(site, opts.q);
    const flag = opts.filter.flag?.toLocaleLowerCase("vi");
    items = close.items.filter((p) => !flag || (p.flag ?? "").toLocaleLowerCase("vi").includes(flag));
    if (opts.filter.sort === "ten") items = [...items].sort((x, y) => (opts.filter.order === "tang" ? 1 : -1) * x.name.localeCompare(y.name, "vi"));
    approximate = close.approximate && items.length > 0;
  }
  const visible = items.filter((p) => (!scope || scope.includes(p.categorySlug)) && (!opts.brand || p.brand === opts.brand));
  return { ...localPage(visible, opts.page, opts.perPage), approximate };
}

/** Every published product of a catalog site (home-page teasers, counts). */
export const getProducts = (site: CatalogSite) => getCatalogProducts(site);

/** One product with its full description, or `undefined` on 404. */
export const getProduct = (site: CatalogSite, slug: string) => getCatalogProduct(site, slug);
/**
 * Distinct non-empty brands of a site for the brand filter. TODO(BE): the backend has no brand field yet, so every
 * product's `brand` is "" and the list is always empty – it used to read EVERY product of the site on each listing
 * view just to find that out. Restore the commented line when the backend adds brands (better: a brands endpoint).
 */
export const getBrands = async (_site: CatalogSite): Promise<string[]> => [];
// export const getBrands = async (site: CatalogSite) => [...new Set((await getCatalogProducts(site)).map((p) => p.brand).filter(Boolean))].sort((a, b) => a.localeCompare(b, "vi"));
/** Up to `limit` products, featured ones first (for home-page teasers). */
export const getFeatured = async (site: CatalogSite, limit = 4) =>
  [...(await getCatalogProducts(site))].sort((a, b) => Number(!!b.featured) - Number(!!a.featured)).slice(0, limit);

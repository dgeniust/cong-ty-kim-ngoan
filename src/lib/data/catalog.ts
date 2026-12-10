import "server-only";
import { cache } from "react";
import { fetchCategories, fetchCategoryScope, toCatalogCategories } from "@/lib/backend/catalog.server";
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
 * Products of a catalog site for the listing page.
 * - label (`flag`), sort field/direction and the search text (`name`) are applied BY THE BACKEND in one query
 *   (`GET /api/v1/products?flag=&name=&sort_by=&order=`);
 * - `category` = that category AND its descendants, read from `GET /api/v1/categories/{slug}` (the products API
 *   only filters one exact category); `brand` is filtered here (no backend field yet – TODO(BE)).
 * When a search finds nothing, accent-insensitive close matches are shown instead (`approximate`); for those the
 * label is filtered here and the backend order is kept (names sorted here when sorting by name).
 */
export async function findProducts(
  site: CatalogSite,
  opts: { category?: string; brand?: string; q?: string; filter: ProductFilter },
): Promise<{ items: CatalogProduct[]; approximate: boolean }> {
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
  return { items: items.filter((p) => (!scope || scope.includes(p.categorySlug)) && (!opts.brand || p.brand === opts.brand)), approximate };
}

/** Every published product of a catalog site (home-page teasers, counts). */
export const getProducts = (site: CatalogSite) => getCatalogProducts(site);

/** One product with its full description, or `undefined` on 404. */
export const getProduct = (site: CatalogSite, slug: string) => getCatalogProduct(site, slug);
/** Distinct non-empty brands of a site, sorted for the filter menu. */
export const getBrands = async (site: CatalogSite) => [...new Set((await getCatalogProducts(site)).map((p) => p.brand).filter(Boolean))].sort((a, b) => a.localeCompare(b, "vi"));
/** Up to `limit` products, featured ones first (for home-page teasers). */
export const getFeatured = async (site: CatalogSite, limit = 4) =>
  [...(await getCatalogProducts(site))].sort((a, b) => Number(!!b.featured) - Number(!!a.featured)).slice(0, limit);

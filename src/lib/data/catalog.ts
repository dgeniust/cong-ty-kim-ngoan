import "server-only";
import { cache } from "react";
import { fetchCategories, toCatalogCategories } from "@/lib/backend/catalog.server";
import { getCatalogProduct, getCatalogProducts } from "@/lib/products/server";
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

/** A category slug plus all its descendants – the backend filters by the exact category only (doc §1.6). */
function scopeOf(categories: CatalogCategory[], slug: string): string[] {
  const out = [slug];
  for (let i = 0; i < out.length; i++) for (const c of categories) if (c.parent === out[i] && !out.includes(c.slug)) out.push(c.slug);
  return out;
}

/**
 * Products of a catalog site, optionally filtered.
 * Input: `category` (that category AND its descendants – the backend only filters one exact category),
 * `brand`, and `q` (cleaned search text: searched BY THE BACKEND on the product name, lib/search/server.ts).
 * Output: the matching products in backend order (newest update first); `approximate` when the backend found
 * nothing and accent-insensitive close matches are shown instead.
 */
export async function findProducts(site: CatalogSite, filter: { category?: string; brand?: string; q?: string } = {}): Promise<{ items: CatalogProduct[]; approximate: boolean }> {
  const scope = filter.category ? scopeOf(await getCategories(site), filter.category) : null;
  const { items, approximate } = filter.q ? await searchCatalogProducts(site, filter.q) : { items: await getCatalogProducts(site), approximate: false };
  return { items: items.filter((p) => (!scope || scope.includes(p.categorySlug)) && (!filter.brand || p.brand === filter.brand)), approximate };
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

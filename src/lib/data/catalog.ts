import "server-only";
import { cache } from "react";
import { fetchCategories, toCatalogCategories } from "@/lib/backend/catalog.server";
import { getCatalogProduct, getCatalogProducts } from "@/lib/products/server";
import type { CatalogSite } from "@/lib/verticals";
import type { CatalogCategory } from "@/types/catalog";

/**
 * Data access for /lopxe and /satthep.
 * Categories and products come ONLY from the backend (`GET /api/v1/categories`, `GET /api/v1/products`).
 * Page copy stays in code / the admin content store.
 */
export const getCategories = cache(async (site: CatalogSite): Promise<CatalogCategory[]> => toCatalogCategories(site, await fetchCategories(site)));

export const getCategory = async (site: CatalogSite, slug: string) => (await getCategories(site)).find((c) => c.slug === slug);

/** A category slug plus all its descendants – the backend filters by the exact category only (doc §1.6). */
function scopeOf(categories: CatalogCategory[], slug: string): string[] {
  const out = [slug];
  for (let i = 0; i < out.length; i++) for (const c of categories) if (c.parent === out[i] && !out.includes(c.slug)) out.push(c.slug);
  return out;
}

export async function getProducts(site: CatalogSite, filter: { category?: string; brand?: string; q?: string } = {}) {
  const q = filter.q?.trim().toLowerCase();
  const scope = filter.category ? scopeOf(await getCategories(site), filter.category) : null;
  return (await getCatalogProducts(site)).filter(
    (p) =>
      (!scope || scope.includes(p.categorySlug)) &&
      (!filter.brand || p.brand === filter.brand) &&
      (!q || `${p.name} ${p.brand} ${p.keySpec}`.toLowerCase().includes(q)),
  );
}

export const getProduct = (site: CatalogSite, slug: string) => getCatalogProduct(site, slug);
export const getBrands = async (site: CatalogSite) => [...new Set((await getCatalogProducts(site)).map((p) => p.brand).filter(Boolean))].sort((a, b) => a.localeCompare(b, "vi"));
export const getFeatured = async (site: CatalogSite, limit = 4) =>
  [...(await getCatalogProducts(site))].sort((a, b) => Number(!!b.featured) - Number(!!a.featured)).slice(0, limit);

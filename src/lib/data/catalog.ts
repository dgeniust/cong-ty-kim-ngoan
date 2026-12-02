import "server-only";
import { cache } from "react";
import { isBackendEnabled } from "@/lib/env";
import { fetchCategories, toCatalogCategories, withLocalFallback } from "@/lib/backend/catalog.server";
import { getCatalogProduct, getCatalogProducts } from "@/lib/products/server";
import type { CatalogSite } from "@/lib/verticals";
import type { CatalogCategory } from "@/types/catalog";
import * as lopxe from "./lopxe";
import * as satthep from "./satthep";

/**
 * Data access for /lopxe and /satthep.
 * Categories and products come from the backend (`GET /api/v1/categories`, `GET /api/v1/products`) when
 * API_ORIGIN is set; category description/illustration are not in the backend and stay local (red in the UI).
 * Page copy stays in code / the admin content store.
 */
const SOURCES = { lopxe, satthep } as const;

export const getCategories = cache(async (site: CatalogSite): Promise<CatalogCategory[]> => {
  const local = SOURCES[site].categories;
  if (!isBackendEnabled()) return local;
  return withLocalFallback(`Danh mục ${site}`, async () => toCatalogCategories(site, await fetchCategories(site), local), () => local);
});

export const getCategory = async (site: CatalogSite, slug: string) => (await getCategories(site)).find((c) => c.slug === slug);

export async function getProducts(site: CatalogSite, filter: { category?: string; brand?: string; q?: string } = {}) {
  const q = filter.q?.trim().toLowerCase();
  return (await getCatalogProducts(site)).filter(
    (p) =>
      (!filter.category || p.categorySlug === filter.category) &&
      (!filter.brand || p.brand === filter.brand) &&
      (!q || `${p.name} ${p.brand} ${p.keySpec}`.toLowerCase().includes(q)),
  );
}

export const getProduct = (site: CatalogSite, slug: string) => getCatalogProduct(site, slug);
export const getBrands = async (site: CatalogSite) => [...new Set((await getCatalogProducts(site)).map((p) => p.brand).filter(Boolean))].sort((a, b) => a.localeCompare(b, "vi"));
export const getFeatured = async (site: CatalogSite, limit = 4) =>
  [...(await getCatalogProducts(site))].sort((a, b) => Number(!!b.featured) - Number(!!a.featured)).slice(0, limit);

import "server-only";
import { cache } from "react";
import type { CatalogProduct } from "@/types/catalog";
import type { Product } from "@/types/phanbon";
import type { CatalogSite } from "@/lib/verticals";
import { fetchAllProducts, fetchProduct, toCatalogProduct, toFertilizerProduct } from "@/lib/backend/catalog.server";

/**
 * Product access for the three sector sites — backend only (`GET /api/v1/products`, `/products/{slug}`).
 * No sample data and no local fallback: an empty backend shows empty lists, a failing backend shows the
 * error page. Fields the backend does not model yet are empty (UI commented out, see docs/BE-GAPS-CHECKLIST.md).
 */
export type ProductSite = "phanbon" | CatalogSite;

/** Every fertilizer product. List items have no long description (the detail page loads it). */
export const getFertilizerProducts = cache(async (): Promise<Product[]> => (await fetchAllProducts("phanbon")).map(toFertilizerProduct));

/** One fertilizer product with its full description, `undefined` on 404. */
export const getFertilizerProduct = cache(async (slug: string): Promise<Product | undefined> => {
  const be = await fetchProduct("phanbon", slug);
  return be ? toFertilizerProduct(be) : undefined;
});

/** All products of a tyre/steel site from the backend, mapped to the view model. */
export const getCatalogProducts = cache(async (site: CatalogSite): Promise<CatalogProduct[]> => (await fetchAllProducts(site)).map((p) => toCatalogProduct(site, p)));

/** One tyre/steel product with its full description, `undefined` on 404. */
export const getCatalogProduct = cache(async (site: CatalogSite, slug: string): Promise<CatalogProduct | undefined> => {
  const be = await fetchProduct(site, slug);
  return be ? toCatalogProduct(site, be) : undefined;
});

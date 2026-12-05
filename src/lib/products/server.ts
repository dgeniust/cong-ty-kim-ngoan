import "server-only";
import { cache } from "react";
import type { CatalogProduct } from "@/types/catalog";
import type { Product } from "@/types/phanbon";
import type { CatalogSite } from "@/lib/verticals";
import { fetchAllProducts, fetchProduct, isPublished, toCatalogProduct, toFertilizerProduct } from "@/lib/backend/catalog.server";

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

import "server-only";
import { cache } from "react";
import { z } from "zod";
import * as lopxe from "@/lib/data/lopxe";
import * as satthep from "@/lib/data/satthep";
import type { CatalogProduct } from "@/types/catalog";
import { products as fertilizerSeed } from "@/lib/mock/products";
import type { Product } from "@/types/phanbon";
import { readJson, writeJson } from "@/lib/store/json-file";
import type { CatalogSite } from "@/lib/verticals";
import { isBackendEnabled } from "@/lib/env";
import { fetchAllProducts, fetchProduct, mergeCatalogProducts, mergeFertilizerProducts, toCatalogProduct, toFertilizerProduct, withLocalFallback } from "@/lib/backend/catalog.server";
import { catalogProductSchema, fertilizerProductSchema } from "./schema";
import { getFertilizerCategories } from "@/lib/categories/server";
import { getCategories } from "@/lib/data/catalog";

async function nameFertilizer<T extends Product | undefined>(p: T): Promise<T> {
  if (!p || p.categoryName) return p;
  const cat = (await getFertilizerCategories()).find((c) => c.slug === p.categorySlug);
  return { ...p, categoryName: cat?.name } as T;
}
async function nameCatalog<T extends CatalogProduct | undefined>(site: CatalogSite, p: T): Promise<T> {
  if (!p || p.categoryName) return p;
  const cat = (await getCategories(site)).find((c) => c.slug === p.categorySlug);
  return { ...p, categoryName: cat?.name } as T;
}

/**
 * Product access for the three sector sites.
 *
 * Source of truth: the backend API (when API_ORIGIN is set). Fields the backend does not model yet
 * (SKU, packing, specs, brand, featured…) are merged from the local store data/products-{site}.json /
 * sample data by slug — they are highlighted red in the UI. Without API_ORIGIN, or if the backend is
 * unreachable, the local data is used as before.
 */
export type ProductSite = "phanbon" | CatalogSite;

const file = (site: ProductSite) => `products-${site}.json`;
const CATALOG_SEED: Record<CatalogSite, CatalogProduct[]> = { lopxe: lopxe.products, satthep: satthep.products };

/* ---- local store (also holds the non-backend fields) ---- */

export const getLocalFertilizerProducts = cache(async (): Promise<Product[]> => {
  const raw = await readJson(file("phanbon"));
  if (raw === undefined) return fertilizerSeed;
  const parsed = z.array(fertilizerProductSchema).safeParse(raw);
  if (parsed.success) return parsed.data as Product[];
  console.warn("[products] products-phanbon.json không hợp lệ, dùng dữ liệu mẫu", parsed.error.issues[0]);
  return fertilizerSeed;
});

export const getLocalCatalogProducts = cache(async (site: CatalogSite): Promise<CatalogProduct[]> => {
  const raw = await readJson(file(site));
  if (raw === undefined) return CATALOG_SEED[site];
  const parsed = z.array(catalogProductSchema).safeParse(raw);
  if (parsed.success) return parsed.data as CatalogProduct[];
  console.warn(`[products] products-${site}.json không hợp lệ, dùng dữ liệu mẫu`, parsed.error.issues[0]);
  return CATALOG_SEED[site];
});

/* ---- public readers (backend first) ---- */

/** Every fertilizer product. Backend list items have no long description (detail page loads it). */
export const getFertilizerProducts = cache(async (): Promise<Product[]> => {
  const local = await getLocalFertilizerProducts();
  const list = !isBackendEnabled()
    ? local
    : await withLocalFallback("Danh sách sản phẩm phân bón", async () => mergeFertilizerProducts(await fetchAllProducts("phanbon"), local), () => local);
  return Promise.all(list.map(nameFertilizer));
});

/** One fertilizer product with its full description (`GET /api/v1/products/{slug}`). */
export const getFertilizerProduct = cache(async (slug: string): Promise<Product | undefined> => {
  const local = await getLocalFertilizerProducts();
  if (!isBackendEnabled()) return nameFertilizer(local.find((p) => p.slug === slug));
  const found = await withLocalFallback(
    `Sản phẩm phân bón "${slug}"`,
    async () => {
      const be = await fetchProduct("phanbon", slug);
      return be ? toFertilizerProduct(be, local.find((p) => p.slug === slug)) : undefined;
    },
    () => local.find((p) => p.slug === slug),
  );
  return nameFertilizer(found);
});

export const getCatalogProducts = cache(async (site: CatalogSite): Promise<CatalogProduct[]> => {
  const local = await getLocalCatalogProducts(site);
  const list = !isBackendEnabled()
    ? local
    : await withLocalFallback(`Danh sách sản phẩm ${site}`, async () => mergeCatalogProducts(site, await fetchAllProducts(site), local), () => local);
  return Promise.all(list.map((p) => nameCatalog(site, p)));
});

/** One tyre/steel product with its full description. */
export const getCatalogProduct = cache(async (site: CatalogSite, slug: string): Promise<CatalogProduct | undefined> => {
  const local = await getLocalCatalogProducts(site);
  if (!isBackendEnabled()) return nameCatalog(site, local.find((p) => p.slug === slug));
  const found = await withLocalFallback(
    `Sản phẩm ${site} "${slug}"`,
    async () => {
      const be = await fetchProduct(site, slug);
      return be ? toCatalogProduct(site, be, local.find((p) => p.slug === slug)) : undefined;
    },
    () => local.find((p) => p.slug === slug),
  );
  return nameCatalog(site, found);
});

export const saveFertilizerProducts = (list: Product[]) => writeJson(file("phanbon"), list);
export const saveCatalogProducts = (site: CatalogSite, list: CatalogProduct[]) => writeJson(file(site), list);

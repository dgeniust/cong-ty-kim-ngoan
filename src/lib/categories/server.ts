import "server-only";

/**
 * Fertilizer categories. Backend first (`GET /api/v1/categories?site_type=1`), local sample data as
 * fallback. Category descriptions are not in the backend (local, red in the UI).
 * Same helpers as the old lib/mock/categories module, but async.
 */
import { cache } from "react";
import { isBackendEnabled } from "@/lib/env";
import { fetchCategories, toFertilizerCategories, withLocalFallback } from "@/lib/backend/catalog.server";
import { categories as localCategories } from "@/lib/mock/categories";
import type { Category } from "@/types/phanbon";

export const getFertilizerCategories = cache(async (): Promise<Category[]> => {
  if (!isBackendEnabled()) return localCategories;
  return withLocalFallback("Danh mục phân bón", async () => toFertilizerCategories(await fetchCategories("phanbon"), localCategories), () => localCategories);
});

export const getFertilizerCategory = async (slug: string) => (await getFertilizerCategories()).find((c) => c.slug === slug);

/** Root groups with their direct children (sidebar / chips). */
export const getFertilizerCategoryGroups = cache(async () => {
  const list = await getFertilizerCategories();
  return list.filter((c) => !c.parent).map((g) => ({ ...g, children: list.filter((c) => c.parent === g.slug) }));
});

/** A slug plus all its children (backend filters by exact category only, so listing pages widen the scope here). */
export async function fertilizerCategoryScope(slug: string) {
  const list = await getFertilizerCategories();
  return [slug, ...list.filter((c) => c.parent === slug).map((c) => c.slug)];
}

/** Synchronous lookup over an already-loaded list (for components that receive the list as a prop). */
export const findCategory = (list: Category[], slug: string) => list.find((c) => c.slug === slug);

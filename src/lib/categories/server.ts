import "server-only";

/**
 * Fertilizer categories — backend only (`GET /api/v1/categories?site_type=1`), no sample data.
 */
import { cache } from "react";
import { fetchCategories, toFertilizerCategories } from "@/lib/backend/catalog.server";
import type { Category } from "@/types/phanbon";

export const getFertilizerCategories = cache(async (): Promise<Category[]> => toFertilizerCategories(await fetchCategories("phanbon")));

export const getFertilizerCategory = async (slug: string) => (await getFertilizerCategories()).find((c) => c.slug === slug);

/** Root groups with their direct children (sidebar / chips). */
export const getFertilizerCategoryGroups = cache(async () => {
  const list = await getFertilizerCategories();
  return list.filter((c) => !c.parent).map((g) => ({ ...g, children: list.filter((c) => c.parent === g.slug) }));
});

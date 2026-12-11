import "server-only";

/**
 * Page source of the PUBLIC product listings (/phanbon/san-pham, /phanbon/danh-muc/…, /lopxe|satthep/san-pham).
 * Returns one page in the backend envelope `{ items, page, per_page, total, pages }` (lib/pagination/core.ts),
 * PUBLISHED products only (drafts are never shown to visitors).
 *
 * `PRODUCT_PAGING` picks where the page is cut:
 *  - "frontend" (current): the backend list for the label/sort/name query (Next data cache, tag `products`) is
 *    filtered to published products of the category scope, then cut here. Needed while the backend public API
 *    still returns drafts (no `is_published` filter) and `category_id` does not include sub-categories – cutting
 *    there would give pages of < 20 items, a `total` counting drafts and empty parent categories.
 *  - "backend": `GET /api/v1/products?page=&per_page=&category_id=…` – switch once the backend filters drafts on the
 *    public list and can include sub-categories. Nothing else changes (same envelope, same components).
 *    Until then this mode is only correct for leaf categories and lists without drafts.
 */
import { serverApi } from "@/lib/api/server";
import { SITE_TYPE_OF } from "@/lib/api/site-map";
import { localPage, mapPage, type Page } from "@/lib/pagination/core";
import type { ProductListItem } from "@/types/api";
import type { VerticalId } from "@/lib/verticals";
import { fetchCategories, fetchCategoryScope, fetchProductsBy, isPublished } from "@/lib/backend/catalog.server";
import { toBackendSort, type ProductFilter } from "./filters";

export const PRODUCT_PAGING: "frontend" | "backend" = "frontend";

export interface ProductPageQuery {
  filter: ProductFilter;
  /** Category slug; its sub-categories are included. */
  category?: string;
  /** Backend name search (`?name=`). */
  name?: string;
  page: number;
  perPage: number;
}

/** One page of published products of a site, mapped with `map` (only the visible rows are mapped). */
export async function pageProducts<T>(site: VerticalId, q: ProductPageQuery, map: (p: ProductListItem) => T): Promise<Page<T>> {
  const sort = toBackendSort(q.filter);
  if (PRODUCT_PAGING === "backend") {
    const categoryId = q.category ? (await fetchCategories(site)).find((c) => c.slug === q.category)?.id : undefined;
    const res = await serverApi.products.list({
      site_type: SITE_TYPE_OF[site],
      page: q.page,
      per_page: q.perPage,
      ...sort,
      flag: q.filter.flag || undefined,
      name: q.name || undefined,
      category_id: categoryId,
    });
    return { ...res, items: res.items.filter(isPublished).map(map) };
  }
  const [list, scope] = await Promise.all([
    fetchProductsBy(site, { flag: q.filter.flag, name: q.name, ...sort }),
    q.category ? fetchCategoryScope(site, q.category) : Promise.resolve(undefined),
  ]);
  const visible = list.filter((p) => isPublished(p) && (!scope || scope.includes(p.category?.slug ?? "")));
  return mapPage(localPage(visible, q.page, q.perPage), map);
}

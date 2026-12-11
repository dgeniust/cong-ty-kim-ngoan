import "server-only";

/**
 * Page source of the PUBLIC product listings (/phanbon/san-pham, /phanbon/danh-muc/…, /lopxe|satthep/san-pham).
 * Returns one page in the backend envelope `{ items, page, per_page, total, pages }` (lib/pagination/core.ts),
 * PUBLISHED products only (the public API returns published products only since 11/12/2026).
 *
 * Where the page is cut:
 *  - BACKEND (`GET /api/v1/products?page=&per_page=…`): every list, incl. a category WITHOUT sub-categories
 *    (`category_id`). Label, name, sort and page are sent to the API.
 *  - FRONTEND, only for a category that HAS sub-categories: `category_id` does not include children (TODO(BE):
 *    a "with sub-categories" filter), so the published products of the whole subtree are read (cached list) and
 *    the page is cut here. Same envelope, so nothing else changes when the backend can do it.
 */
import { serverApi } from "@/lib/api/server";
import { SITE_TYPE_OF } from "@/lib/api/site-map";
import { localPage, mapPage, type Page } from "@/lib/pagination/core";
import type { ProductListItem } from "@/types/api";
import type { VerticalId } from "@/lib/verticals";
import { fetchCategories, fetchCategoryScope, fetchProductsBy, isPublished } from "@/lib/backend/catalog.server";
import { toBackendSort, type ProductFilter } from "./filters";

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
  const categories = q.category ? await fetchCategories(site) : [];
  const category = q.category ? categories.find((c) => c.slug === q.category) : undefined;
  const hasChildren = !!category && categories.some((c) => c.parent_id === category.id);

  if (!hasChildren) {
    // unknown slug → no category filter would list everything: the listing page 404s before calling this
    const res = await serverApi.products.list({
      site_type: SITE_TYPE_OF[site],
      page: q.page,
      per_page: q.perPage,
      ...sort,
      flag: q.filter.flag || undefined,
      name: q.name || undefined,
      category_id: category?.id,
    });
    // an out-of-range ?page= returns an empty last page: ask for the real last page instead
    if (res.items.length === 0 && res.total > 0 && q.page > res.pages) return pageProducts(site, { ...q, page: res.pages }, map);
    return { ...res, pages: Math.max(1, res.pages), items: res.items.filter(isPublished).map(map) };
  }
  const [list, scope] = await Promise.all([fetchProductsBy(site, { flag: q.filter.flag, name: q.name, ...sort }), fetchCategoryScope(site, category.slug)]);
  const visible = list.filter((p) => isPublished(p) && (!scope || scope.includes(p.category?.slug ?? "")));
  return mapPage(localPage(visible, q.page, q.perPage), map);
}

import "server-only";

/**
 * Page source of the PUBLIC product listings (/phanbon/san-pham, /phanbon/danh-muc/…, /lopxe|satthep/san-pham).
 * Returns one page in the backend envelope `{ items, page, per_page, total, pages }` (lib/pagination/core.ts) –
 * `total` is the number of products of the whole listing (the sidebar shows it next to the open category).
 *
 * Every page is cut BY THE BACKEND (`GET /api/v1/products?page=&per_page=`); no listing reads every product:
 *  - all products, or a category WITHOUT sub-categories → one request (`category_id`);
 *  - a category WITH sub-categories: `category_id` matches one exact category (TODO(BE): "with sub-categories"
 *    filter), so the first `page × perPage` products of each category of the sub-tree are read in parallel
 *    (same sort), merged in that sort order and the page is cut from them; `total` = sum of the totals. Only past
 *    100 products per category (page × perPage > 100, i.e. page 9+ of a group) the cached full list is used.
 * Label: `?nhan=` → `flag_id` when it is a label of the site's catalog, else `flag` (contains) – see `flagQuery`.
 */
import { serverApi } from "@/lib/api/server";
import { MAX_PER_PAGE } from "@/lib/api/constants";
import { SITE_TYPE_OF } from "@/lib/api/site-map";
import { localPage, mapPage, type Page } from "@/lib/pagination/core";
import type { ProductListItem, ProductSortBy, SortOrder } from "@/types/api";
import type { VerticalId } from "@/lib/verticals";
import { fetchCategoryScopeIds, fetchProductsBy, isPublished } from "@/lib/backend/catalog.server";
import { flagQuery } from "./server";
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

/** Same order as the backend's `sort_by` + `order` (ties: id), to merge pages of several categories. */
function compareBy(sortBy: ProductSortBy, order: SortOrder) {
  const dir = order === "asc" ? 1 : -1;
  const time = (s: string) => Date.parse(s) || 0;
  return (a: ProductListItem, b: ProductListItem) => {
    let d = 0;
    if (sortBy === "name") d = a.name.localeCompare(b.name, "vi");
    else if (sortBy === "created_at") d = time(a.created_at) - time(b.created_at);
    else if (sortBy === "updated_at") d = time(a.updated_at) - time(b.updated_at);
    return dir * (d || a.id - b.id);
  };
}

/** One page of published products of a site, mapped with `map` (only the visible rows are mapped). */
export async function pageProducts<T>(site: VerticalId, q: ProductPageQuery, map: (p: ProductListItem) => T): Promise<Page<T>> {
  const sort = toBackendSort(q.filter);
  const [label, scope] = await Promise.all([flagQuery(site, q.filter.flag), q.category ? fetchCategoryScopeIds(site, q.category) : Promise.resolve(undefined)]);
  const base = { site_type: SITE_TYPE_OF[site], ...sort, ...label, name: q.name || undefined };

  // all products, or a category without sub-categories: the backend cuts the page
  // (an unknown slug never gets here: the listing page 404s first)
  if (!scope || scope.length === 1) {
    const res = await serverApi.products.list({ ...base, page: q.page, per_page: q.perPage, category_id: scope?.[0] });
    // an out-of-range ?page= returns an empty last page: ask for the real last page instead
    if (res.items.length === 0 && res.total > 0 && q.page > res.pages) return pageProducts(site, { ...q, page: res.pages }, map);
    return { ...res, pages: Math.max(1, res.pages), items: res.items.filter(isPublished).map(map) };
  }

  // a group: the first page×perPage products of each category of the sub-tree, merged in the backend's order
  const need = q.page * q.perPage;
  if (need <= MAX_PER_PAGE) {
    const parts = await Promise.all(scope.map((category_id) => serverApi.products.list({ ...base, page: 1, per_page: need, category_id })));
    const total = parts.reduce((n, r) => n + r.total, 0);
    const pages = Math.max(1, Math.ceil(total / q.perPage));
    if (q.page > pages && total > 0) return pageProducts(site, { ...q, page: pages }, map);
    const merged = parts.flatMap((r) => r.items).sort(compareBy(sort.sort_by, sort.order));
    const items = merged.slice((q.page - 1) * q.perPage, q.page * q.perPage).filter(isPublished).map(map);
    return { items, page: q.page, per_page: q.perPage, total, pages };
  }
  // deep page of a big group (> 100 products in one category): the cached full list of the site
  const scopeSet = new Set(scope);
  const list = await fetchProductsBy(site, { flag: label.flag ?? q.filter.flag, name: q.name, ...sort });
  return mapPage(localPage(list.filter((p) => isPublished(p) && scopeSet.has(p.category_id)), q.page, q.perPage), map);
}

"use client";

/**
 * Admin product data – ALWAYS `GET /api/v1/admin/products` (Access JWT, drafts included, never cached by Next).
 * The public `/products` API returns published products only and is cached for visitors, so the admin must not use it.
 *
 * - `useAdminProductPage`: one page (backend pagination: page/per_page + filters/sort sent to the API).
 * - `useAdminProductCounts`: totals of the "Tất cả / Đã đăng / Nháp" tabs (per_page=1, only `total` is read).
 * - `useAdminProductIndex`: every product of the site (100/page) for what needs the whole set – label options,
 *   free slugs for a duplicate, "related products" in the live preview. Not used to render the table.
 */
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { browserApi } from "@/lib/api/browser";
import { MAX_PER_PAGE } from "@/lib/api/constants";
import { SITE_TYPE_OF } from "@/lib/api/site-map";
import { toCatalogProduct, toFertilizerProduct } from "@/lib/backend/catalog.mappers";
import { mapPage, type Page } from "@/lib/pagination/core";
import type { AdminProductListQuery, ProductListItem, ProductSortBy, SortOrder } from "@/types/api";
import type { AdminProduct, AdminSite } from "@/components/admin/product-manager";
import { queryKeys } from "./query-keys";

/** Backend item → row of the admin table (same mappers as the website). */
export const toAdminProduct = (site: AdminSite, p: ProductListItem): AdminProduct =>
  (site === "phanbon" ? toFertilizerProduct(p) : toCatalogProduct(site, p)) as AdminProduct;

export type AdminProductView = "all" | "published" | "draft";

export interface AdminProductPageQuery {
  page: number;
  perPage: number;
  view: AdminProductView;
  name?: string;
  categoryId?: number;
  /** Exact label id (`flag_id`); omitted = every product. */
  flagId?: number;
  sortBy: ProductSortBy;
  order: SortOrder;
}

const isPublishedOf = (view: AdminProductView) => (view === "all" ? undefined : view === "published");

export function useAdminProductPage(site: AdminSite, q: AdminProductPageQuery) {
  const query: AdminProductListQuery = {
    site_type: SITE_TYPE_OF[site],
    page: q.page,
    per_page: q.perPage,
    sort_by: q.sortBy,
    order: q.order,
    is_published: isPublishedOf(q.view),
    name: q.name?.trim() || undefined,
    category_id: q.categoryId,
    flag_id: q.flagId, // never `flag_id=` (422): undefined is dropped from the query
  };
  return useQuery({
    queryKey: queryKeys.products.adminList(query),
    queryFn: async ({ signal }): Promise<Page<AdminProduct>> => mapPage(await browserApi.products.adminList(query, signal), (p) => toAdminProduct(site, p)),
    placeholderData: keepPreviousData, // keep the current rows while the next page loads (no flicker)
    staleTime: 0,
  });
}

export function useAdminProductCounts(site: AdminSite) {
  const siteType = SITE_TYPE_OF[site];
  const count = (published?: boolean) => ({
    queryKey: queryKeys.products.adminCount(siteType, published),
    queryFn: async ({ signal }: { signal: AbortSignal }) => (await browserApi.products.adminList({ site_type: siteType, per_page: 1, is_published: published }, signal)).total,
  });
  const all = useQuery(count());
  const published = useQuery(count(true));
  const draft = useQuery(count(false));
  return { all: all.data, published: published.data, draft: draft.data };
}

export function useAdminProductIndex(site: AdminSite) {
  const siteType = SITE_TYPE_OF[site];
  return useQuery({
    queryKey: queryKeys.products.adminIndex(siteType),
    queryFn: async ({ signal }) => {
      const out: AdminProduct[] = [];
      for (let page = 1; page <= 30; page++) {
        const res = await browserApi.products.adminList({ site_type: siteType, page, per_page: MAX_PER_PAGE, sort_by: "id", order: "asc" }, signal);
        out.push(...res.items.map((p) => toAdminProduct(site, p)));
        if (page >= res.pages) break;
      }
      return out;
    },
    staleTime: 60_000,
  });
}

/** Refetch every admin product list/count/index (after create, update, delete, publish). */
export function useRefreshAdminProducts() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: queryKeys.products.adminLists });
}

/** Product totals of the three sites (admin API, drafts included) – sidebar and admin overview. */
export function useAdminProductTotals() {
  const one = (site: AdminSite) => ({
    queryKey: queryKeys.products.adminCount(SITE_TYPE_OF[site]),
    queryFn: async ({ signal }: { signal: AbortSignal }) => (await browserApi.products.adminList({ site_type: SITE_TYPE_OF[site], per_page: 1 }, signal)).total,
    staleTime: 60_000,
  });
  const phanbon = useQuery(one("phanbon")).data;
  const lopxe = useQuery(one("lopxe")).data;
  const satthep = useQuery(one("satthep")).data;
  return { phanbon, lopxe, satthep };
}

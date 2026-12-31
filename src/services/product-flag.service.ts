/**
 * Product label catalog (PRODUCT_FLAG_FRONTEND_INTEGRATION.md "Danh mục nhãn").
 * One label belongs to one site (`site_type` 1 phân bón, 2 sắt thép, 3 lốp xe); a product carries at most one
 * label of its own site. GET is public (website filter + admin dropdown); writes need the access token.
 */
import { CACHE_TAGS, REVALIDATE } from "@/lib/api/cache";
import { API_PREFIX } from "@/lib/api/constants";
import { seg, type ApiTransport } from "@/lib/api/http";
import type { ProductFlagCatalogItem, ProductFlagCreateRequest, ProductFlagList, ProductFlagRenameRequest, SiteType } from "@/types/api";

/** Labels are shown on product cards: they live and are refreshed with the products (tag `products`). */
const cacheHints = { revalidate: REVALIDATE.products, tags: [CACHE_TAGS.products] };

export function createProductFlagService(t: ApiTransport) {
  return {
    /**
     * Endpoint & Method: `GET /api/v1/product-flags?site_type=` (Public).
     * Input: `site_type?` (omit = the three sites). Output: `200 { items: [{ id, name, site_type }] }`, including
     * labels no product uses yet. `fresh` = bypass the website cache (admin reads).
     */
    list(siteType?: SiteType, signal?: AbortSignal, opts: { fresh?: boolean } = {}) {
      return t.request<ProductFlagList>({ path: `${API_PREFIX}/product-flags`, query: { site_type: siteType }, signal, cache: opts.fresh ? "no-store" : cacheHints });
    },

    /**
     * Endpoint & Method: `POST /api/v1/admin/product-flags` (Access JWT), JSON `{ name, site_type }`.
     * Output: `201 { id, name, site_type }`. Errors: 409 `PRODUCT_FLAG_EXISTS` (same trimmed name in the site,
     * case-sensitive), 422 (name 1–100 chars), 401.
     */
    create(body: ProductFlagCreateRequest) {
      return t.request<ProductFlagCatalogItem>({ method: "POST", path: `${API_PREFIX}/admin/product-flags`, body, auth: true, retry: false });
    },

    /**
     * Endpoint & Method: `PUT /api/v1/admin/product-flags/{id}` (Access JWT), JSON `{ name }` – rename only; id and
     * site are kept, products show the new name on their next read. Errors: 404 `PRODUCT_FLAG_NOT_FOUND`, 409, 422.
     */
    rename(id: number, body: ProductFlagRenameRequest) {
      return t.request<ProductFlagCatalogItem>({ method: "PUT", path: `${API_PREFIX}/admin/product-flags/${seg(id)}`, body, auth: true, retry: false });
    },

    /**
     * Endpoint & Method: `DELETE /api/v1/admin/product-flags/{id}` (Access JWT). `204`, empty body.
     * The label is removed from every product that used it. Errors: 404 `PRODUCT_FLAG_NOT_FOUND`.
     */
    remove(id: number) {
      return t.request<void>({ method: "DELETE", path: `${API_PREFIX}/admin/product-flags/${seg(id)}`, auth: true, retry: false });
    },
  };
}

export type ProductFlagService = ReturnType<typeof createProductFlagService>;

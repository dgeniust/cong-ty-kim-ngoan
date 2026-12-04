/**
 * Category endpoints (FRONTEND_API_INTEGRATION.md §4 "Category").
 * Lists are raw arrays (no pagination, sorted by id asc). There is no admin GET-by-id:
 * read via the public list/slug endpoints and write via the admin endpoints.
 */
import { CACHE_TAGS, REVALIDATE } from "@/lib/api/cache";
import { API_PREFIX } from "@/lib/api/constants";
import { seg, type ApiTransport } from "@/lib/api/http";
import type { Category, CategoryListQuery, CategoryTree, CategoryWriteRequest, SlugCheckResponse } from "@/types/api";

const cacheHints = { revalidate: REVALIDATE.categories, tags: [CACHE_TAGS.categories] };

/** Category endpoints bound to a transport (server or browser). */
export function createCategoryService(t: ApiTransport) {
  const request = (query: CategoryListQuery, signal?: AbortSignal) =>
    t.request<unknown>({
      path: `${API_PREFIX}/categories`,
      query: { site_type: query.site_type, tree: query.tree ? "true" : undefined },
      signal,
      cache: cacheHints,
    });

  return {
    /**
     * Endpoint & Method: `GET /api/v1/categories` — "Danh sách danh mục dùng chung website/admin" (Public).
     * Input (query): `site_type?` (1|2|3, omit for all). Sent with `tree` omitted.
     * Output: `200 Category[]` — flat list sorted by id asc.
     * Errors: 422 (invalid site_type), 500.
     * Flow: query serialized (undefined dropped) → server: cached 600 s, tag `categories`
     * → browser: direct to the backend, cancellable via `signal`.
     */
    list(query: Omit<CategoryListQuery, "tree"> = {}, signal?: AbortSignal) {
      return request({ ...query, tree: false }, signal) as Promise<Category[]>;
    },

    /**
     * Endpoint & Method: `GET /api/v1/categories?tree=true` (same operation as `list`).
     * Output: `200 CategoryTree[]` — roots only, recursive `children`, leaves have `children: []`.
     * One call is enough to build a navigation menu (§4).
     */
    tree(query: Omit<CategoryListQuery, "tree"> = {}, signal?: AbortSignal) {
      return request({ ...query, tree: true }, signal) as Promise<CategoryTree[]>;
    },

    /**
     * Endpoint & Method: `GET /api/v1/categories/{slug}` — "Chi tiết danh mục theo slug" (Public).
     * Input: path `slug` (URL-encoded). Output: `200 CategoryTree` (node + full subtree, no ancestors).
     * Errors: 404 `NOT_FOUND`, 500.
     */
    getBySlug(slug: string, signal?: AbortSignal) {
      return t.request<CategoryTree>({ path: `${API_PREFIX}/categories/${seg(slug)}`, signal, cache: cacheHints });
    },

    /**
     * Endpoint & Method: `GET /api/v1/categories/{slug}/children` — "Danh sách danh mục con theo slug cha" (Public).
     * Output: `200 Category[]` — direct children only; `[]` when the parent has none.
     * Errors: 404 when the parent slug does not exist, 500.
     */
    children(slug: string, signal?: AbortSignal) {
      return t.request<Category[]>({ path: `${API_PREFIX}/categories/${seg(slug)}/children`, signal, cache: cacheHints });
    },

    /**
     * Endpoint & Method: `GET /api/v1/admin/categories/check-slug?slug=` — "Kiểm tra slug danh mục" (Access JWT).
     * Input: `slug` (1–180, slug pattern). Output: `200 SlugCheckResponse`.
     * Not a reservation; there is no `exclude_id` → skip the check when editing without changing the slug.
     * Errors: 401, 422 `SLUG_INVALID`, 500. Flow: debounced in `useSlugCheck`, aborted on each keystroke.
     */
    checkSlug(slug: string, signal?: AbortSignal) {
      return t.request<SlugCheckResponse>({ path: `${API_PREFIX}/admin/categories/check-slug`, query: { slug }, signal, auth: true, retry: false });
    },

    /**
     * Endpoint & Method: `POST /api/v1/admin/categories` — "Tạo danh mục" (Access JWT).
     * Input: JSON `CategoryWriteRequest` (`parent_id` omitted/null → root; parent must share site_type).
     * Output: `201 Category`.
     * Errors: 400 `CATEGORY_PARENT_SITE_MISMATCH`, 401, 404 `CATEGORY_PARENT_NOT_FOUND`,
     * 409 `CATEGORY_SLUG_EXISTS`, 422 `SLUG_INVALID`|`VALIDATION_ERROR`, 500.
     * Flow: Zod `categoryFormSchema` → JSON → bearer → never retried → website refreshes `categories`+`products` tags.
     */
    create(body: CategoryWriteRequest) {
      return t.request<Category>({ method: "POST", path: `${API_PREFIX}/admin/categories`, body, auth: true });
    },

    /**
     * Endpoint & Method: `PUT /api/v1/admin/categories/{category_id}` — "Cập nhật danh mục" (Access JWT).
     * Input: path id; JSON `CategoryWriteRequest` (site_type/name/slug required).
     * Output: `200 Category`.
     * Errors: 400 `CATEGORY_SELF_PARENT`|`CATEGORY_CYCLE`|`CATEGORY_PARENT_SITE_MISMATCH`, 401, 404,
     * 409 `CATEGORY_SLUG_EXISTS`|`CATEGORY_SITE_HAS_DEPENDENTS`, 422, 500.
     */
    update(id: number, body: CategoryWriteRequest) {
      return t.request<Category>({ method: "PUT", path: `${API_PREFIX}/admin/categories/${seg(id)}`, body, auth: true });
    },

    /**
     * Endpoint & Method: `DELETE /api/v1/admin/categories/{category_id}` — "Xóa danh mục" (Access JWT).
     * Output: `204` (empty body, never parsed). Errors: 401, 404, 409 `CATEGORY_HAS_DEPENDENTS`, 500.
     */
    remove(id: number) {
      return t.request<void>({ method: "DELETE", path: `${API_PREFIX}/admin/categories/${seg(id)}`, auth: true });
    },
  };
}

export type CategoryService = ReturnType<typeof createCategoryService>;

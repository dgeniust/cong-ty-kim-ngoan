/**
 * News endpoints (FRONTEND_API_INTEGRATION.md §4 "News", §5.4).
 * Public endpoints only expose published articles; drafts are reachable through admin endpoints.
 */
import { CACHE_TAGS, REVALIDATE } from "@/lib/api/cache";
import { API_PREFIX } from "@/lib/api/constants";
import { seg, type ApiTransport } from "@/lib/api/http";
import type { News, NewsListQuery, NewsPage, NewsWriteInput, SlugCheckResponse } from "@/types/api";
import { buildNewsBody } from "./upload.service";

const cacheHints = { revalidate: REVALIDATE.news, tags: [CACHE_TAGS.news] };

/** News endpoints bound to a transport (server or browser). */
export function createNewsService(t: ApiTransport) {
  return {
    /**
     * Endpoint & Method: `GET /api/v1/news` — "Danh sách tin công khai đã xuất bản" (Public).
     * Input (query): `page`, `per_page`(<=100), `sort_by`(id|title|published_at|created_at|updated_at), `order`, `site_type`.
     * Output: `200 NewsPage` (items without `content`). Errors: 422, 500.
     * Flow: server cache (lib/api/cache.ts), tag `news`.
     */
    list(query: NewsListQuery = {}, signal?: AbortSignal, opts: { fresh?: boolean } = {}) {
      // `fresh` bypasses the data cache (lib/media: freshly signed image links are needed).
      return t.request<NewsPage>({ path: `${API_PREFIX}/news`, query: { ...query }, signal, cache: opts.fresh ? "no-store" : cacheHints });
    },

    /**
     * Endpoint & Method: `GET /api/v1/news/{slug}` — "Chi tiết tin tức" (Public).
     * Output: `200 News` (with `content`). Errors: 404 for unknown slug AND for drafts, 500.
     */
    getBySlug(slug: string, signal?: AbortSignal) {
      return t.request<News>({ path: `${API_PREFIX}/news/${seg(slug)}`, signal, cache: cacheHints });
    },

    /**
     * Endpoint & Method: `GET /api/v1/admin/news` — "Danh sách tin admin gồm bản nháp" (Access JWT).
     * Input: same query as the public list (no `is_published` filter exists). Output: `200 NewsPage`.
     * Errors: 401, 422, 500.
     */
    adminList(query: NewsListQuery = {}, signal?: AbortSignal) {
      return t.request<NewsPage>({ path: `${API_PREFIX}/admin/news`, query: { ...query }, signal, auth: true });
    },

    /**
     * Endpoint & Method: `GET /api/v1/admin/news/{news_id}` — "Chi tiết tin admin" (Access JWT).
     * Output: `200 News` incl. drafts. Always load this before editing (never PUT from a list item).
     * Errors: 401, 404, 500.
     */
    getAdmin(id: number, signal?: AbortSignal) {
      return t.request<News>({ path: `${API_PREFIX}/admin/news/${seg(id)}`, signal, auth: true });
    },

    /**
     * Endpoint & Method: `GET /api/v1/admin/news/check-slug?slug=` — "Kiểm tra slug tin tức" (Access JWT).
     * Input: `slug` (1–260). Output: `200 SlugCheckResponse`. Errors: 401, 422, 500.
     */
    checkSlug(slug: string, signal?: AbortSignal) {
      return t.request<SlugCheckResponse>({ path: `${API_PREFIX}/admin/news/check-slug`, query: { slug }, signal, auth: true, retry: false });
    },

    /**
     * Endpoint & Method: `POST /api/v1/admin/news` — "Tạo tin tức" (Access JWT).
     * Input: JSON (no file) or multipart (with `thumbnail` File <= 5 MB):
     * `site_type, title(1–240), slug(1–260), content, is_published`.
     * Output: `201 News` (`published_at` set automatically when published).
     * Errors: 401, 409 `NEWS_SLUG_EXISTS`, 413, 415, 422, 500.
     * Flow: Zod `newsFormSchema` → `buildNewsBody` picks JSON/multipart → bearer → the browser transport asks the website to refresh tag `news`.
     */
    create(input: NewsWriteInput) {
      return t.request<News>({ method: "POST", path: `${API_PREFIX}/admin/news`, body: buildNewsBody(input), auth: true });
    },

    /**
     * Endpoint & Method: `PUT /api/v1/admin/news/{news_id}` — "Cập nhật tin tức" (Access JWT).
     * Input: same as create; thumbnail: no file + no flag → keep, file → replace,
     * `remove_thumbnail=true` → delete (never together with a file → 422).
     * `is_published` is ALWAYS sent (omitting it would unpublish).
     * Output: `200 News`. Errors: 401, 404, 409, 413, 415, 422, 500.
     */
    update(id: number, input: NewsWriteInput) {
      return t.request<News>({ method: "PUT", path: `${API_PREFIX}/admin/news/${seg(id)}`, body: buildNewsBody(input), auth: true });
    },

    /**
     * Endpoint & Method: `DELETE /api/v1/admin/news/{news_id}` — "Xóa tin tức" (Access JWT).
     * Output: `204`. Errors: 401, 404, 500.
     */
    remove(id: number) {
      return t.request<void>({ method: "DELETE", path: `${API_PREFIX}/admin/news/${seg(id)}`, auth: true });
    },
  };
}

export type NewsService = ReturnType<typeof createNewsService>;

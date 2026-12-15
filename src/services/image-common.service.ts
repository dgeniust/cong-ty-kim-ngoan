/**
 * Image Common endpoints: images stored by KEY (Admin → Thư viện ảnh). A website content field can hold a key
 * instead of a path; the website resolves all keys of a page in ONE list call (lib/image-common).
 * Contract: docs/IMAGE_COMMON_FRONTEND_INTEGRATION.md.
 */
import { API_PREFIX } from "@/lib/api/constants";
import { CACHE_TAGS, REVALIDATE } from "@/lib/api/cache";
import { seg, type ApiTransport } from "@/lib/api/http";
import type { ImageCommon, ImageCommonListQuery, ImageCommonPage } from "@/types/api";

export function createImageCommonService(t: ApiTransport) {
  return {
    /**
     * Endpoint & Method: `GET /api/v1/image_common` (Public). `keys` (≤ 100, CSV) and/or `prefix`, paged (≤ 100).
     * Server: cached with tag `image-common` (made stale at once after an upload/replace); `fresh` = no cache.
     */
    list(query: ImageCommonListQuery = {}, opts: { fresh?: boolean; signal?: AbortSignal } = {}) {
      return t.request<ImageCommonPage>({
        path: `${API_PREFIX}/image_common`,
        query: { ...query },
        signal: opts.signal,
        cache: opts.fresh ? "no-store" : { revalidate: REVALIDATE.imageCommon, tags: [CACHE_TAGS.imageCommon] },
      });
    },

    /** Endpoint & Method: `GET /api/v1/image_common/{key}` (Public), never cached. 404 when the key does not exist. */
    get(key: string, signal?: AbortSignal) {
      return t.request<ImageCommon>({ path: `${API_PREFIX}/image_common/${seg(key)}`, signal, cache: "no-store" });
    },

    /**
     * Endpoint & Method: `POST /api/v1/admin/image_common` (Access JWT, multipart `key` + `image`) → 201.
     * 409 IMAGE_COMMON_KEY_EXISTS (use `replace`), 413 too large, 415/422 bad file or key.
     */
    create(key: string, image: File | Blob) {
      const form = new FormData();
      form.append("key", key);
      form.append("image", image);
      return t.request<ImageCommon>({ method: "POST", path: `${API_PREFIX}/admin/image_common`, body: form, auth: true, retry: false });
    },

    /**
     * Endpoint & Method: `PUT /api/v1/admin/image_common/{key}` (Access JWT, multipart `image` only) → 200.
     * The new file gets a NEW url; the backend deletes the old file afterwards. 404 when the key does not exist.
     */
    replace(key: string, image: File | Blob) {
      const form = new FormData();
      form.append("image", image);
      return t.request<ImageCommon>({ method: "PUT", path: `${API_PREFIX}/admin/image_common/${seg(key)}`, body: form, auth: true, retry: false });
    },

    /**
     * Endpoint & Method: `DELETE /api/v1/admin/image_common/{key}` — "Xóa ảnh theo key" (Access JWT).
     * Deletes the record, the current file and any file still waiting for clean-up on R2. Output: `204` (empty).
     * Errors: 401, 404 (key does not exist), 422, 429, 500.
     */
    remove(key: string) {
      return t.request<void>({ method: "DELETE", path: `${API_PREFIX}/admin/image_common/${seg(key)}`, auth: true, retry: false });
    },
  };
}

export type ImageCommonService = ReturnType<typeof createImageCommonService>;

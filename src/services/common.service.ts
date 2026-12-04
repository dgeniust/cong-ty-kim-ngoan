/**
 * Key/value endpoints (backend tag `common`) used to store every editable text, image link and list
 * of the website (lib/common/registry.ts).
 */
import { API_PREFIX } from "@/lib/api/constants";
import { CACHE_TAGS, REVALIDATE } from "@/lib/api/cache";
import { seg, type ApiTransport } from "@/lib/api/http";
import type { CommonItem, CommonPage, CommonWrite } from "@/types/api";

export function createCommonService(t: ApiTransport) {
  return {
    /**
     * Endpoint & Method: `GET /api/v1/common` — list (Public). Sorted by key, `per_page` ≤ 100.
     * Server: cached with tag `common` (expired after every admin save); `fresh` = no cache (admin forms).
     */
    list(query: { page?: number; per_page?: number } = {}, opts: { fresh?: boolean; signal?: AbortSignal } = {}) {
      return t.request<CommonPage>({
        path: `${API_PREFIX}/common`,
        query: { ...query },
        signal: opts.signal,
        cache: opts.fresh ? "no-store" : { revalidate: REVALIDATE.common, tags: [CACHE_TAGS.common] },
      });
    },

    /** Endpoint & Method: `GET /api/v1/common/{key}` — one item (Public). 404 when the key does not exist. */
    get(key: string, signal?: AbortSignal) {
      return t.request<CommonItem>({ path: `${API_PREFIX}/common/${seg(key)}`, signal, cache: "no-store" });
    },

    /** Endpoint & Method: `POST /api/v1/admin/common` (Access JWT). 409 COMMON_KEY_EXISTS when the key exists. */
    create(body: CommonWrite) {
      return t.request<CommonItem>({ method: "POST", path: `${API_PREFIX}/admin/common`, body, auth: true });
    },

    /** Endpoint & Method: `PUT /api/v1/admin/common/{id}` (Access JWT). Full replacement of key + value. */
    update(id: number, body: CommonWrite) {
      return t.request<CommonItem>({ method: "PUT", path: `${API_PREFIX}/admin/common/${seg(id)}`, body, auth: true });
    },

    /** Endpoint & Method: `DELETE /api/v1/admin/common/{id}` (Access JWT). 204. */
    remove(id: number) {
      return t.request<void>({ method: "DELETE", path: `${API_PREFIX}/admin/common/${seg(id)}`, auth: true });
    },
  };
}

export type CommonService = ReturnType<typeof createCommonService>;

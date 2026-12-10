/**
 * Key/value endpoints (backend tag `common`) used to store every editable text, image link and list
 * of the website (lib/common/registry.ts). Contract: docs/COMMON_FRONTEND_INTEGRATION.md.
 *
 * Writes address the record by its KEY in the URL (encoded with `seg`) – there is no id lookup.
 * Public reads are cached on the server with tag `common` (REVALIDATE.common); admin reads pass `fresh`.
 */
import { API_PREFIX } from "@/lib/api/constants";
import { CACHE_TAGS, REVALIDATE } from "@/lib/api/cache";
import { seg, type ApiTransport } from "@/lib/api/http";
import type { CommonHistoryPage, CommonHistoryQuery, CommonItem, CommonListQuery, CommonPage, CommonUpdate, CommonWrite } from "@/types/api";

export function createCommonService(t: ApiTransport) {
  return {
    /**
     * Endpoint & Method: `GET /api/v1/common` — list (Public). Sorted by key, `per_page` ≤ 100, `revision` in the body.
     * Server: cached with tag `common` (marked stale after every admin save); `fresh` = no cache (admin screens).
     */
    list(query: CommonListQuery = {}, opts: { fresh?: boolean; signal?: AbortSignal } = {}) {
      return t.request<CommonPage>({
        path: `${API_PREFIX}/common`,
        query: { ...query },
        signal: opts.signal,
        cache: opts.fresh ? "no-store" : { revalidate: REVALIDATE.common, tags: [CACHE_TAGS.common] },
      });
    },

    /** Endpoint & Method: `GET /api/v1/common/{key}` — one item (Public), never cached. 404 when the key does not exist. */
    get(key: string, signal?: AbortSignal) {
      return t.request<CommonItem>({ path: `${API_PREFIX}/common/${seg(key)}`, signal, cache: "no-store" });
    },

    /** Endpoint & Method: `POST /api/v1/admin/common` (Access JWT) → 201. 409 COMMON_KEY_EXISTS when the key exists. */
    create(body: CommonWrite) {
      return t.request<CommonItem>({ method: "POST", path: `${API_PREFIX}/admin/common`, body, auth: true });
    },

    /**
     * Endpoint & Method: `PUT /api/v1/admin/common/{key}` (Access JWT) → 200. `body.value` replaces the whole value;
     * `body.key` renames. 404 when the key does not exist (PUT never creates).
     */
    update(key: string, body: CommonUpdate) {
      return t.request<CommonItem>({ method: "PUT", path: `${API_PREFIX}/admin/common/${seg(key)}`, body, auth: true });
    },

    /** Endpoint & Method: `DELETE /api/v1/admin/common/{key}` (Access JWT) → 204, empty body. 404 when missing. */
    remove(key: string) {
      return t.request<void>({ method: "DELETE", path: `${API_PREFIX}/admin/common/${seg(key)}`, auth: true });
    },

    /** Endpoint & Method: `GET /api/v1/admin/common/history` (Access JWT). Newest first; `key` = exact match. */
    history(query: CommonHistoryQuery = {}, signal?: AbortSignal) {
      return t.request<CommonHistoryPage>({ path: `${API_PREFIX}/admin/common/history`, query: { ...query }, signal, auth: true, cache: "no-store" });
    },

    /**
     * Endpoint & Method: `POST /api/v1/admin/common/history/{history_id}/restore` (Access JWT), no body → 200 item.
     * Writes the snapshot's key/value as a NEW version (re-creates a deleted key; its id may change).
     */
    restore(historyId: number) {
      return t.request<CommonItem>({ method: "POST", path: `${API_PREFIX}/admin/common/history/${seg(historyId)}/restore`, auth: true });
    },
  };
}

export type CommonService = ReturnType<typeof createCommonService>;

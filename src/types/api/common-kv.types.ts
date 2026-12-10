/**
 * Key/value store of the backend (`/api/v1/common`, tag "common") – docs/COMMON_FRONTEND_INTEGRATION.md.
 *
 * Public (no JWT):
 * - `GET /api/v1/common` – page sorted by key (`per_page` ≤ 100) + the global `revision`; filters `keys` (CSV, exact)
 *   and `prefix` (literal "starts with"), combined with AND. Sends `ETag`, `X-Common-Revision`, `Cache-Control: public, no-cache`.
 * - `GET /api/v1/common/{key}` – one item; key is case-sensitive; 404 when missing (a stored `null` is 200 + `value: null`).
 * Access JWT:
 * - `POST /api/v1/admin/common` `{ key, value }` → 201; existing key → 409 COMMON_KEY_EXISTS.
 * - `PUT /api/v1/admin/common/{key}` `{ value, key? }` → 200; full replacement of `value`; `key` only to rename; never creates.
 * - `DELETE /api/v1/admin/common/{key}` → 204 (history is kept).
 * - `GET /api/v1/admin/common/history` → page of snapshots, newest first; `POST …/history/{history_id}/restore` → 200 item.
 * The path is always the KEY (an all-digit path is the key "7", never id 7). Values are PUBLIC: never store secrets.
 */
import type { IsoDateTime, Paginated } from "./common.types";

/** Any JSON value the backend accepts (finite numbers only; `undefined` is not JSON). */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export interface CommonItem<V = JsonValue> {
  /** Internal id – read-only metadata, never used in URLs. */
  id: number;
  key: string;
  value: V;
  /** Version of this key: 1 when created, +1 after every successful write (also when the value did not change). */
  version: number;
  /** Admin id of the last write (`null` for old data or internal writes). */
  updated_by: number | null;
  created_at: IsoDateTime;
  updated_at: IsoDateTime;
}

/** Body of `POST /api/v1/admin/common`. */
export interface CommonWrite<V = JsonValue> {
  key: string;
  value: V;
}

/** Body of `PUT /api/v1/admin/common/{key}`: `value` replaces the whole stored JSON; `key` only when renaming. */
export interface CommonUpdate<V = JsonValue> {
  value: V;
  key?: string;
}

/** `GET /api/v1/common`: a normal page plus the global revision (+1 after every create/update/delete/restore). */
export interface CommonPage<V = JsonValue> extends Paginated<CommonItem<V>> {
  revision: number;
}

/** Query of `GET /api/v1/common`. Leave a filter out to disable it (an empty `keys`/`prefix` is a 422). */
export interface CommonListQuery {
  page?: number;
  per_page?: number;
  /** CSV of 1–100 exact keys (no spaces), e.g. `web.settings,web.hub.home`. */
  keys?: string;
  /** Literal, case-sensitive "starts with", e.g. `web.lopxe.` (no `%`/`*`). */
  prefix?: string;
}

export type CommonHistoryOperation = "baseline" | "create" | "update" | "delete" | "restore";

/** One snapshot of `GET /api/v1/admin/common/history`. `id` is the HISTORY id (use it to restore), not the item id. */
export interface CommonHistoryItem<V = JsonValue> extends CommonItem<V> {
  /** Id of the item the snapshot belongs to (that item may no longer exist). */
  common_id: number;
  /** Global revision at the time of the write. */
  revision: number;
  /** `delete` keeps the value just before the deletion. */
  operation: CommonHistoryOperation;
}

/** History pages have no global `revision` at the root (each snapshot has its own). */
export type CommonHistoryPage<V = JsonValue> = Paginated<CommonHistoryItem<V>>;

/** Query of `GET /api/v1/admin/common/history` (newest first). `key` is an exact match. */
export interface CommonHistoryQuery {
  key?: string;
  page?: number;
  per_page?: number;
}

/**
 * Key/value store of the backend (`/api/v1/common`, tag "common").
 *
 * - `GET /api/v1/common` (public): page of every item, sorted by key, `per_page` ≤ 100.
 * - `GET /api/v1/common/{key}` (public): one item; key is case-sensitive; 404 when missing.
 * - `POST /api/v1/admin/common` (access JWT): `{ key, value }`; duplicate key → 409 COMMON_KEY_EXISTS.
 * - `PUT /api/v1/admin/common/{id}` (access JWT): full replacement of `{ key, value }`.
 * - `DELETE /api/v1/admin/common/{id}` (access JWT): 204.
 * Values are PUBLIC (anyone can read them): never store secrets.
 */
import type { IsoDateTime, Paginated } from "./common.types";

/** Key: ASCII letters, digits, `_`, `.`, `-`; 1–160 characters. */
export const COMMON_KEY_PATTERN = /^[A-Za-z0-9_.-]{1,160}$/;

export interface CommonItem<V = unknown> {
  id: number;
  key: string;
  value: V;
  created_at: IsoDateTime;
  updated_at: IsoDateTime;
}

export type CommonPage = Paginated<CommonItem>;

export interface CommonWrite<V = unknown> {
  key: string;
  value: V;
}

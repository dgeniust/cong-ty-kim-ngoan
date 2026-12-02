/**
 * Category contract types.
 *
 * API Doc Reference: FRONTEND_API_INTEGRATION.md §3 schemas `Category`, `CategoryTree`;
 * §4 `GET /api/v1/categories*`, `POST|PUT|DELETE /api/v1/admin/categories*`.
 */
import type { SiteType } from "./common.types";

/** Flat category record (schema `Category`). */
export interface Category {
  id: number;
  site_type: SiteType;
  /** 1–160 chars. */
  name: string;
  /** 1–180 chars, pattern `^[a-z0-9]+(?:-[a-z0-9]+)*$`. */
  slug: string;
  /** Parent id, `null` for a root category. */
  parent_id: number | null;
}

/** Category with recursive children (schema `CategoryTree`). Leaves have `children: []`. */
export interface CategoryTree extends Category {
  children: CategoryTree[];
}

/** Query of `GET /api/v1/categories`. */
export interface CategoryListQuery {
  /** Omit to get every site type. Never send 0 / "all" / "null". */
  site_type?: SiteType;
  /** `true` returns only roots with recursive `children`; default flat list sorted by id asc. */
  tree?: boolean;
}

/**
 * Body of `POST /api/v1/admin/categories` and `PUT /api/v1/admin/categories/{id}`.
 * Write ONLY these fields — never send `id` or `children`.
 * On PUT: omit `parent_id` to keep the parent, `null` to move to root, an id to re-parent.
 */
export interface CategoryWriteRequest {
  site_type: SiteType;
  name: string;
  slug: string;
  parent_id?: number | null;
}

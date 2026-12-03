/**
 * Shared API contract types for the "Backend Phan Bon API".
 *
 * API Doc Reference: FRONTEND_API_INTEGRATION.md §1.2 (response shapes), §1.3 (site_type),
 * §1.6 (pagination & filters), §6.1 (error envelope).
 *
 * IMPORTANT: the backend does NOT wrap responses in a `{ data }` envelope. Lists of
 * categories are raw arrays, product/news lists are `Paginated<T>`, detail/create/update
 * return the resource object directly and DELETE returns `204 No Content`.
 */

/** Vertical ("chuyên trang") a record belongs to: 1 = fertilizer, 2 = steel, 3 = tires. */
export type SiteType = 1 | 2 | 3;

export const SITE_TYPES: readonly SiteType[] = [1, 2, 3] as const;

/** Human readable (Vietnamese) labels for each {@link SiteType}. */
export const SITE_TYPE_LABELS: Record<SiteType, string> = {
  1: "Phân bón",
  2: "Sắt thép",
  3: "Lốp xe",
};

/** Sort direction accepted by every paginated list endpoint. Backend default: `desc`. */
export type SortOrder = "asc" | "desc";

/** ISO 8601 timestamp string serialized by the backend in UTC (e.g. `2026-11-21T10:00:00Z`). */
export type IsoDateTime = string;

/**
 * Pagination envelope used by `GET /api/v1/products`, `GET /api/v1/news` and
 * `GET /api/v1/admin/news` (schemas `ProductPage` / `NewsPage`).
 * An out-of-range page returns `items: []` — it is NOT a 404.
 */
export interface Paginated<T> {
  items: T[];
  /** Current page, 1-based. */
  page: number;
  /** Items per page (1–100, default 20). */
  per_page: number;
  /** Total number of records matching the filter. */
  total: number;
  /** Total number of pages. */
  pages: number;
}

/** Common pagination query parameters (§1.6). */
export interface PaginationQuery {
  /** >= 1, default 1. */
  page?: number;
  /** 1–100, default 20. */
  per_page?: number;
  order?: SortOrder;
}

/** Error envelope returned by every non-2xx JSON response (schema `ApiErrorResponse`). */
export interface ApiErrorBody {
  /** Safe, user-displayable message (Vietnamese). */
  message: string;
  /** Stable machine-readable code, see {@link KnownErrorCode}. */
  error_code: string;
  /** Correlation id, also present in the `X-Request-ID` response header. */
  request_id: string | null;
  /** Validation details (422). Not guaranteed to be a field map — may be a string. */
  details?: unknown;
}

/** Error codes documented in FRONTEND_API_INTEGRATION.md §6.2, plus client-side codes. */
export type KnownErrorCode =
  // 400
  | "CURRENT_PASSWORD_INCORRECT"
  | "NEW_PASSWORD_UNCHANGED"
  | "CATEGORY_SELF_PARENT"
  | "CATEGORY_CYCLE"
  | "CATEGORY_PARENT_SITE_MISMATCH"
  | "CATEGORY_SITE_MISMATCH"
  | "PRODUCT_IMAGE_LIMIT"
  | "BAD_REQUEST"
  // 401 / 403
  | "INVALID_CREDENTIALS"
  | "AUTH_REQUIRED"
  | "ADMIN_NOT_AVAILABLE"
  | "FORBIDDEN"
  // 404
  | "NOT_FOUND"
  | "CATEGORY_PARENT_NOT_FOUND"
  | "CATEGORY_NOT_FOUND"
  // 405
  | "METHOD_NOT_ALLOWED"
  // 409
  | "CATEGORY_SLUG_EXISTS"
  | "PRODUCT_SLUG_EXISTS"
  | "NEWS_SLUG_EXISTS"
  | "CATEGORY_HAS_DEPENDENTS"
  | "CATEGORY_SITE_HAS_DEPENDENTS"
  // 413 / 415
  | "IMAGE_TOO_LARGE"
  | "REQUEST_ENTITY_TOO_LARGE"
  | "UNSUPPORTED_MEDIA_TYPE"
  // 422
  | "SLUG_INVALID"
  | "VALIDATION_ERROR"
  | "UNPROCESSABLE_ENTITY"
  | "IMAGE_INVALID"
  // 429 / 500
  | "TOO_MANY_REQUESTS"
  | "INTERNAL_ERROR"
  // Client-side only (never sent by the backend)
  | "NETWORK_ERROR"
  | "TIMEOUT"
  | "ABORTED"
  | "SESSION_EXPIRED"
  | "CSRF_REJECTED"
  | "UNKNOWN_ERROR";

/** `GET /api/v1/admin/{categories|products|news}/check-slug` response (schema `SlugCheckResponse`). */
export interface SlugCheckResponse {
  slug: string;
  /** `true` when the slug already exists in the same resource type (all site types, drafts included). */
  exists: boolean;
  /** `true` when the slug can be used right now. NOT a reservation — POST/PUT may still return 409. */
  available: boolean;
}

/** Generic `{ message }` response (schema `Message`). */
export interface MessageResponse {
  message: string;
}

/** `GET /health` response (schema `Health`). */
export interface HealthResponse {
  status: string;
}

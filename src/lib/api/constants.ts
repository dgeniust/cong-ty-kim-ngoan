/**
 * Isomorphic API constants (safe for both server and browser bundles).
 * Secrets and the backend origin live in `config.server.ts`, which is `server-only`.
 */
/** Business prefix already included in every endpoint path (§1.1). Never duplicate it. */
export const API_PREFIX = "/api/v1";

/** Same-origin BFF mount point that forwards to `${API_ORIGIN}${API_PREFIX}` with the admin token. */
export const BFF_PREFIX = "/api/bff";

/** Header the browser client must send to the BFF (forces a CORS preflight cross-origin → CSRF guard). */
export const CSRF_HEADER = "x-kn-csrf";
export const CSRF_HEADER_VALUE = "1";

/** Default request timeout. */
export const DEFAULT_TIMEOUT_MS = 15_000;
/** Uploads can be large (up to 52 MB per request), give them more time. */
export const UPLOAD_TIMEOUT_MS = 120_000;

/** Pagination limits enforced by the backend (§1.6). */
export const MAX_PER_PAGE = 100;
export const DEFAULT_PER_PAGE = 20;

/** Upload limits (§5.1). */
export const MAX_IMAGE_BYTES = 5_000_000;
export const MAX_PRODUCT_IMAGES = 10;
export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp", "image/avif"] as const;

/** Slug rules (§1.5). */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const SLUG_MAX_LENGTH = { category: 180, product: 220, news: 260 } as const;

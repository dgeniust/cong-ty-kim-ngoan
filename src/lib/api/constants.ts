/**
 * Isomorphic API constants (safe for both server and browser bundles).
 * The backend origin is configured once in API_ORIGIN (server: lib/env.ts; browser: NEXT_PUBLIC_API_ORIGIN,
 * inlined by next.config.ts).
 */
/** Business prefix already included in every endpoint path (§1.1). Never duplicate it. */
export const API_PREFIX = "/api/v1";

/** Default request timeout. */
export const DEFAULT_TIMEOUT_MS = 15_000;
/** Uploads can be large (up to 52 MB per request), give them more time. */
export const UPLOAD_TIMEOUT_MS = 120_000;

/** Pagination limits enforced by the backend (§1.6). */
export const MAX_PER_PAGE = 100;

/** Upload limits (§5.1). */
export const MAX_IMAGE_BYTES = 5_000_000;
/** Largest photo the admin may PICK: JPEG/PNG/WebP above ~1.5 MB or 2000 px are shrunk to WebP in the browser
 *  before upload (services/upload.service.ts optimizeImage), so a 12 MB phone photo still fits MAX_IMAGE_BYTES. */
export const MAX_SOURCE_IMAGE_BYTES = 25_000_000;
export const SHRINKABLE_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_PRODUCT_IMAGES = 10;
export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp", "image/avif"] as const;

/** Slug rules (§1.5). */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const SLUG_MAX_LENGTH = { category: 180, product: 220, news: 260 } as const;

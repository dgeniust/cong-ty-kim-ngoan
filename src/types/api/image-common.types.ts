/**
 * Image Common (backend tag `image_common`): one public image per KEY on Cloudflare R2.
 * Contract: docs/IMAGE_COMMON_FRONTEND_INTEGRATION.md.
 */

/** `GET /api/v1/image_common/{key}`, POST/PUT answers. */
export interface ImageCommon {
  key: string;
  image_url: string;
}

/** `GET /api/v1/image_common` – sorted by key, default 20 / page, max 100. Missing keys are simply absent. */
export interface ImageCommonPage {
  items: ImageCommon[];
  page: number;
  per_page: number;
  total: number;
  pages: number;
}

/** `keys` = 1–100 exact keys as CSV (no spaces); `prefix` = starts-with; both = intersection; none = everything. */
export interface ImageCommonListQuery {
  keys?: string;
  prefix?: string;
  page?: number;
  per_page?: number;
}

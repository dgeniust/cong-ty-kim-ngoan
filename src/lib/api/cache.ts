/**
 * Cache tags and revalidation windows for public, SEO-critical data fetched in Server Components.
 *
 * Image links: product/news payloads contain presigned bucket links that expire after 16 min, but pages never
 * show them – they are rewritten to permanent `/media/…` links (lib/media/url.ts). So the cache lifetime no
 * longer depends on the link lifetime and pages can be cached long.
 *
 * After every successful admin mutation the website invalidates the matching tag (refreshPublicCacheAction, called
 * by the browser transport). The admin itself never reads these caches (it uses the authenticated /admin/* APIs),
 * so the profile below is chosen for VISITORS.
 */
export const CACHE_TAGS = {
  categories: "categories",
  products: "products",
  news: "news",
  /** Website content stored as key/value in `/api/v1/common` (lib/common). */
  common: "common",
  /** Image links by key (`/api/v1/image_common`), used by website content fields that hold a key (lib/image-common). */
  imageCommon: "image-common",
} as const;

export type CacheTag = (typeof CACHE_TAGS)[keyof typeof CACHE_TAGS];

/** Backend resources the admin writes; each maps to the public cache tags it changes. */
export type AdminResource = "categories" | "products" | "news" | "common" | "image_common";

/**
 * How a tag is invalidated after a save:
 * - "max": stale-while-revalidate – visitors keep the previous (good) page while the new one is built in the
 *   background, and a failing reload never replaces it. The change shows from the next request after the rebuild.
 * - `{ expire: 0 }`: the next visitor WAITS while the page is rebuilt from the backend.
 *
 * Products and categories use "max": with `{ expire: 0 }` every admin save made the next visitor of any product
 * page wait for a full rebuild (2–3 s of backend calls) – the "click a product, nothing happens for 2–3 s" bug.
 * News keeps `{ expire: 0 }`: a published/unpublished article must be right on the very next visit, and its pages
 * are cheap to rebuild (one detail + one list call, in parallel).
 */
export const INVALIDATION_PROFILE: Record<AdminResource, "max" | { expire: number }> = {
  categories: "max",
  products: "max",
  news: { expire: 0 },
  common: "max",
  // a replaced image gets a NEW url and the backend deletes the old file: a stale page would show a dead image,
  // so the next visitor waits for the rebuild (rare action, cheap rebuild)
  image_common: { expire: 0 },
};

export const REVALIDATE = {
  /** No image URLs inside — safe to cache longer. */
  categories: 600,
  /**
   * 1 h. Pages only contain permanent image links, and every admin save marks the tag stale at once,
   * so this is just a safety net for changes made outside this website.
   */
  products: 3600,
  news: 3600,
  /**
   * 1 day (docs/API-common-field-cach-tai-giai-phap-cache.md). Freshness comes from the admin save, which marks the
   * tag stale with the "max" profile (stale-while-revalidate). The lifetime only bounds edits made outside this website.
   */
  common: 86_400,
  /** 1 day, like `common`: freshness comes from the upload/replace in the admin, which expires the tag at once. */
  imageCommon: 86_400,
} as const;

/**
 * Which public tags become stale after a mutation on a given admin resource.
 * Category changes also touch products because product payloads embed `category`.
 */
export const TAGS_TO_INVALIDATE: Record<AdminResource, CacheTag[]> = {
  categories: [CACHE_TAGS.categories, CACHE_TAGS.products],
  products: [CACHE_TAGS.products],
  news: [CACHE_TAGS.news],
  common: [CACHE_TAGS.common],
  image_common: [CACHE_TAGS.imageCommon],
};

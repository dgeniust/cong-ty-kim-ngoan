/**
 * Cache tags and revalidation windows for public, SEO-critical data fetched in Server Components.
 *
 * Image links: product/news payloads contain presigned bucket links that expire after 16 min, but pages never
 * show them – they are rewritten to permanent `/media/…` links (lib/media/url.ts). So the cache lifetime no
 * longer depends on the link lifetime and pages can be cached long.
 *
 * After every successful admin mutation the website expires the matching tag (refreshPublicCacheAction, called by the browser transport), so
 * editors see their own writes immediately (read-your-own-writes).
 */
export const CACHE_TAGS = {
  categories: "categories",
  products: "products",
  news: "news",
  /** Website content stored as key/value in `/api/v1/common` (lib/common). */
  common: "common",
} as const;

export type CacheTag = (typeof CACHE_TAGS)[keyof typeof CACHE_TAGS];

/** Backend resources the admin writes; each maps to the public cache tags it changes. */
export type AdminResource = "categories" | "products" | "news" | "common";

/**
 * How a tag is invalidated after a save:
 * - "max": stale-while-revalidate – visitors keep the previous (good) data while the new one loads in the background,
 *   and a failing reload never replaces it. Used for website content, which must never disappear.
 * - `{ expire: 0 }`: the next request waits for fresh data (read-your-own-writes for catalogue edits).
 */
export const INVALIDATION_PROFILE: Record<AdminResource, "max" | { expire: number }> = {
  categories: { expire: 0 },
  products: { expire: 0 },
  news: { expire: 0 },
  common: "max",
};

export const REVALIDATE = {
  /** No image URLs inside — safe to cache longer. */
  categories: 600,
  /**
   * 1 h. Pages only contain permanent image links, and every admin save expires the tag at once
   * (read-your-own-writes), so this is just a safety net for changes made outside this website.
   */
  products: 3600,
  news: 3600,
  /**
   * 1 day (docs/API-common-field-cach-tai-giai-phap-cache.md). Freshness comes from the admin save, which marks the
   * tag stale with the "max" profile (stale-while-revalidate). The lifetime only bounds edits made outside this website.
   */
  common: 86_400,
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
};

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

export const REVALIDATE = {
  /** No image URLs inside — safe to cache longer. */
  categories: 600,
  /**
   * 1 h. Pages only contain permanent image links, and every admin save expires the tag at once
   * (read-your-own-writes), so this is just a safety net for changes made outside this website.
   */
  products: 3600,
  news: 3600,
  /** Text/links only; expired at once after every admin save, so it can be cached longer. */
  common: 300,
} as const;

/**
 * Which public tags become stale after a mutation on a given admin resource.
 * Category changes also touch products because product payloads embed `category`.
 */
export const TAGS_TO_INVALIDATE: Record<"categories" | "products" | "news" | "common", CacheTag[]> = {
  categories: [CACHE_TAGS.categories, CACHE_TAGS.products],
  products: [CACHE_TAGS.products],
  news: [CACHE_TAGS.news],
  common: [CACHE_TAGS.common],
};

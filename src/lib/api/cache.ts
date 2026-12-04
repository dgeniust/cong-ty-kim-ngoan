/**
 * Cache tags and revalidation windows for public, SEO-critical data fetched in Server Components.
 *
 * Why the windows are short for image-bearing data: product/news image URLs are presigned and
 * expire (~960 s after signing, and the backend may hand out a URL that is already up to 900 s
 * old — §5.1). A page cached longer than the URL lifetime would render broken images, so
 * resources that embed image URLs are revalidated every 60 s. Categories carry no URLs and can
 * be cached longer.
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
   * Contains presigned image URLs (valid 960 s). Every refresh re-signs them, and a re-signed URL is a NEW
   * entry for the image optimizer (which must download + resize the photo again → slow first image load).
   * 420 s keeps the same URLs – hence warm, already-resized images – for 7 min, while `expireTime` (780 s,
   * next.config.ts) guarantees no page is ever served with links older than 13 min (< 16 min validity).
   * Admin saves still update the site immediately (tag invalidation).
   */
  products: 420,
  news: 420,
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

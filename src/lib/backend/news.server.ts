import "server-only";

/**
 * Backend → app adapter for news ("tin-tuc" articles of the three sector sites).
 *
 * Backend fields: title, slug, content (string), thumbnail, is_published, published_at.
 * Not in the backend (left empty, UI commented out – TODO(BE)): excerpt, author, tags, illustration.
 * `content` is stored with the block codec in content-codec.ts, so admin-written blocks round-trip.
 *
 * Public: GET /api/v1/news(+/{slug}) — published only, cached (tag `news`, 60 s).
 * Admin reads (drafts) are done by the browser with the admin token (components/admin/article-manager.tsx).
 * Mapping backend → app shape: lib/backend/news-mapper.ts (shared with the browser).
 */
import { cache } from "react";
import { MAX_PER_PAGE } from "@/lib/api/constants";
import { isApiError } from "@/lib/api/errors";
import { serverApi } from "@/lib/api/server";
import { SITE_TYPE_OF } from "@/lib/api/site-map";
import type { ArticleSite } from "@/lib/articles/schema";
import type { News, NewsListItem, NewsPage } from "@/types/api";
export { toArticle, type BeArticle } from "./news-mapper";

const MAX_PAGES = 10;

/** Page 1 tells the page count; the other pages (at most MAX_PAGES) are then read IN PARALLEL, kept in page order. */
async function collect(load: (page: number) => Promise<NewsPage>): Promise<NewsListItem[]> {
  const first = await load(1);
  const last = Math.min(first.pages, MAX_PAGES);
  const rest = await Promise.all(Array.from({ length: Math.max(0, last - 1) }, (_, i) => load(i + 2)));
  return [first, ...rest].flatMap((res) => res.items);
}

/** Published news of a site (public endpoint). */
export const fetchPublishedNews = cache((site: ArticleSite) =>
  collect((page) => serverApi.news.list({ site_type: SITE_TYPE_OF[site], page, per_page: MAX_PER_PAGE, sort_by: "published_at", order: "desc" })),
);

/** Published article by slug, `null` on 404 (drafts also 404) or other site. */
export const fetchPublishedNewsItem = cache(async (site: ArticleSite, slug: string): Promise<News | null> => {
  try {
    const n = await serverApi.news.getBySlug(slug);
    return n.site_type === SITE_TYPE_OF[site] ? n : null;
  } catch (e) {
    if (isApiError(e) && e.status === 404) return null;
    throw e;
  }
});


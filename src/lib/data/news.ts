import "server-only";
import { getPublishedArticle, getPublishedArticles } from "@/lib/articles/server";
import { ARTICLE_SITES } from "@/lib/articles/schema";
import { VERTICALS, type VerticalId } from "@/lib/verticals";
import type { NewsItem } from "@/types/catalog";
import type { BeArticle } from "@/lib/backend/news.server";

type NewsQuery = { site?: VerticalId; limit?: number };

/**
 * Single news source for the whole system.
 *  - Landing hub:  getNews()          -> every sector site
 *  - Sector site:  getNews({ site })  -> filtered to that site
 * Reads the article store (lib/articles/server.ts → backend `GET /api/v1/news` when API_ORIGIN is set):
 * published "tin-tuc" articles only, drafts are hidden. List items carry no body (`content: []`);
 * use getNewsItem() for the full article.
 */
export async function getNews({ site, limit }: NewsQuery = {}): Promise<NewsItem[]> {
  const sites = site ? [site] : ARTICLE_SITES;
  const lists = await Promise.all(sites.map((s) => getPublishedArticles(s, "tin-tuc")));
  const all = lists
    .flat()
    .sort((a, b) => b.date.localeCompare(a.date))
    .map(toNewsItem);
  return limit ? all.slice(0, limit) : all;
}

/** Published article → news list item (no body). */
export function toNewsItem({ site: s, slug, title, excerpt, cover, art, date, author, readingMinutes, tags, content }: BeArticle): NewsItem {
  return { site: s, slug, title, excerpt, cover, art, date, author, readingMinutes, tags, content, href: `${VERTICALS[s].base}/tin-tuc/${slug}` };
}

/** Full article (with content) – `GET /api/v1/news/{slug}` when the backend is enabled. */
export async function getNewsItem(site: VerticalId, slug: string): Promise<NewsItem | undefined> {
  const a = await getPublishedArticle(site, "tin-tuc", slug);
  if (!a) return undefined;
  const { site: s, title, excerpt, cover, art, date, author, readingMinutes, tags, content, html } = a;
  return { site: s, slug, title, excerpt, cover, art, date, author, readingMinutes, tags, content, html, href: `${VERTICALS[s].base}/tin-tuc/${slug}` };
}

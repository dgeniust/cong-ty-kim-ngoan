import "server-only";

/**
 * Backend → app adapter for news ("tin-tuc" articles of the three sector sites).
 *
 * Backend fields: title, slug, content (string), thumbnail, is_published, published_at.
 * Not in the backend (left empty, UI commented out – TODO(BE)): excerpt, author, tags, illustration.
 * `content` is stored with the block codec in content-codec.ts, so admin-written blocks round-trip.
 *
 * Public: GET /api/v1/news(+/{slug}) — published only, cached (tag `news`, 60 s).
 * Admin:  GET /api/v1/admin/news(+/{id}) — drafts included, bearer token, never cached.
 */
import { cache } from "react";
import { MAX_PER_PAGE } from "@/lib/api/constants";
import { isApiError } from "@/lib/api/errors";
import { serverApi } from "@/lib/api/server";
import { SITE_TYPE_OF } from "@/lib/api/site-map";
import type { ArticleSite, StoredArticle } from "@/lib/articles/schema";
import { readingMinutes } from "@/lib/articles/schema";
import type { News, NewsListItem, NewsPage } from "@/types/api";
import { decodeContent, excerptFromBlocks } from "./content-codec";

/** Article as used by the app, plus the backend id when it comes from the API. */
export type BeArticle = StoredArticle & { beId?: number };

const MAX_PAGES = 10;

async function collect(load: (page: number) => Promise<NewsPage>): Promise<NewsListItem[]> {
  const out: NewsListItem[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const res = await load(page);
    out.push(...res.items);
    if (page >= res.pages) break;
  }
  return out;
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

/** Every news item of a site incl. drafts (admin endpoint, requires the admin session). */
export const fetchAdminNews = cache((site: ArticleSite) =>
  collect((page) => serverApi.news.adminList({ site_type: SITE_TYPE_OF[site], page, per_page: MAX_PER_PAGE, sort_by: "updated_at", order: "desc" })),
);

/** Admin details (with content) for a list of ids, max 5 requests in flight. */
export async function fetchAdminNewsDetails(ids: number[]): Promise<News[]> {
  const out: News[] = [];
  for (let i = 0; i < ids.length; i += 5) {
    out.push(...(await Promise.all(ids.slice(i, i + 5).map((id) => serverApi.news.getAdmin(id)))));
  }
  return out;
}

/**
 * Map a backend news item to the app's article shape. Backend data only: fields the backend does not have
 * (excerpt, author, tags, illustration) are derived or empty – their UI is commented out (TODO(BE)).
 */
export function toArticle(site: ArticleSite, be: NewsListItem | News): BeArticle {
  const content = "content" in be ? decodeContent(be.content) : [];
  return {
    beId: be.id,
    site,
    section: "tin-tuc",
    slug: be.slug,
    title: be.title,
    cover: be.thumbnail ?? undefined,
    date: (be.published_at ?? be.updated_at ?? be.created_at).slice(0, 10),
    draft: !be.is_published,
    content,
    // derived from the backend content when it is loaded (detail); list items have no content
    readingMinutes: content.length ? readingMinutes(content) : 0,
    excerpt: excerptFromBlocks(content),
    // TODO(BE): not in the backend yet
    author: "",
    tags: [],
  };
}

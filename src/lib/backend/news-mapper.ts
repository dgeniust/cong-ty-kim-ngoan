/**
 * Backend news → app article shape. Isomorphic: used by the public pages (server) and by the admin
 * article editor (browser, which loads drafts with the admin token).
 */
import type { ArticleSite, StoredArticle } from "@/lib/articles/schema";
import { readingMinutes } from "@/lib/articles/schema";
import type { News, NewsListItem } from "@/types/api";
import { decodeContent, excerptFromBlocks } from "./content-codec";

/** Article as used by the app, plus the backend id when it comes from the API. */
export type BeArticle = StoredArticle & { beId?: number };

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

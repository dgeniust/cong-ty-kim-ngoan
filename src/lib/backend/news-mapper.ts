/**
 * Backend news → app article shape. Isomorphic: used by the public pages (server) and by the admin
 * article editor (browser, which loads drafts with the admin token).
 */
import type { ArticleSite, StoredArticle } from "@/lib/articles/schema";
import { readingMinutes } from "@/lib/articles/schema";
import type { News, NewsListItem } from "@/types/api";
import { decodeContent } from "./content-codec";
import { blocksToHtml } from "@/lib/rich-text/blocks";
import { isRichHtml, richTextToPlain } from "@/lib/rich-text/format";

/** Article as used by the app, plus the backend id when it comes from the API. */
export type BeArticle = StoredArticle & { beId?: number };

/**
 * Map a backend news item to the app's article shape. Backend data only: fields the backend does not have
 * (excerpt, author, tags, illustration) are derived or empty – their UI is commented out (TODO(BE)).
 */
export function toArticle(site: ArticleSite, be: NewsListItem | News): BeArticle {
  // news body: HTML from the rich editor; older posts written with the block editor (text codec) are
  // converted, so they open in the rich editor unchanged. NOT sanitized here – done where it is rendered.
  const raw = "content" in be ? (be.content ?? "") : "";
  const html = raw ? (isRichHtml(raw) ? raw : blocksToHtml(decodeContent(raw))) : "";
  const plain = richTextToPlain(html);
  const content: StoredArticle["content"] = [];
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
    html,
    // derived from the backend content when it is loaded (detail); list items have no content
    readingMinutes: plain ? readingMinutes([], html) : 0,
    excerpt: plain.length > 200 ? `${plain.slice(0, 197).replace(/\s+\S*$/, "")}…` : plain,
    // TODO(BE): not in the backend yet
    author: "",
    tags: [],
  };
}

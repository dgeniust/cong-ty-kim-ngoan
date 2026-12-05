import "server-only";
import { cache } from "react";
import { getWebContent } from "@/lib/common/server";
import { sanitizeRichText } from "@/lib/rich-text/sanitize.server";
import { externalizeInlineImages } from "@/lib/rich-text/inline-images.server";
import { toMediaUrl } from "@/lib/media/url";
import { fetchPublishedNews, fetchPublishedNewsItem, toArticle, type BeArticle } from "@/lib/backend/news.server";
import type { Article, ArticleSection } from "@/types/phanbon";
import type { ArticleSite, StoredArticle } from "./schema";

/**
 * Article access for the three sector sites.
 *
 * - "tin-tuc" (news) → backend ONLY (`GET /api/v1/news`; drafts are read by the admin's browser). No sample data,
 *   no local fallback: an empty backend shows "no articles", a failing backend shows the error page.
 * - "gioi-thieu" / "dich-vu" (local sections) → backend key/value store "web.{site}.articles" (lib/common).
 *   "dich-vu" is temporarily hidden.
 */
const newestFirst = (a: StoredArticle, b: StoredArticle) => b.date.localeCompare(a.date);

/**
 * Local articles of a site (Giới thiệu, Dịch vụ), drafts included. Stored in the backend key/value store
 * under "web.{site}.articles" (Admin → Bài viết); lib/mock/articles.ts is the fertilizer default.
 */
export const getLocalArticles = cache(async (site: ArticleSite): Promise<StoredArticle[]> =>
  (await getWebContent(`web.${site}.articles`)).filter((a) => a.section !== "tin-tuc"),
);

/**
 * Article counts for the admin sidebar / overview, from what the server may read without a token:
 * published news (public API) + local articles. News drafts are only visible in the article screen
 * (the browser loads them with the admin token).
 */
export async function countArticles(site: ArticleSite): Promise<{ published: number; drafts: number; total: number }> {
  const [news, local] = await Promise.all([fetchPublishedNews(site), getLocalArticles(site)]);
  const drafts = local.filter((a) => a.draft).length;
  return { published: news.length + local.length - drafts, drafts, total: news.length + local.length };
}

/** Backend news → article for public pages: the cover uses the permanent `/media/…` link (lib/media/url.ts). */
function publicArticle(site: ArticleSite, n: Parameters<typeof toArticle>[1]): BeArticle {
  const a = toArticle(site, n);
  return { ...a, cover: toMediaUrl(a.cover) };
}

/** Published articles of a site (optionally one section), newest first – what the website shows. */
export async function getPublishedArticles(site: ArticleSite, section?: ArticleSection): Promise<BeArticle[]> {
  const local = (await getLocalArticles(site)).filter((a) => !a.draft && (!section || a.section === section));
  const news = !section || section === "tin-tuc" ? (await fetchPublishedNews(site)).map((n) => publicArticle(site, n)) : [];
  return [...news, ...local].sort(newestFirst);
}

/**
 * One published article as the website shows it.
 * Input: site, section and slug. Output: the article, or `undefined` when missing or a draft.
 * News (`tin-tuc`) comes from the backend (`GET /api/v1/news/{slug}`); other sections from the local store.
 */
export async function getPublishedArticle(site: ArticleSite, section: ArticleSection, slug: string): Promise<BeArticle | undefined> {
  if (section === "tin-tuc") {
    const be = await fetchPublishedNewsItem(site, slug);
    if (!be) return undefined;
    const article = publicArticle(site, be);
    // the backend stores the body as-is: sanitize with the "article" allowlist before any page renders it
    // images stored as text in the body are served from /anh-noi-dung/tin-tuc/… (cacheable), not inside the page
    return { ...article, html: externalizeInlineImages(sanitizeRichText(article.html, "article"), { kind: "tin-tuc", slug }) };
  }
  return (await getLocalArticles(site)).find((a) => !a.draft && a.section === section && a.slug === slug);
}

/* ---- fertilizer helpers: same shape as the old lib/mock/articles getters ---- */

export const getFertilizerArticles = async (section: ArticleSection) => (await getPublishedArticles("phanbon", section)) as Article[];
/** One published fertilizer-site article of `section` (same shape as the old mock getter). */
export const getFertilizerArticle = async (section: ArticleSection, slug: string) => (await getPublishedArticle("phanbon", section, slug)) as Article | undefined;

import "server-only";
import { cache } from "react";
import { z } from "zod";
import { articles as localSeed } from "@/lib/mock/articles";
import { readJson, writeJson } from "@/lib/store/json-file";
import { fetchAdminNews, fetchAdminNewsDetails, fetchPublishedNews, fetchPublishedNewsItem, toArticle, type BeArticle } from "@/lib/backend/news.server";
import type { Article, ArticleSection } from "@/types/phanbon";
import { articleSchema, type ArticleSite, type StoredArticle } from "./schema";

/**
 * Article access for the three sector sites.
 *
 * - "tin-tuc" (news) → backend ONLY (`GET /api/v1/news`, admin `GET /api/v1/admin/news`). No sample data,
 *   no local fallback: an empty backend shows "no articles", a failing backend shows the error page.
 * - "gioi-thieu" (fertilizer "About" articles) → the backend has no such resource: they stay in the local
 *   store data/articles-phanbon.json (company copy, not mock data). "dich-vu" is temporarily hidden.
 */
const file = (site: ArticleSite) => `articles-${site}.json`;

/** Local (non-backend) sections only – any old "tin-tuc" entries in the local store are ignored. */
const LOCAL_SEED: Record<ArticleSite, StoredArticle[]> = {
  phanbon: localSeed.filter((a) => a.section !== "tin-tuc").map((a) => ({ ...a, site: "phanbon" as const })),
  lopxe: [],
  satthep: [],
};

const newestFirst = (a: StoredArticle, b: StoredArticle) => b.date.localeCompare(a.date);

/** Local store of a site: non-news sections only (Giới thiệu, Dịch vụ), drafts included. */
export const getLocalArticles = cache(async (site: ArticleSite): Promise<StoredArticle[]> => {
  const raw = await readJson(file(site));
  if (raw === undefined) return LOCAL_SEED[site];
  const parsed = z.array(articleSchema).safeParse(raw);
  if (parsed.success) return parsed.data.filter((a) => a.section !== "tin-tuc");
  console.warn(`[articles] articles-${site}.json không hợp lệ, dùng nội dung mặc định`, parsed.error.issues[0]);
  return LOCAL_SEED[site];
});

/**
 * Every article of a site, drafts included (admin). News comes from the admin API; with `withContent`
 * each news item's full content is loaded too (needed by the editor; the list endpoint has no content).
 */
export async function getAllArticles(site: ArticleSite, { withContent = false } = {}): Promise<BeArticle[]> {
  const list = await fetchAdminNews(site);
  const news = (withContent ? await fetchAdminNewsDetails(list.map((n) => n.id)) : list).map((n) => toArticle(site, n));
  return [...news, ...(await getLocalArticles(site))];
}

/** Published articles of a site (optionally one section), newest first – what the website shows. */
export async function getPublishedArticles(site: ArticleSite, section?: ArticleSection): Promise<BeArticle[]> {
  const local = (await getLocalArticles(site)).filter((a) => !a.draft && (!section || a.section === section));
  const news = !section || section === "tin-tuc" ? (await fetchPublishedNews(site)).map((n) => toArticle(site, n)) : [];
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
    return be ? toArticle(site, be) : undefined;
  }
  return (await getLocalArticles(site)).find((a) => !a.draft && a.section === section && a.slug === slug);
}

/* ---- fertilizer helpers: same shape as the old lib/mock/articles getters ---- */

export const getFertilizerArticles = async (section: ArticleSection) => (await getPublishedArticles("phanbon", section)) as Article[];
/** One published fertilizer-site article of `section` (same shape as the old mock getter). */
export const getFertilizerArticle = async (section: ArticleSection, slug: string) => (await getPublishedArticle("phanbon", section, slug)) as Article | undefined;

/**
 * Persist the LOCAL sections of a site's articles (about, services…). News is skipped because it
 * lives in the backend.
 */
export const saveArticles = (site: ArticleSite, list: StoredArticle[]) => writeJson(file(site), list.filter((a) => a.section !== "tin-tuc"));

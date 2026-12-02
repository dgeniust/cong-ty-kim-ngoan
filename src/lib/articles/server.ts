import "server-only";
import { cache } from "react";
import { z } from "zod";
import { articles as fertilizerSeed } from "@/lib/mock/articles";
import { readJson, writeJson } from "@/lib/store/json-file";
import { isBackendEnabled } from "@/lib/env";
import { withLocalFallback } from "@/lib/backend/catalog.server";
import { fetchAdminNews, fetchAdminNewsDetails, fetchPublishedNews, fetchPublishedNewsItem, mergeNews, toArticle, type BeArticle } from "@/lib/backend/news.server";
import type { Article, ArticleSection } from "@/types/phanbon";
import { articleSchema, type ArticleSite, type StoredArticle } from "./schema";
import { CATALOG_NEWS_SEED } from "./seed";

/**
 * Article access for the three sector sites.
 *
 * - "tin-tuc" (news) → backend API is the source of truth when API_ORIGIN is set (see lib/backend/news.server.ts);
 *   excerpt/author/tags/illustration are not in the backend and are merged from the local store (red in the UI).
 * - "dich-vu", "gioi-thieu" (fertilizer) → the backend has no such resource: they stay in the local store
 *   data/articles-{site}.json, seeded from the sample data (marked "Chưa dùng BE" in the UI).
 * Without API_ORIGIN, or when the backend is unreachable, everything falls back to the local store.
 */
const file = (site: ArticleSite) => `articles-${site}.json`;

const SEED: Record<ArticleSite, StoredArticle[]> = {
  phanbon: fertilizerSeed.map((a) => ({ ...a, site: "phanbon" as const })),
  lopxe: CATALOG_NEWS_SEED.filter((n) => n.site === "lopxe").map((n) => ({ ...n, site: "lopxe" as const, section: "tin-tuc" as const })),
  satthep: CATALOG_NEWS_SEED.filter((n) => n.site === "satthep").map((n) => ({ ...n, site: "satthep" as const, section: "tin-tuc" as const })),
};

const newestFirst = (a: StoredArticle, b: StoredArticle) => b.date.localeCompare(a.date);

/** Local store of a site (every section, drafts included). Also holds the non-backend fields of news. */
export const getLocalArticles = cache(async (site: ArticleSite): Promise<StoredArticle[]> => {
  const raw = await readJson(file(site));
  if (raw === undefined) return SEED[site];
  const parsed = z.array(articleSchema).safeParse(raw);
  if (parsed.success) return parsed.data;
  console.warn(`[articles] articles-${site}.json không hợp lệ, dùng dữ liệu mẫu`, parsed.error.issues[0]);
  return SEED[site];
});

/**
 * Every article of a site, drafts included (admin). News comes from the admin API; with `withContent`
 * each news item's full content is loaded too (needed by the editor; the list endpoint has no content).
 */
export async function getAllArticles(site: ArticleSite, { withContent = false } = {}): Promise<BeArticle[]> {
  const local = await getLocalArticles(site);
  if (!isBackendEnabled()) return local;
  const others = local.filter((a) => a.section !== "tin-tuc");
  const news = await withLocalFallback(
    `Tin tức admin ${site}`,
    async () => {
      const list = await fetchAdminNews(site);
      const items = withContent ? await fetchAdminNewsDetails(list.map((n) => n.id)) : list;
      return mergeNews(site, items, local);
    },
    () => local.filter((a) => a.section === "tin-tuc"),
  );
  return [...news, ...others];
}

/** Published articles of a site (optionally one section), newest first – what the website shows. */
export async function getPublishedArticles(site: ArticleSite, section?: ArticleSection): Promise<BeArticle[]> {
  const local = await getLocalArticles(site);
  const localPublished = local.filter((a) => !a.draft && (!section || a.section === section));
  if (!isBackendEnabled() || (section && section !== "tin-tuc")) return localPublished.sort(newestFirst);
  const others = localPublished.filter((a) => a.section !== "tin-tuc");
  const news = await withLocalFallback(
    `Tin tức ${site}`,
    async () => mergeNews(site, await fetchPublishedNews(site), local),
    () => localPublished.filter((a) => a.section === "tin-tuc"),
  );
  return [...news, ...others].sort(newestFirst);
}

export async function getPublishedArticle(site: ArticleSite, section: ArticleSection, slug: string): Promise<BeArticle | undefined> {
  const local = await getLocalArticles(site);
  const fromLocal = () => local.find((a) => !a.draft && a.section === section && a.slug === slug);
  if (!isBackendEnabled() || section !== "tin-tuc") return fromLocal();
  return withLocalFallback(
    `Bài viết ${site}/${slug}`,
    async () => {
      const be = await fetchPublishedNewsItem(site, slug);
      return be ? toArticle(site, be, local.find((a) => a.section === "tin-tuc" && a.slug === slug)) : undefined;
    },
    fromLocal,
  );
}

/* ---- fertilizer helpers: same shape as the old lib/mock/articles getters (cover is required there) ---- */

export const getFertilizerArticles = async (section: ArticleSection) => (await getPublishedArticles("phanbon", section)) as Article[];
export const getFertilizerArticle = async (section: ArticleSection, slug: string) => (await getPublishedArticle("phanbon", section, slug)) as Article | undefined;

export const saveArticles = (site: ArticleSite, list: StoredArticle[]) => writeJson(file(site), list);

"use client";

import { useQuery } from "@tanstack/react-query";
import { loadLocalArticles } from "@/lib/admin/local-articles";
import { loadAdminNews } from "@/lib/admin/backend-writes";
import type { ArticleSite, StoredArticle } from "@/lib/articles/schema";

/** One query key per site: the article list AND every article count read it, so a write refreshes all of them. */
export const adminArticlesKey = (site: ArticleSite) => ["admin-articles", site] as const;

const articlesQuery = (site: ArticleSite) => ({
  queryKey: adminArticlesKey(site),
  queryFn: async (): Promise<StoredArticle[]> => {
    const [news, local] = await Promise.all([loadAdminNews(site), loadLocalArticles(site)]);
    return [...news, ...local];
  },
  staleTime: 30_000,
});

/**
 * Articles of one site as the admin sees them, read by the browser straight from the backend (no website cache):
 * news with drafts (admin news API, token) + "Giới thiệu"/"Dịch vụ" articles (key/value store).
 */
export function useAdminArticles(site: ArticleSite) {
  return useQuery(articlesQuery(site));
}

export type ArticleCount = { published: number; drafts: number; total: number };
const countOf = (list: StoredArticle[] | undefined): ArticleCount | undefined =>
  list && { published: list.filter((a) => !a.draft).length, drafts: list.filter((a) => a.draft).length, total: list.length };

/**
 * Article counts of the 3 sites for the sidebar and the overview. Same data as the article screens, so deleting or
 * adding an article updates the numbers at once. `undefined` while loading or when the backend fails.
 */
export function useAdminArticleCounts(): Record<ArticleSite, ArticleCount | undefined> {
  const phanbon = useQuery(articlesQuery("phanbon")).data;
  const lopxe = useQuery(articlesQuery("lopxe")).data;
  const satthep = useQuery(articlesQuery("satthep")).data;
  return { phanbon: countOf(phanbon), lopxe: countOf(lopxe), satthep: countOf(satthep) };
}

import "server-only";

/**
 * Server-side API entry point for Server Components, Server Actions and Route Handlers.
 *
 * `serverApi` uses the server transport (Next.js data cache for public reads, bearer + refresh
 * for admin calls). The `cached*` helpers wrap hot public reads with React `cache()` so that
 * `generateMetadata` and the page body share ONE call per request (request de-duplication),
 * while the `fetch` data cache (tags + revalidate) de-duplicates across requests.
 */
import { cache } from "react";
import { createApi } from "@/services";
import type { SiteType } from "@/types/api";
import { isApiError } from "./errors";
import { serverTransport } from "./server-transport";

export const serverApi = createApi(serverTransport);

/** Category tree of one site, cached per request. */
export const getCategoryTree = cache((siteType: SiteType) => serverApi.categories.tree({ site_type: siteType }));

/** Flat categories of one site, cached per request. */
export const getCategories = cache((siteType: SiteType) => serverApi.categories.list({ site_type: siteType }));

/** Category by slug or `null` on 404. */
export const getCategoryBySlug = cache(async (slug: string) => nullOn404(() => serverApi.categories.getBySlug(slug)));

/** Product by slug or `null` on 404. */
export const getProductBySlug = cache(async (slug: string) => nullOn404(() => serverApi.products.getBySlug(slug)));

/** Published news by slug or `null` on 404 (drafts also 404). */
export const getNewsBySlug = cache(async (slug: string) => nullOn404(() => serverApi.news.getBySlug(slug)));

/** Turn a 404 into `null` so pages can call `notFound()`; every other error propagates to `error.tsx`. */
export async function nullOn404<T>(fn: () => Promise<T>): Promise<T | null> {
  try {
    return await fn();
  } catch (error) {
    if (isApiError(error) && error.status === 404) return null;
    throw error;
  }
}

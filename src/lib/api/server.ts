import "server-only";

/**
 * Server-side API entry point for Server Components, Server Actions and Route Handlers.
 *
 * `serverApi` uses the server transport (Next.js data cache for public reads, bearer + refresh
 * for admin calls). `getCategories` wraps a hot public read with React `cache()` so that
 * `generateMetadata` and the page body share ONE call per request (request de-duplication),
 * while the `fetch` data cache (tags + revalidate) de-duplicates across requests.
 */
import { cache } from "react";
import { createApi } from "@/services";
import type { SiteType } from "@/types/api";
import { serverTransport } from "./server-transport";

export const serverApi = createApi(serverTransport);

/** Flat categories of one site, cached per request. */
export const getCategories = cache((siteType: SiteType) => serverApi.categories.list({ site_type: siteType }));

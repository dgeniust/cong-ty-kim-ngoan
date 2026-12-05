import { LEGAL_UPDATED_AT, PRIVACY_PATH, TERMS_PATH } from "@/constants/legal";
import type { MetadataRoute } from "next";
import { isHiddenHref } from "@/constants/hidden-pages";
import { getPublishedArticles } from "@/lib/articles/server";
import { fetchAllProducts, isPublished } from "@/lib/backend/catalog.server";
import { getFertilizerCategories } from "@/lib/categories/server";
import { getCategories } from "@/lib/data/catalog";
import { getNews } from "@/lib/data/news";
import { absoluteUrl } from "@/lib/site";
import { CATALOG_SITES, VERTICALS, type VerticalId } from "@/lib/verticals";
import type { ProductListItem } from "@/types/api/product.types";
import { logger } from "@/lib/logger";

const log = logger("Sitemap");

/**
 * /sitemap.xml — the single sitemap submitted to Google Search Console (also linked from /robots.txt).
 *
 * Rules followed (Google Search Central, "Build and submit a sitemap"):
 *  - Only canonical, indexable URLs that answer 200: no /admin, /api, search results, hidden pages,
 *    and no brand filters (they canonicalise to their category page).
 *  - Absolute URLs on ONE origin (NEXT_PUBLIC_SITE_URL, see lib/site.ts) — it must match the
 *    Search Console property, otherwise Google rejects every entry.
 *  - `lastmod` only when the real date is known (product `updated_at`, article dates). Google uses
 *    lastmod when it is consistently accurate and ignores `priority`/`changefreq`; those two are kept
 *    for other crawlers (Bing, Cốc Cốc) and cost nothing.
 *  - Listing pages take the newest lastmod of what they list, so a product edit also refreshes them.
 *
 * Resilience: each backend section is fetched independently. If one fails at runtime the sitemap is
 * still served (without that section) instead of a 500 — a 500 makes Google retry the whole file
 * later, while a temporarily missing URL is harmless (sitemaps never remove pages from the index).
 * Regenerated in the background through ISR (the backend fetch cache decides the interval).
 */

type Entry = MetadataRoute.Sitemap[number];

const entry = (path: string, priority: number, changeFrequency: Entry["changeFrequency"], lastModified?: Date): Entry => ({
  url: absoluteUrl(path),
  ...(lastModified && !Number.isNaN(lastModified.getTime()) ? { lastModified } : {}),
  changeFrequency,
  priority,
});

/** Newest date of a list, or undefined when none is known. */
const newest = (dates: (Date | undefined)[]) => {
  const times = dates.map((d) => d?.getTime() ?? NaN).filter((t) => !Number.isNaN(t));
  return times.length ? new Date(Math.max(...times)) : undefined;
};

/** Runs one backend-backed section; logs and returns [] on failure so the rest of the sitemap still ships. */
async function section<T>(label: string, load: () => Promise<T[]>): Promise<T[]> {
  try {
    return await load();
  } catch (error) {
    log.warn(`Bỏ qua phần "${label}" của sitemap do không lấy được dữ liệu`, { error: error instanceof Error ? error.message : String(error) });
    return [];
  }
}

const productDate = (p: ProductListItem) => new Date(p.updated_at || p.created_at);

/** Products of one site, newest first (the backend already sorts by updated_at desc). */
// drafts (is_published: false) are not public pages
const productsOf = (site: VerticalId) => section(`${site} products`, async () => (await fetchAllProducts(site)).filter(isPublished));

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // ── Fertilizer site (/phanbon) ───────────────────────────────────────────────────────────────────
  const pb = "/phanbon";
  const [pbCategories, pbProducts, pbArticles] = await Promise.all([
    section("phanbon categories", getFertilizerCategories),
    productsOf("phanbon"),
    section("phanbon articles", () => getPublishedArticles("phanbon")),
  ]);
  const pbVisibleArticles = pbArticles.filter((a) => !isHiddenHref(`${pb}/${a.section}`));
  const pbLatestProduct = newest(pbProducts.map(productDate));
  const pbLatestNews = newest(pbVisibleArticles.filter((a) => a.section === "tin-tuc").map((a) => new Date(a.date)));

  const phanbon = [
    entry(pb, 0.9, "weekly", newest([pbLatestProduct, pbLatestNews])),
    entry(`${pb}/san-pham`, 0.9, "weekly", pbLatestProduct),
    // "/phanbon/dich-vu" is temporarily hidden (constants/hidden-pages.ts); /phanbon/tim-kiem is search results.
    entry(`${pb}/tin-tuc`, 0.7, "weekly", pbLatestNews),
    entry(`${pb}/gioi-thieu`, 0.5, "yearly"),
    entry(`${pb}/lien-he`, 0.6, "yearly"),
    ...pbCategories.map((c) =>
      entry(`${pb}/danh-muc/${c.slug}`, c.parent ? 0.7 : 0.8, "weekly", newest(pbProducts.filter((p) => p.category?.slug === c.slug).map(productDate))),
    ),
    ...pbProducts.map((p) => entry(`${pb}/san-pham/${p.slug}`, 0.8, "monthly", productDate(p))),
    ...pbVisibleArticles.map((a) => entry(`${pb}/${a.section}/${a.slug}`, 0.6, "monthly", new Date(a.date))),
  ];

  // ── Tyre & steel sites (/lopxe, /satthep) ────────────────────────────────────────────────────────
  const catalogs = (
    await Promise.all(
      CATALOG_SITES.map(async (site) => {
        const base = VERTICALS[site].base;
        const [categories, products, news] = await Promise.all([
          section(`${site} categories`, () => getCategories(site)),
          productsOf(site),
          section(`${site} news`, () => getNews({ site })),
        ]);
        const latestProduct = newest(products.map(productDate));
        const latestNews = newest(news.map((n) => new Date(n.date)));
        return [
          entry(base, 0.9, "weekly", newest([latestProduct, latestNews])),
          entry(`${base}/san-pham`, 0.9, "weekly", latestProduct),
          entry(`${base}/tin-tuc`, 0.7, "weekly", latestNews),
          entry(`${base}/lien-he`, 0.6, "yearly"),
          // A category filter is a self-canonical page (see [site]/san-pham/page.tsx); brand filters are not listed.
          ...categories.map((c) =>
            entry(`${base}/san-pham?nhom=${encodeURIComponent(c.slug)}`, 0.7, "weekly", newest(products.filter((p) => p.category?.slug === c.slug).map(productDate))),
          ),
          ...products.map((p) => entry(`${base}/san-pham/${p.slug}`, 0.8, "monthly", productDate(p))),
          ...news.map((n) => entry(n.href, 0.6, "monthly", new Date(n.date))),
        ];
      }),
    )
  ).flat();

  // ── Hub (/) ──────────────────────────────────────────────────────────────────────────────────────
  const hub = [entry("/", 1, "weekly", newest(catalogs.concat(phanbon).map((e) => (e.lastModified ? new Date(e.lastModified) : undefined)))), entry("/tin-tuc", 0.7, "weekly"), entry(PRIVACY_PATH, 0.2, "yearly", new Date(LEGAL_UPDATED_AT)), entry(TERMS_PATH, 0.2, "yearly", new Date(LEGAL_UPDATED_AT))];

  // De-duplicate defensively (a slug shared by two backend records must not produce two <url>).
  const seen = new Set<string>();
  return [...hub, ...phanbon, ...catalogs].filter((e) => !seen.has(e.url) && seen.add(e.url));
}

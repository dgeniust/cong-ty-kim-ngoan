import "server-only";

/**
 * Backend → app adapters for products and categories.
 *
 * The backend is the ONLY source of products and categories (no sample data, no local fallback): if the
 * backend fails, the error reaches the page's error boundary so it is visible.
 *
 * Endpoints: GET /api/v1/products (paginated, 100/page), GET /api/v1/products/{slug},
 *            GET /api/v1/categories?site_type=  — all public, cached in the Next.js data cache
 *            (tags `products` / `categories`, see lib/api/cache.ts).
 *            Image links are rewritten to permanent `/media/…` links (lib/media/url.ts).
 */
import { cache } from "react";
import { MAX_PER_PAGE } from "@/lib/api/constants";
import { isApiError } from "@/lib/api/errors";
import { serverApi } from "@/lib/api/server";
import { SITE_TYPE_OF } from "@/lib/api/site-map";
import type { VerticalId } from "@/lib/verticals";
import type { Category as BeCategory, Product as BeProduct, ProductListItem } from "@/types/api";
import type { ArtKind, CatalogCategory, CatalogProduct } from "@/types/catalog";
import type { Category, Product } from "@/types/phanbon";
import { toRichHtml } from "@/lib/rich-text/format";
import { toMediaUrl } from "@/lib/media/url";

/** Draft = `is_published === false`; records written before the field existed count as published. */
export const isPublished = (be: { is_published?: boolean }) => be.is_published !== false;

/** Upper bound of pages read per site (100 items each). Raise if a catalog grows beyond it. */
const MAX_PAGES = 10;

/**
 * Every backend product of a site, newest update first.
 *
 * Input: the site. Output: all its products (list shape: no `long_description`).
 * Flow: read page 1 to learn the page count, then read the remaining pages IN PARALLEL (at most
 * `MAX_PAGES` in total) and concatenate them in page order. Each page call goes through the Next.js
 * data cache (tag `products`), so this costs backend requests only once per revalidation window.
 */
export const fetchAllProducts = cache(async (site: VerticalId): Promise<ProductListItem[]> => {
  const query = { site_type: SITE_TYPE_OF[site], per_page: MAX_PER_PAGE, sort_by: "updated_at", order: "desc" } as const;
  const first = await serverApi.products.list({ ...query, page: 1 });
  const lastPage = Math.min(first.pages, MAX_PAGES);
  const rest = await Promise.all(Array.from({ length: Math.max(0, lastPage - 1) }, (_, i) => serverApi.products.list({ ...query, page: i + 2 })));
  return [first, ...rest].flatMap((res) => res.items);
});

/** Backend product detail by slug (has `long_description`), `null` on 404 or other site. */
export const fetchProduct = cache(async (site: VerticalId, slug: string): Promise<BeProduct | null> => {
  try {
    const p = await serverApi.products.getBySlug(slug);
    return p.site_type === SITE_TYPE_OF[site] ? p : null;
  } catch (e) {
    if (isApiError(e) && e.status === 404) return null;
    throw e;
  }
});

/** Flat backend categories of a site (id ascending). */
export const fetchCategories = cache((site: VerticalId) => serverApi.categories.list({ site_type: SITE_TYPE_OF[site] }));

/* ------------------------------- fertilizer ------------------------------- */

/**
 * Backend `flag` (free-text label, "" when none) → `flag` for the badge, plus the sort hints the pages
 * already use: every labelled product counts as `featured` (shown first in "Nổi bật"/home lists) and a
 * label containing "mới" also as `isNew` ("Mới nhất" sort).
 */
function flagFields(raw: string | undefined): { flag?: string; featured: boolean; isNew: boolean } {
  const flag = raw?.trim() || undefined;
  return { flag, featured: !!flag, isNew: !!flag && /mới/i.test(flag) };
}

/**
 * Backend product → fertilizer view model. Only backend data is used (no sample/local data).
 * Fields the UI type requires but the backend does not have yet are left empty – their UI is commented
 * out (see docs/BE-GAPS-CHECKLIST.md, `TODO(BE)` in the code).
 */
export function toFertilizerProduct(be: ProductListItem | BeProduct): Product {
  return {
    beId: be.id,
    published: isPublished(be),
    slug: be.slug,
    name: be.name,
    categorySlug: be.category?.slug ?? "",
    categoryName: be.category?.name,
    shortDescription: be.short_description,
    ...flagFields(be.flag),
    // permanent same-origin links instead of 16-min presigned ones (lib/media/url.ts)
    images: (be.images ?? []).map((u) => toMediaUrl(u)),
    // rich-text HTML (legacy plain text → paragraphs); sanitized where it is rendered (RichTextContent)
    description: "long_description" in be ? toRichHtml(be.long_description) : "",
    // TODO(BE): not in the backend yet
    sku: "",
    packing: [],
    origin: "",
    ingredients: [],
    uses: [],
    usage: [],
    crops: [],
  };
}

/**
 * Backend categories → fertilizer view model.
 * Input: the flat list of one site. Output: the same list with `parent` as a SLUG (the UI links by slug)
 * instead of the backend's numeric `parent_id`.
 */
export function toFertilizerCategories(be: BeCategory[]): Category[] {
  const slugOf = new Map(be.map((c) => [c.id, c.slug]));
  return be.map((c) => ({
    slug: c.slug,
    name: c.name,
    parent: c.parent_id !== null ? slugOf.get(c.parent_id) : undefined,
    description: "", // TODO(BE): category description
  }));
}

/* ----------------------------- tyres / steel ------------------------------ */

const DEFAULT_ART: Record<"lopxe" | "satthep", ArtKind> = { lopxe: "tyre", satthep: "rebar" };

/**
 * Backend product → tyre/steel view model. `description` is filled only when the detail payload
 * (with `long_description`) is passed; fields the backend does not model yet stay empty (TODO(BE)).
 */
export function toCatalogProduct(site: "lopxe" | "satthep", be: ProductListItem | BeProduct): CatalogProduct {
  return {
    site,
    beId: be.id,
    published: isPublished(be),
    slug: be.slug,
    name: be.name,
    categorySlug: be.category?.slug ?? "",
    categoryName: be.category?.name,
    shortDescription: be.short_description,
    ...flagFields(be.flag),
    images: be.images?.length ? be.images.map((u) => toMediaUrl(u)) : undefined,
    // rich-text HTML (legacy plain text → paragraphs); sanitized where it is rendered (RichTextContent)
    description: "long_description" in be ? toRichHtml(be.long_description) : "",
    // TODO(BE): not in the backend yet
    brand: "",
    sku: "",
    keySpec: "",
    specs: [],
    highlights: [],
    art: DEFAULT_ART[site], // fallback vector illustration (code, not data) when a product has no photo
  };
}

/** Backend categories → tyre/steel view model (`parent` as slug, default illustration per site). */
export function toCatalogCategories(site: "lopxe" | "satthep", be: BeCategory[]): CatalogCategory[] {
  const slugOf = new Map(be.map((c) => [c.id, c.slug]));
  return be.map((c) => ({
    slug: c.slug,
    name: c.name,
    parent: c.parent_id !== null ? slugOf.get(c.parent_id) : undefined,
    description: "", // TODO(BE): category description
    art: DEFAULT_ART[site], // TODO(BE): category illustration kind
  }));
}

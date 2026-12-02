import "server-only";

/**
 * Backend → app adapters for products and categories.
 *
 * The backend is the source of truth for every field it models (name, slug, category, short/long
 * description, images). Fields the backend does not have yet (SKU, packing, specs, brand, …) are merged
 * from the local JSON store / sample data by slug and are painted red in the UI (<NonBe>).
 *
 * Endpoints: GET /api/v1/products (paginated, 100/page), GET /api/v1/products/{slug},
 *            GET /api/v1/categories?site_type=  — all public, cached in the Next.js data cache
 *            (tag `products` 60 s / `categories` 600 s, see lib/api/cache.ts).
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

/** Upper bound of pages read per site (100 items each). Raise if a catalog grows beyond it. */
const MAX_PAGES = 10;

/** Every backend product of a site, newest update first. */
export const fetchAllProducts = cache(async (site: VerticalId): Promise<ProductListItem[]> => {
  const out: ProductListItem[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const res = await serverApi.products.list({ site_type: SITE_TYPE_OF[site], page, per_page: MAX_PER_PAGE, sort_by: "updated_at", order: "desc" });
    out.push(...res.items);
    if (page >= res.pages) break;
  }
  return out;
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

/** Paragraphs of `long_description` (blank line = new paragraph). */
export const toParagraphs = (text: string | undefined) =>
  (text ?? "")
    .replace(/\r\n?/g, "\n")
    .split(/\n{2,}/)
    .map((s) => s.trim())
    .filter(Boolean);

const bySlug = <T extends { slug: string }>(list: T[]) => new Map(list.map((x) => [x.slug, x]));

/* ------------------------------- fertilizer ------------------------------- */

export function toFertilizerProduct(be: ProductListItem | BeProduct, local?: Product): Product {
  return {
    // ── from the backend
    beId: be.id,
    slug: be.slug,
    name: be.name,
    categorySlug: be.category?.slug ?? local?.categorySlug ?? "",
    categoryName: be.category?.name,
    shortDescription: be.short_description,
    images: be.images ?? [],
    description: "long_description" in be ? toParagraphs(be.long_description) : (local?.description ?? []),
    // ── NOT in the backend yet (local/sample data, highlighted red in the UI)
    sku: local?.sku ?? "",
    packing: local?.packing ?? [],
    origin: local?.origin ?? "",
    ingredients: local?.ingredients ?? [],
    uses: local?.uses ?? [],
    usage: local?.usage ?? [],
    crops: local?.crops ?? [],
    featured: local?.featured,
    isNew: local?.isNew,
  };
}

export function mergeFertilizerProducts(be: ProductListItem[], local: Product[]): Product[] {
  const map = bySlug(local);
  return be.map((p) => toFertilizerProduct(p, map.get(p.slug)));
}

export function toFertilizerCategories(be: BeCategory[], local: Category[]): Category[] {
  const map = bySlug(local);
  const slugOf = new Map(be.map((c) => [c.id, c.slug]));
  return be.map((c) => ({
    slug: c.slug,
    name: c.name,
    parent: c.parent_id !== null ? slugOf.get(c.parent_id) : undefined,
    // NOT in the backend: category description
    description: map.get(c.slug)?.description ?? "",
  }));
}

/* ----------------------------- tyres / steel ------------------------------ */

const DEFAULT_ART: Record<"lopxe" | "satthep", ArtKind> = { lopxe: "tyre", satthep: "rebar" };

export function toCatalogProduct(site: "lopxe" | "satthep", be: ProductListItem | BeProduct, local?: CatalogProduct): CatalogProduct {
  return {
    // ── from the backend
    site,
    beId: be.id,
    slug: be.slug,
    name: be.name,
    categorySlug: be.category?.slug ?? local?.categorySlug ?? "",
    categoryName: be.category?.name,
    shortDescription: be.short_description,
    images: be.images?.length ? be.images : undefined,
    description: "long_description" in be ? toParagraphs(be.long_description) : (local?.description ?? []),
    // ── NOT in the backend yet
    brand: local?.brand ?? "",
    sku: local?.sku ?? "",
    keySpec: local?.keySpec ?? "",
    specs: local?.specs ?? [],
    highlights: local?.highlights ?? [],
    art: local?.art ?? DEFAULT_ART[site],
    featured: local?.featured,
    isNew: local?.isNew,
  };
}

export function mergeCatalogProducts(site: "lopxe" | "satthep", be: ProductListItem[], local: CatalogProduct[]): CatalogProduct[] {
  const map = bySlug(local);
  return be.map((p) => toCatalogProduct(site, p, map.get(p.slug)));
}

export function toCatalogCategories(site: "lopxe" | "satthep", be: BeCategory[], local: CatalogCategory[]): CatalogCategory[] {
  const map = bySlug(local);
  return be.map((c) => ({
    slug: c.slug,
    name: c.name,
    // NOT in the backend: description + illustration kind
    description: map.get(c.slug)?.description ?? "",
    art: map.get(c.slug)?.art ?? DEFAULT_ART[site],
  }));
}

/** Run a backend read; on failure log and use the local data so the public site keeps working. */
export async function withLocalFallback<T>(label: string, read: () => Promise<T>, local: () => T | Promise<T>): Promise<T> {
  try {
    return await read();
  } catch (e) {
    console.error(`[backend] ${label} thất bại, dùng dữ liệu cục bộ:`, isApiError(e) ? `${e.code} ${e.message}` : e);
    return local();
  }
}

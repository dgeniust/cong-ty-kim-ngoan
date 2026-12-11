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
import type { Category as BeCategory, CategoryTree, Product as BeProduct, ProductListItem, ProductSortBy, SortOrder } from "@/types/api";

// pure backend → view-model mappers live in catalog.mappers.ts (also used by the admin in the browser)
export { isPublished, toCatalogCategories, toCatalogProduct, toFertilizerCategories, toFertilizerProduct } from "./catalog.mappers";
import { isPublished } from "./catalog.mappers";

/** Draft = `is_published === false`; records written before the field existed count as published. */

/** Upper bound of pages read per site (100 items each). Raise if a catalog grows beyond it. */
const MAX_PAGES = 10;

/** Server-side list options of `GET /api/v1/products` (FRONTEND_API_INTEGRATION.md §1.6, §13, §14). */
export interface ProductQueryOptions {
  /** Label contains (case-insensitive), ≤ 100 chars. */
  flag?: string;
  /** Name contains (case-insensitive), ≤ 200 chars. */
  name?: string;
  sort_by?: ProductSortBy;
  order?: SortOrder;
}

/**
 * Every backend product of a site matching `opts` – filtering and sorting are done BY THE BACKEND.
 *
 * Flow: read page 1 to learn the page count, then read the remaining pages IN PARALLEL (at most `MAX_PAGES`) and
 * concatenate them in page order. Each page call goes through the Next.js data cache (tag `products`), keyed by the
 * full query, so a filter combination costs backend requests only once per revalidation window.
 * The public API returns published products only (since 11/12/2026); `isPublished` stays as a safety net.
 */
export const fetchProducts = cache(async (site: VerticalId, flag?: string, name?: string, sortBy: ProductSortBy = "updated_at", order: SortOrder = "desc"): Promise<ProductListItem[]> => {
  const query = { site_type: SITE_TYPE_OF[site], per_page: MAX_PER_PAGE, sort_by: sortBy, order, flag: flag || undefined, name: name || undefined };
  const first = await serverApi.products.list({ ...query, page: 1 });
  const lastPage = Math.min(first.pages, MAX_PAGES);
  const rest = await Promise.all(Array.from({ length: Math.max(0, lastPage - 1) }, (_, i) => serverApi.products.list({ ...query, page: i + 2 })));
  return [first, ...rest].flatMap((res) => res.items);
});

/** Every backend product of a site, newest update first. */
export const fetchAllProducts = (site: VerticalId) => fetchProducts(site);

/** Query helper: `ProductQueryOptions` → `fetchProducts` (positional args keep React `cache` keys stable). */
export const fetchProductsBy = (site: VerticalId, o: ProductQueryOptions = {}) => fetchProducts(site, o.flag, o.name, o.sort_by, o.order);

/**
 * Slugs of a category and ALL its descendants, read from the backend (`GET /api/v1/categories/{slug}` returns the
 * node with its full subtree). The products API filters one exact `category_id`, so a group page lists the products
 * of this whole scope. `undefined` when the slug does not exist or belongs to another site.
 */
export const fetchCategoryScope = cache(async (site: VerticalId, slug: string): Promise<string[] | undefined> => {
  try {
    const node = await serverApi.categories.getBySlug(slug);
    if (node.site_type !== SITE_TYPE_OF[site]) return undefined;
    const out: string[] = [];
    const walk = (n: CategoryTree) => {
      out.push(n.slug);
      n.children.forEach(walk);
    };
    walk(node);
    return out;
  } catch (e) {
    if (isApiError(e) && e.status === 404) return undefined;
    throw e;
  }
});

/** Direct sub-categories of a category (`GET /api/v1/categories/{slug}/children`), `[]` when none or not found. */
export const fetchCategoryChildren = cache(async (slug: string): Promise<BeCategory[]> => {
  try {
    return await serverApi.categories.children(slug);
  } catch (e) {
    if (isApiError(e) && e.status === 404) return [];
    throw e;
  }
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


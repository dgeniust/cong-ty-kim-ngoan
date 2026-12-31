/**
 * Backend → view-model mappers for products and categories. Pure (no server APIs): used by the server
 * catalog (catalog.server.ts) and by the admin product table, which loads `GET /admin/products` in the browser.
 */
import type { Category as BeCategory, Product as BeProduct, ProductListItem } from "@/types/api";
import type { ArtKind, CatalogCategory, CatalogProduct } from "@/types/catalog";
import type { Category, Product } from "@/types/phanbon";
import { toRichHtml } from "@/lib/rich-text/format";
import { toMediaUrl } from "@/lib/media/url";
import { flagOf } from "@/lib/products/flag";

/** `is_published` missing = published (older payloads). */
export const isPublished = (be: { is_published?: boolean }) => be.is_published !== false;

/* ------------------------------- fertilizer ------------------------------- */

/**
 * Backend `flag` (`{ id, name }` | `null`, or a legacy name string – lib/products/flag.ts) → `flag` (name) for the
 * badge and `flagId`, plus the sort hints the pages already use: every labelled product counts as `featured`
 * (shown first in "Nổi bật"/home lists) and a label containing "mới" also as `isNew` ("Mới nhất" sort).
 */
function flagFields(be: ProductListItem | BeProduct): { flag?: string; flagId?: number; featured: boolean; isNew: boolean } {
  const { id, name } = flagOf(be);
  return { flag: name, flagId: id, featured: !!name, isNew: !!name && /mới/i.test(name) };
}

/**
 * Backend product → fertilizer view model. Only backend data is used (no sample/local data).
 * Fields the UI type requires but the backend does not have yet are left empty – their UI is commented
 * out (see docs/BE-GAPS-CHECKLIST.md, `TODO(BE)` in the code).
 */
export function toFertilizerProduct(be: ProductListItem | BeProduct): Product {
  return {
    beId: be.id,
    createdAt: be.created_at,
    updatedAt: be.updated_at,
    published: isPublished(be),
    slug: be.slug,
    name: be.name,
    categorySlug: be.category?.slug ?? "",
    categoryName: be.category?.name,
    shortDescription: be.short_description,
    ...flagFields(be),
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
    createdAt: be.created_at,
    updatedAt: be.updated_at,
    published: isPublished(be),
    slug: be.slug,
    name: be.name,
    categorySlug: be.category?.slug ?? "",
    categoryName: be.category?.name,
    shortDescription: be.short_description,
    ...flagFields(be),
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

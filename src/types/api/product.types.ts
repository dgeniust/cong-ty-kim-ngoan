/**
 * Product contract types.
 *
 * API Doc Reference: FRONTEND_API_INTEGRATION.md §3 schemas `ProductListItem`, `Product`,
 * `ProductImage`, `AdminProduct`, `ProductPage`; §4 `/api/v1/products*`, `/api/v1/admin/products*`;
 * §5.2–5.3 (multi-image upload & `image_plan`); PRODUCT_FLAG_FRONTEND_INTEGRATION.md (labels).
 */
import type { Category } from "./category.types";
import type { IsoDateTime, Paginated, PaginationQuery, SiteType } from "./common.types";

/** Product label (`GET /api/v1/product-flags`): belongs to ONE site, renamed in place (id kept). */
export interface ProductFlag {
  id: number;
  /** 1–100 chars, unique per site (trimmed, case-sensitive). */
  name: string;
}

/** Label catalog entry (`GET /api/v1/product-flags?site_type=`). */
export interface ProductFlagCatalogItem extends ProductFlag {
  site_type: SiteType;
}

/**
 * `flag` of a product payload: `{ id, name }` or `null`. While the backend runs with
 * `PRODUCT_FLAG_LEGACY_RESPONSE=true` it is the label NAME (string, `""` = none) and the id comes in `flag_id`.
 * Always read it through lib/products/flag.ts (`flagOf`).
 */
export type ProductFlagValue = ProductFlag | string | null;

/** Item of the public product list (no `long_description`, no `image_items`). */
export interface ProductListItem {
  /**
   * `false` = draft: visible only in the admin. The public list/detail API returns drafts too (no filter yet),
   * so the website hides them itself (lib/products/server.ts); `total`/`pages` still count drafts.
   */
  is_published: boolean;
  id: number;
  site_type: SiteType;
  name: string;
  slug: string;
  category_id: number;
  short_description: string;
  /** Label `{ id, name }` or `null` (see `ProductFlagValue`). Shown as a badge. */
  flag: ProductFlagValue;
  /** Legacy transition only: the label id next to a string `flag`. */
  flag_id?: number | null;
  /** Permanent public Cloudflare R2 URLs (no signature, no expiry). `[]` when the product has no image. */
  images: string[];
  created_at: IsoDateTime;
  updated_at: IsoDateTime;
  category: Category;
}

/** Public product detail `GET /api/v1/products/{slug}` (schema `Product`). */
export interface Product extends Omit<ProductListItem, "images"> {
  long_description: string;
  /** Permanent public R2 URLs, max 10. Schema allows `null`; runtime returns `[]` when empty. */
  images: string[] | null;
}

/** Image metadata used by the admin editor (schema `ProductImage`). */
export interface ProductImage {
  /** Stable image id — use it in `image_plan`, never infer ids from URL or array index. */
  id: number;
  /** Permanent public R2 URL (max 2048 chars). Edit images by `id`, never by URL. */
  url: string;
  /** 0-based display position. */
  position: number;
}

/** Admin product detail / create / update response (schemas `AdminProduct`, `ProductCreateResponse`). */
export interface AdminProduct extends Product {
  image_items: ProductImage[];
}

export type ProductPage = Paginated<ProductListItem>;

export type ProductSortBy = "id" | "name" | "created_at" | "updated_at";

/** Query of `GET /api/v1/products`. `category_id` filters ONLY that category (children are not included). */
export interface ProductListQuery extends PaginationQuery {
  /** Default `updated_at`. */
  sort_by?: ProductSortBy;
  /** >= 1. Omit for every category. */
  category_id?: number;
  /** Omit for the aggregated feed. */
  site_type?: SiteType;
  /**
   * Name contains this text (case-insensitive, max 200 chars). NOT accent-insensitive: "phan bon" does not
   * match "Phân bón". `%`/`_` are literal. Omit/empty = every product.
   */
  name?: string;
  /** Label NAME contains this text (case-insensitive, max 100 chars). Omit/empty = any label. */
  flag?: string;
  /** Exact label id (positive). Omit to drop the filter – `flag_id=` (empty) is a 422. */
  flag_id?: number;
}

/** Query of `GET /api/v1/admin/products` (Access JWT): the public filters + draft/published. */
export interface AdminProductListQuery extends ProductListQuery {
  /** `true` published only, `false` drafts only, omit = both. */
  is_published?: boolean;
}

/**
 * One entry of the `image_plan` JSON sent with `PUT /api/v1/admin/products/{id}`.
 * Either keep an existing image by id, or place the N-th newly appended file.
 * The plan is the COMPLETE final ordered list — existing images not listed are deleted.
 */
export type ImagePlanItem = { image_id: number } | { file_index: number };

/** Typed input for `POST /api/v1/admin/products` (serialized to multipart/form-data). */
export interface ProductCreateInput {
  site_type: SiteType;
  /** 1–200 chars. */
  name: string;
  /** 1–220 chars, slug pattern. */
  slug: string;
  category_id: number;
  /** Required, may be empty. */
  short_description: string;
  /** Required, may be empty. */
  long_description: string;
  /** Label id of the SAME site (omit = no label). Other site → 422 `PRODUCT_FLAG_SITE_MISMATCH`. */
  flag_id?: number;
  /** Default `true` on the backend. `false` = draft (e.g. products imported from Excel). */
  is_published?: boolean;
  /** Up to 10 files, each <= 5 000 000 bytes (JPEG/PNG/GIF/WebP/AVIF). */
  images?: File[];
}

/**
 * Typed input for `PUT /api/v1/admin/products/{id}` (multipart/form-data).
 * Every field is optional: an omitted field keeps the current value.
 * - no `images` and no `image_plan` → keep images
 * - `images` without `image_plan` → append files at the end
 * - `image_plan` present → it is the full final list (`[]` deletes every image)
 */
export interface ProductUpdateInput {
  site_type?: SiteType;
  name?: string;
  slug?: string;
  category_id?: number;
  short_description?: string;
  long_description?: string;
  /** Omitted (`undefined`) = keep the label, `null` = remove it (sent as `flag_id=`), number = set it. */
  flag_id?: number | null;
  /** Omit to keep the current state. */
  is_published?: boolean;
  images?: File[];
  image_plan?: ImagePlanItem[];
}

/** `GET /api/v1/product-flags` response. */
export interface ProductFlagList {
  items: ProductFlagCatalogItem[];
}

/** Body of `POST /api/v1/admin/product-flags`. */
export interface ProductFlagCreateRequest {
  /** 1–100 chars after trimming ASCII spaces. */
  name: string;
  site_type: SiteType;
}

/** Body of `PUT /api/v1/admin/product-flags/{id}` – rename only (id and site kept). */
export interface ProductFlagRenameRequest {
  name: string;
}

import "server-only";

/**
 * Writes from the existing admin screens (product manager, article manager) to the backend.
 *
 * The admin UI is unchanged: it still edits the full local shape. On save:
 *  1. the fields the backend models are sent to the API (create/update/delete),
 *  2. the fields it does not model (SKU, specs, excerpt, author…) keep being saved to the local store
 *     by the caller, so nothing typed by the admin is lost (these are the red fields in the UI).
 *
 * Images: the admin works with image paths. Paths that already belong to the backend product are kept by
 * `image_id` (matched on the URL without its signature query); local files (`/uploads/…` from the upload
 * route, or `/…` files in public/) are read from disk and uploaded as real files (`image_plan`, §5.3).
 * External `https://` URLs are rejected rather than fetched server-side (no SSRF surface).
 */
import { promises as fs } from "fs";
import path from "path";
import { revalidateTag } from "next/cache";
import { TAGS_TO_INVALIDATE } from "@/lib/api/cache";
import { ACCEPTED_IMAGE_TYPES, MAX_IMAGE_BYTES } from "@/lib/api/constants";
import { ApiError, isApiError } from "@/lib/api/errors";
import { serverApi } from "@/lib/api/server";
import { SITE_TYPE_OF } from "@/lib/api/site-map";
import type { ArticleSite, StoredArticle } from "@/lib/articles/schema";
import { SAFE_NAME, UPLOAD_DIR } from "@/lib/uploads";
import type { VerticalId } from "@/lib/verticals";
import type { AdminProduct as BeAdminProduct, ImagePlanItem } from "@/types/api";
import { encodeBlocks } from "./content-codec";
import { toRichHtml } from "@/lib/rich-text/format";
import { sanitizeRichText } from "@/lib/rich-text/sanitize.server";
import { sniffImage } from "@/lib/image-sniff";

/** Thrown for problems that belong to one form field. */
export class FieldError extends Error {
  constructor(public field: string, message: string) {
    super(message);
  }
}

const PUBLIC_DIR = path.resolve(/* turbopackIgnore: true */ process.cwd(), "public");

/** URL without query/hash — presigned URLs change their signature, not their path. */
const stripQuery = (u: string) => u.split(/[?#]/)[0];

/** Read a local image path (`/uploads/x.jpg` or a file under public/) as a File for multipart upload. */
async function loadImageFile(src: string, field: string): Promise<File> {
  if (/^https?:\/\//.test(src)) throw new FieldError(field, `Ảnh từ đường dẫn ngoài chưa lưu được lên backend – hãy tải ảnh lên: ${src}`);
  let full: string;
  if (src.startsWith("/uploads/")) {
    const name = src.slice("/uploads/".length);
    if (!SAFE_NAME.test(name)) throw new FieldError(field, `Tên ảnh không hợp lệ: ${src}`);
    full = path.join(/* turbopackIgnore: true */ UPLOAD_DIR, name);
  } else {
    full = path.resolve(/* turbopackIgnore: true */ PUBLIC_DIR, "." + path.posix.normalize(src));
    if (!full.startsWith(PUBLIC_DIR + path.sep)) throw new FieldError(field, `Đường dẫn ảnh không hợp lệ: ${src}`);
  }
  let buf: Buffer;
  try {
    buf = await fs.readFile(/* turbopackIgnore: true */ full);
  } catch {
    throw new FieldError(field, `Không đọc được ảnh ${src} trên máy chủ`);
  }
  if (buf.byteLength > MAX_IMAGE_BYTES) throw new FieldError(field, `Ảnh ${src} vượt quá 5 MB`);
  // Declare the REAL format (read from the bytes), never the one implied by the file name: files uploaded
  // before this check existed may be e.g. WebP saved as ".jpg", which the backend rejects (IMAGE_INVALID).
  const format = sniffImage(buf);
  if (!format || !(ACCEPTED_IMAGE_TYPES as readonly string[]).includes(format.mime)) {
    throw new FieldError(field, `Ảnh ${path.basename(full)} không phải JPEG, PNG, GIF, WebP hoặc AVIF – hãy tải ảnh khác`);
  }
  const name = path.basename(full, path.extname(full)) + format.ext;
  return new File([new Uint8Array(buf)], name, { type: format.mime });
}

/** Expire the public cache tags of a resource (read-your-own-writes on the website). */
function invalidate(resource: "products" | "news" | "categories") {
  for (const tag of TAGS_TO_INVALIDATE[resource]) revalidateTag(tag, { expire: 0 });
}

/** Map backend slug/category errors onto the admin form fields. */
export function fieldOf(error: unknown): { field?: string; message: string } {
  if (error instanceof FieldError) return { field: error.field, message: error.message };
  if (isApiError(error)) {
    if (["PRODUCT_SLUG_EXISTS", "NEWS_SLUG_EXISTS", "SLUG_INVALID"].includes(error.code)) return { field: "slug", message: error.message };
    if (["CATEGORY_NOT_FOUND", "CATEGORY_SITE_MISMATCH"].includes(error.code)) return { field: "categorySlug", message: error.message };
    if (["IMAGE_INVALID", "IMAGE_TOO_LARGE", "PRODUCT_IMAGE_LIMIT"].includes(error.code)) return { field: "images", message: error.message };
    return { message: error.status >= 500 && error.requestId ? `${error.message} (Mã tra cứu: ${error.requestId})` : error.message };
  }
  return { message: "Lưu lên backend thất bại" };
}

/* ================================ products ================================ */

/** `description` is rich-text HTML from the editor (sanitized below before it is sent). */
type ProductCore = { slug: string; name: string; categorySlug: string; shortDescription: string; description: string; images?: string[] };

async function findBackendProduct(site: VerticalId, slug: string): Promise<BeAdminProduct | null> {
  try {
    const p = await serverApi.products.getBySlug(slug, undefined, { fresh: true });
    if (p.site_type !== SITE_TYPE_OF[site]) return null;
    return await serverApi.products.getAdmin(p.id);
  } catch (e) {
    if (isApiError(e) && e.status === 404) return null;
    throw e;
  }
}

/**
 * Everything the edit form needs that the list API does not return.
 * `GET /api/v1/products` has only `short_description`; `long_description` exists only in the detail API
 * (doc §3 "ProductListItem không có long_description"). Opening the form with list data would show an empty
 * long description and the next save would send `long_description=""`, wiping it on the backend.
 * Always read fresh (no data cache): the editor must see exactly what is stored.
 */
export async function loadProductForEdit(site: VerticalId, slug: string) {
  const p = await serverApi.products.getBySlug(slug, undefined, { fresh: true });
  if (p.site_type !== SITE_TYPE_OF[site]) throw new FieldError("slug", "Sản phẩm không thuộc chuyên trang này");
  // legacy plain text is converted to paragraphs so the rich-text editor shows it correctly
  return { shortDescription: p.short_description, description: toRichHtml(p.long_description), images: p.images ?? [] };
}

/**
 * Create or update one product in the backend.
 * `originalSlug` = slug before editing (null → create).
 */
export async function syncProductToBackend(site: VerticalId, input: ProductCore, originalSlug: string | null): Promise<BeAdminProduct> {
  const categories = await serverApi.categories.list({ site_type: SITE_TYPE_OF[site] });
  const category = categories.find((c) => c.slug === input.categorySlug);
  if (!category) throw new FieldError("categorySlug", "Danh mục này chưa có trên backend – tạo ở mục Danh mục (BE) trước");

  const core = {
    site_type: SITE_TYPE_OF[site],
    name: input.name,
    slug: input.slug,
    category_id: category.id,
    short_description: input.shortDescription,
    // never trust the browser: only the allowlisted HTML reaches the backend ("" when visually empty)
    long_description: sanitizeRichText(input.description),
  };
  const images = input.images ?? [];
  const existing = originalSlug ? await findBackendProduct(site, originalSlug) : null;

  let saved: BeAdminProduct;
  if (!existing) {
    const files = await Promise.all(images.map((src) => loadImageFile(src, "images")));
    saved = await serverApi.products.create({ ...core, images: files });
  } else {
    const byPath = new Map(existing.image_items.map((i) => [stripQuery(i.url), i.id]));
    const files: File[] = [];
    const plan: ImagePlanItem[] = [];
    for (const src of images) {
      const id = byPath.get(stripQuery(src));
      if (id !== undefined) plan.push({ image_id: id });
      else {
        files.push(await loadImageFile(src, "images"));
        plan.push({ file_index: files.length - 1 });
      }
    }
    const originalIds = [...existing.image_items].sort((a, b) => a.position - b.position).map((i) => i.id);
    const unchanged = files.length === 0 && plan.length === originalIds.length && plan.every((p, i) => "image_id" in p && p.image_id === originalIds[i]);
    saved = await serverApi.products.update(existing.id, unchanged ? core : { ...core, images: files, image_plan: plan });
  }
  invalidate("products");
  return saved;
}

/**
 * Delete a product in the backend by slug (`DELETE /api/v1/admin/products/{id}`).
 * Input: site and slug. A slug that does not exist in that site is ignored (already deleted).
 * Afterwards the public `products` cache tag is expired so listings update at once.
 */
export async function deleteProductFromBackend(site: VerticalId, slug: string): Promise<void> {
  const existing = await findBackendProduct(site, slug);
  if (existing) await serverApi.products.remove(existing.id);
  invalidate("products");
}

/* ================================== news ================================== */

async function findBackendNews(site: ArticleSite, slug: string) {
  const siteType = SITE_TYPE_OF[site];
  for (let page = 1; page <= 20; page++) {
    const res = await serverApi.news.adminList({ site_type: siteType, page, per_page: 100, sort_by: "id", order: "desc" });
    const hit = res.items.find((n) => n.slug === slug);
    if (hit) return serverApi.news.getAdmin(hit.id);
    if (page >= res.pages) break;
  }
  return null;
}

/** Create or update one news article ("tin-tuc") in the backend. */
export async function syncNewsToBackend(site: ArticleSite, article: StoredArticle, originalSlug: string | null) {
  const existing = originalSlug ? await findBackendNews(site, originalSlug) : null;
  const cover = article.cover?.trim();
  const keepCover = !!cover && !!existing?.thumbnail && stripQuery(existing.thumbnail) === stripQuery(cover);
  const input = {
    site_type: SITE_TYPE_OF[site],
    title: article.title,
    slug: article.slug,
    content: encodeBlocks(article.content),
    // Always send the publish state – omitting it would unpublish (§5.4).
    is_published: !article.draft,
    thumbnail: cover && !keepCover ? await loadImageFile(cover, "cover") : undefined,
    remove_thumbnail: !cover && !!existing?.thumbnail ? true : undefined,
  };
  const saved = existing ? await serverApi.news.update(existing.id, input) : await serverApi.news.create(input);
  invalidate("news");
  return saved;
}

/**
 * Delete a news article in the backend by slug (`DELETE /api/v1/admin/news/{id}`).
 * A slug that does not exist is ignored; the public `news` cache tag is expired afterwards.
 */
export async function deleteNewsFromBackend(site: ArticleSite, slug: string): Promise<void> {
  const existing = await findBackendNews(site, slug);
  if (existing) await serverApi.news.remove(existing.id);
  invalidate("news");
}

export { ApiError };

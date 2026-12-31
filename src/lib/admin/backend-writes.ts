/**
 * Admin writes to the backend, executed IN THE BROWSER with the admin's token (lib/api/browser.ts).
 * Replaces the former server module `admin-sync.server.ts`: the website server no longer touches
 * products or news.
 *
 * Endpoints used:
 *   products  GET /api/v1/products/{slug} · GET /api/v1/categories · GET /api/v1/admin/products/{id}
 *             POST /api/v1/admin/products (multipart) · PUT /api/v1/admin/products/{id} (multipart, image_plan)
 *             DELETE /api/v1/admin/products/{id}
 *   news      GET /api/v1/admin/news (+/{id}) · POST · PUT · DELETE /api/v1/admin/news(/{id})
 *
 * Images: files picked in the admin are kept IN MEMORY as `blob:` previews (pending-images.ts) and sent
 * as real files only when the admin presses Save. Images already on the backend are kept by `image_id`.
 * Same-origin paths (`/images/…`) are fetched by the browser and uploaded; other external URLs are refused
 * (the backend stores files, not links).
 */
import { browserApi } from "@/lib/api/browser";
import { ACCEPTED_IMAGE_TYPES, MAX_IMAGE_BYTES } from "@/lib/api/constants";
import { isApiError } from "@/lib/api/errors";
import { SITE_TYPE_OF } from "@/lib/api/site-map";
import type { ArticleSite, StoredArticle } from "@/lib/articles/schema";
import { encodeBlocks } from "@/lib/backend/content-codec";
import { toArticle, type BeArticle } from "@/lib/backend/news-mapper";
import { sniffImage } from "@/lib/image-sniff";
import { toRichHtml } from "@/lib/rich-text/format";
import { sanitizeRichTextClient } from "@/lib/rich-text/sanitize.client";
import type { VerticalId } from "@/lib/verticals";
import type { AdminProduct as BeAdminProduct, ImagePlanItem } from "@/types/api";
import { addPendingImage, pendingImage } from "./pending-images";
import { batchAdminWrites } from "@/lib/api/browser-transport";
import { optimizeImage } from "@/services/upload.service";
import { rememberLocalPreview } from "@/lib/media/local-preview";
import { flagOf } from "@/lib/products/flag";
import { imageKey, toMediaUrl } from "@/lib/media/url";

/** Thrown for problems that belong to one form field. */
class FieldError extends Error {
  constructor(public field: string, message: string) {
    super(message);
  }
}


/** Turn an image reference of the form into a File to upload (see file header). */
async function toFile(src: string, field: string): Promise<File> {
  let blob: Blob;
  let name = "anh";
  const pending = pendingImage(src);
  if (pending) {
    // large photos → max 2000 px WebP: faster upload, smaller bucket files, faster first resize on the website
    blob = await optimizeImage(pending);
    name = pending.name.replace(/\.[^.]+$/, "") || name;
  } else if (src.startsWith("/") && !src.startsWith("//")) {
    const res = await fetch(src).catch(() => null);
    if (!res?.ok) throw new FieldError(field, `Không đọc được ảnh ${src}`);
    blob = await res.blob();
    name = src.split("/").pop()?.replace(/\.[^.]+$/, "") || name;
  } else {
    throw new FieldError(field, "Ảnh từ đường dẫn ngoài chưa lưu được lên hệ thống – hãy tải ảnh từ máy lên.");
  }
  if (blob.size > MAX_IMAGE_BYTES) throw new FieldError(field, `Ảnh "${name}" lớn hơn 5 MB – hãy chọn ảnh nhỏ hơn.`);
  // Declare the REAL format (read from the bytes), never the one implied by the file name (IMAGE_INVALID otherwise).
  const format = sniffImage(new Uint8Array(await blob.slice(0, 512).arrayBuffer()));
  if (!format || !(ACCEPTED_IMAGE_TYPES as readonly string[]).includes(format.mime)) {
    throw new FieldError(field, `Ảnh "${name}" không phải JPEG, PNG, GIF, WebP hoặc AVIF – hãy chọn ảnh khác.`);
  }
  return new File([blob], name + format.ext, { type: format.mime });
}

/**
 * The backend answered with the links of the photos just uploaded: show those photos from the admin's memory
 * (lib/media/local-preview.ts) under both link forms pages may use, so the list / form never waits for the
 * optimizer's first resize. `pairs` = [returned link, uploaded file].
 */
function rememberUploads(pairs: [string | null | undefined, File | undefined][]) {
  for (const [url, file] of pairs) {
    if (!url || !file) continue;
    rememberLocalPreview(url, file);
    const media = toMediaUrl(url);
    if (media && media !== url) rememberLocalPreview(media, file);
  }
}

/** The product/record no longer exists on the backend (deleted elsewhere or by another admin). */
class GoneError extends Error {}

/** Map backend slug/category/image errors onto the admin form fields. */
function fieldOf(error: unknown): { field?: string; message: string } {
  if (error instanceof FieldError) return { field: error.field, message: error.message };
  if (error instanceof GoneError) return { message: error.message };
  if (isApiError(error)) {
    if (["PRODUCT_SLUG_EXISTS", "NEWS_SLUG_EXISTS", "SLUG_INVALID"].includes(error.code)) return { field: "slug", message: error.message };
    if (["CATEGORY_NOT_FOUND", "CATEGORY_SITE_MISMATCH"].includes(error.code)) return { field: "categorySlug", message: error.message };
    if (["IMAGE_INVALID", "IMAGE_TOO_LARGE", "PRODUCT_IMAGE_LIMIT"].includes(error.code)) return { field: "images", message: error.message };
    // the chosen label was deleted meanwhile / belongs to another site: the form reloads the label list
    if (["PRODUCT_FLAG_NOT_FOUND", "PRODUCT_FLAG_SITE_MISMATCH"].includes(error.code)) return { field: "flagId", message: "Nhãn này không còn dùng được – hãy chọn lại nhãn." };
    return { message: error.status >= 500 && error.requestId ? `${error.message} (Mã tra cứu: ${error.requestId})` : error.message };
  }
  return { message: "Chưa lưu được. Vui lòng thử lại." };
}

export type WriteResult = { ok: true; slug?: string } | { ok: false; error: string; fieldErrors?: Record<string, string>; code?: "FORBIDDEN" | "GONE" };

/** Run a write and turn any failure into a form result (field error or toast message). */
async function asResult(run: () => Promise<{ slug?: string } | void>): Promise<WriteResult> {
  try {
    const r = await run();
    return { ok: true, ...(r ?? {}) };
  } catch (e) {
    const { field, message } = fieldOf(e);
    if (isApiError(e) && e.status === 401) return { ok: false, error: message, code: "FORBIDDEN" };
    if (e instanceof GoneError) return { ok: false, error: message, code: "GONE" };
    return { ok: false, error: field ? "Vui lòng kiểm tra các ô được đánh dấu" : message, fieldErrors: field ? { [field]: message } : undefined };
  }
}

/* ================================ products ================================ */

/** `description` is rich-text HTML from the editor (sanitized before it is sent). */

// export type ProductCore = { slug: string; name: string; categorySlug: string; shortDescription: string; description: string; flag?: string; images?: string[] };

export type ProductCore = {
  slug: string;
  name: string;
  categorySlug: string;
  shortDescription: string;
  description: string;
  images?: string[];
  /** Label id of the same site (`GET /api/v1/product-flags`), `null` = no label. */
  flagId?: number | null;
  /** `false` = draft (admin only). Omitted = keep the current state (new products: published). */
  published?: boolean;
};

/** Message when a product id no longer exists on the backend (deleted elsewhere). */
export const PRODUCT_GONE = "Sản phẩm không còn trên hệ thống – danh sách đã được tải lại.";

/**
 * The product by backend id through the ADMIN detail API (`GET /admin/products/{id}`), drafts included.
 * The public `/products/{slug}` must not be used here: it returns published products only (a draft is 404).
 */
async function findBackendProduct(site: VerticalId, id: number): Promise<BeAdminProduct | null> {
  try {
    const p = await browserApi.products.getAdmin(id);
    return p.site_type === SITE_TYPE_OF[site] ? p : null;
  } catch (e) {
    if (isApiError(e) && e.status === 404) return null;
    throw e;
  }
}

/**
 * Everything the edit form needs that the list API does not return (`long_description` is only in the
 * detail API). Opening the form with list data would show an empty long description and the next save
 * would wipe it on the backend. Admin detail API by id (drafts included).
 */
export async function loadProductForEdit(site: VerticalId, id: number): Promise<{ ok: true; product: { shortDescription: string; description: string; flag?: string; flagId: number | null; images: string[] } } | { ok: false; error: string; gone?: boolean }> {
  try {
    const p = await findBackendProduct(site, id);
    if (!p) return { ok: false, error: PRODUCT_GONE, gone: true };
    return { ok: true, product: { shortDescription: p.short_description, description: toRichHtml(p.long_description), ...flagFieldsOf(p), images: (p.images ?? []).map((u) => toMediaUrl(u)) } };
  } catch (e) {
    return { ok: false, error: fieldOf(e).message };
  }
}

/** Label of a backend product for the form: name (badge preview) + id (picker). */
function flagFieldsOf(p: BeAdminProduct): { flag?: string; flagId: number | null } {
  const { id, name } = flagOf(p);
  return { flag: name, flagId: id ?? null };
}

/** Create (`originalId` = null) or update the product with this backend id. */
export function saveProduct(site: VerticalId, input: ProductCore, originalId: number | null): Promise<WriteResult> {
  return asResult(async () => {
    const categories = await browserApi.categories.list({ site_type: SITE_TYPE_OF[site] });
    const category = categories.find((c) => c.slug === input.categorySlug);
    if (!category) throw new FieldError("categorySlug", "Danh mục này chưa có trên hệ thống – tạo ở mục Danh mục trước.");

    const core = {
      site_type: SITE_TYPE_OF[site],
      name: input.name,
      slug: input.slug,
      category_id: category.id,
      short_description: input.shortDescription,
      // only the allowlisted HTML reaches the backend ("" when visually empty); pages sanitize again on render
      long_description: sanitizeRichTextClient(input.description),
      ...(input.published !== undefined ? { is_published: input.published } : {}),
    };
    const images = input.images ?? [];
    const existing = originalId !== null ? await findBackendProduct(site, originalId) : null;
    // editing a product that was deleted meanwhile: never re-create it silently
    if (originalId !== null && !existing) throw new GoneError(PRODUCT_GONE);

    if (!existing) {
      const files = await Promise.all(images.map((src) => toFile(src, "images")));
      const created = await browserApi.products.create({ ...core, ...(input.flagId ? { flag_id: input.flagId } : {}), images: files });
      const items = [...(created?.image_items ?? [])].sort((a, b) => a.position - b.position);
      rememberUploads(items.map((it, i) => [it.url, files[i]]));
      return { slug: input.slug };
    }
    const byPath = new Map(existing.image_items.map((i) => [imageKey(i.url), i.id]));
    const files: File[] = [];
    const plan: ImagePlanItem[] = [];
    for (const src of images) {
      const id = byPath.get(imageKey(src));
      if (id !== undefined) plan.push({ image_id: id });
      else {
        files.push(await toFile(src, "images"));
        plan.push({ file_index: files.length - 1 });
      }
    }
    const originalIds = [...existing.image_items].sort((a, b) => a.position - b.position).map((i) => i.id);
    const unchanged = files.length === 0 && plan.length === originalIds.length && plan.every((p, i) => "image_id" in p && p.image_id === originalIds[i]);
    // label: sent only when it changed (omitted = keep; null → `flag_id=` removes it), so a label deleted by another
    // admin meanwhile never blocks saving the other fields
    const wantedFlag = input.flagId ?? null;
    const flag = wantedFlag !== (flagOf(existing).id ?? null) ? { flag_id: wantedFlag } : {};
    const updated = await browserApi.products.update(existing.id, unchanged ? { ...core, ...flag } : { ...core, ...flag, images: files, image_plan: plan });
    if (files.length) {
      // the returned order = the plan's order → the photo at a `file_index` slot is that new file
      const items = [...(updated?.image_items ?? [])].sort((a, b) => a.position - b.position);
      rememberUploads(plan.map((p, i) => ["file_index" in p ? items[i]?.url : undefined, "file_index" in p ? files[p.file_index] : undefined]));
    }
    return { slug: input.slug };
  });
}

/**
 * Publish / unpublish several products (admin → select drafts → "Đăng"). One `PUT {is_published}` per product
 * (the backend has no bulk endpoint), sequential so the 100 req/min limit and the bucket are not hammered.
 * `onProgress(done, total)` drives the progress label. Returns the ids that failed with their message.
 */
export async function setProductsPublished(
  ids: number[],
  published: boolean,
  onProgress?: (done: number, total: number) => void,
): Promise<{ ok: number; failed: { id: number; error: string }[] }> {
  const failed: { id: number; error: string }[] = [];
  let ok = 0;
  await batchAdminWrites(async () => {
    for (const [i, id] of ids.entries()) {
      try {
        await browserApi.products.update(id, { is_published: published });
        ok++;
      } catch (e) {
        failed.push({ id, error: fieldOf(e).message });
        if (isApiError(e) && e.status === 401) break; // signed out: the rest would fail the same way
      }
      onProgress?.(i + 1, ids.length);
    }
  });
  return { ok, failed };
}

/**
 * Duplicate: copy the photos of a product into new, not-yet-saved images (they are uploaded again when the copy
 * is saved – the backend has no "copy image" call). Photos that cannot be read (e.g. the bucket refuses the
 * browser) are skipped; `skipped` tells the admin to add them again.
 */
export async function copyProductImages(urls: string[]): Promise<{ images: string[]; skipped: number }> {
  const images: string[] = [];
  let skipped = 0;
  for (const [i, url] of urls.entries()) {
    try {
      const res = await fetch(url, { mode: "cors", credentials: "omit" });
      if (!res.ok) throw new Error(String(res.status));
      const blob = await res.blob();
      images.push(addPendingImage(new File([blob], `anh-${i + 1}`, { type: blob.type || "image/webp" })));
    } catch {
      skipped++;
    }
  }
  return { images, skipped };
}

/**
 * Delete a product (and its images) by backend id (`DELETE /admin/products/{id}`).
 * A product that no longer exists is reported (`PRODUCT_GONE`), not shown as deleted.
 */
export function deleteProduct(site: VerticalId, id: number): Promise<WriteResult> {
  return asResult(async () => {
    const existing = await findBackendProduct(site, id);
    if (!existing) throw new GoneError(PRODUCT_GONE);
    await browserApi.products.remove(existing.id);
  });
}

/* ================================== news ================================== */

/** Every news item of a site incl. drafts, with content (the editor needs it; the list API has none). */
export async function loadAdminNews(site: ArticleSite): Promise<BeArticle[]> {
  const siteType = SITE_TYPE_OF[site];
  const ids: number[] = [];
  for (let page = 1; page <= 20; page++) {
    const res = await browserApi.news.adminList({ site_type: siteType, page, per_page: 100, sort_by: "updated_at", order: "desc" });
    ids.push(...res.items.map((n) => n.id));
    if (page >= res.pages) break;
  }
  const out: BeArticle[] = [];
  for (let i = 0; i < ids.length; i += 5) {
    const batch = await Promise.all(ids.slice(i, i + 5).map((id) => browserApi.news.getAdmin(id)));
    out.push(...batch.map((n) => toArticle(site, n)));
  }
  return out;
}

async function findBackendNews(site: ArticleSite, slug: string) {
  const siteType = SITE_TYPE_OF[site];
  for (let page = 1; page <= 20; page++) {
    const res = await browserApi.news.adminList({ site_type: siteType, page, per_page: 100, sort_by: "id", order: "desc" });
    const hit = res.items.find((n) => n.slug === slug);
    if (hit) return browserApi.news.getAdmin(hit.id);
    if (page >= res.pages) break;
  }
  return null;
}

/** Create (`originalSlug` = null) or update one news article. */
export function saveNews(site: ArticleSite, article: StoredArticle, originalSlug: string | null): Promise<WriteResult> {
  return asResult(async () => {
    const existing = originalSlug ? await findBackendNews(site, originalSlug) : null;
    const cover = article.cover?.trim();
    const keepCover = !!cover && !!existing?.thumbnail && imageKey(existing.thumbnail) === imageKey(cover);
    const input = {
      site_type: SITE_TYPE_OF[site],
      title: article.title,
      slug: article.slug,
      // news body = rich-text HTML (article editor), cleaned with the same "article" allowlist the pages use;
      // older block content (no html) is still encoded with the text codec.
      content: article.html !== undefined ? sanitizeRichTextClient(article.html, "article") : encodeBlocks(article.content),
      // Always send the publish state – omitting it would unpublish.
      is_published: !article.draft,
      thumbnail: cover && !keepCover ? await toFile(cover, "cover") : undefined,
      remove_thumbnail: !cover && !!existing?.thumbnail ? true : undefined,
    };
    const saved = existing ? await browserApi.news.update(existing.id, input) : await browserApi.news.create(input);
    if (input.thumbnail) rememberUploads([[saved?.thumbnail, input.thumbnail]]);
    return { slug: article.slug };
  });
}

/** Delete a news article by slug. A slug that no longer exists counts as done. */
export function deleteNews(site: ArticleSite, slug: string): Promise<WriteResult> {
  return asResult(async () => {
    const existing = await findBackendNews(site, slug);
    if (existing) await browserApi.news.remove(existing.id);
  });
}

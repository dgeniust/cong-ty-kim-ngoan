/**
 * Multipart helpers for product images and news thumbnails.
 *
 * API Doc Reference: FRONTEND_API_INTEGRATION.md §5 "Upload và quản lý ảnh", §7.4–7.6.
 *
 * Rules implemented here:
 *  - Real `File` objects only (no base64/URL). Product field: repeated `images`; news field: `thumbnail`.
 *  - Primitives are appended as strings; `undefined`/`null` are NEVER appended (they would become
 *    the literal strings "undefined"/"null" and overwrite data).
 *  - `image_plan` is appended as `JSON.stringify(plan)`, never as an array.
 *  - Content-Type is left to fetch so the multipart boundary is generated correctly.
 *  - Client-side pre-validation (type/size/count) mirrors the backend limits; the backend still decides.
 */
import { ACCEPTED_IMAGE_TYPES, MAX_IMAGE_BYTES, MAX_PRODUCT_IMAGES } from "@/lib/api/constants";
import type { ImagePlanItem, NewsWriteInput, ProductCreateInput, ProductUpdateInput } from "@/types/api";

type Primitive = string | number | boolean;

function appendIfDefined(form: FormData, key: string, value: Primitive | null | undefined) {
  if (value === undefined || value === null) return;
  form.append(key, String(value));
}

/** Validate one image file against backend limits. Returns a Vietnamese error or `null`. */
export function validateImageFile(file: File): string | null {
  if (!(ACCEPTED_IMAGE_TYPES as readonly string[]).includes(file.type)) {
    return `"${file.name}" không đúng định dạng (chỉ JPEG, PNG, GIF, WebP, AVIF).`;
  }
  if (file.size > MAX_IMAGE_BYTES) return `"${file.name}" vượt quá 5 MB.`;
  if (file.size === 0) return `"${file.name}" rỗng.`;
  return null;
}

/**
 * Validate an `image_plan` against the current product images and the appended files (§5.3):
 * ids must belong to the product and be unique, every `file_index` must be in range and every
 * uploaded file must be referenced exactly once, final count <= 10.
 */
export function validateImagePlan(plan: ImagePlanItem[], existingIds: number[], fileCount: number): string | null {
  if (plan.length > MAX_PRODUCT_IMAGES) return `Tối đa ${MAX_PRODUCT_IMAGES} ảnh cho mỗi sản phẩm.`;
  const ids = new Set<number>();
  const files = new Set<number>();
  for (const item of plan) {
    if ("image_id" in item) {
      if (!existingIds.includes(item.image_id)) return "Ảnh không thuộc sản phẩm đang sửa.";
      if (ids.has(item.image_id)) return "Một ảnh bị lặp trong danh sách.";
      ids.add(item.image_id);
    } else {
      if (!Number.isInteger(item.file_index) || item.file_index < 0 || item.file_index >= fileCount) return "Chỉ số file ảnh không hợp lệ.";
      if (files.has(item.file_index)) return "Một file ảnh bị lặp trong danh sách.";
      files.add(item.file_index);
    }
  }
  if (files.size !== fileCount) return "Mọi file ảnh mới phải xuất hiện đúng một lần trong danh sách.";
  return null;
}

/** Build the multipart body of `POST /api/v1/admin/products` (§7.4). */
export function buildProductCreateForm(input: ProductCreateInput): FormData {
  const form = new FormData();
  form.append("site_type", String(input.site_type));
  form.append("name", input.name);
  form.append("slug", input.slug);
  form.append("category_id", String(input.category_id));
  // both descriptions are required on create but may be empty; never append `undefined` (it would become "undefined")
  form.append("short_description", input.short_description ?? "");
  form.append("long_description", input.long_description ?? "");
  for (const file of input.images ?? []) form.append("images", file);
  return form;
}

/** Build the multipart body of `PUT /api/v1/admin/products/{id}` (§7.5). Omitted fields are kept. */
export function buildProductUpdateForm(input: ProductUpdateInput): FormData {
  const form = new FormData();
  appendIfDefined(form, "site_type", input.site_type);
  appendIfDefined(form, "name", input.name);
  appendIfDefined(form, "slug", input.slug);
  appendIfDefined(form, "category_id", input.category_id);
  appendIfDefined(form, "short_description", input.short_description);
  appendIfDefined(form, "long_description", input.long_description);
  for (const file of input.images ?? []) form.append("images", file);
  if (input.image_plan) form.append("image_plan", JSON.stringify(input.image_plan));
  return form;
}

/**
 * Build the body for `POST|PUT /api/v1/admin/news*` (§7.6).
 * Returns JSON when no file is attached (simpler, smaller) and multipart when a thumbnail is uploaded.
 * `is_published` is always sent so a PUT never silently unpublishes an article.
 */
export function buildNewsBody(input: NewsWriteInput): FormData | Record<string, unknown> {
  if (input.thumbnail && input.remove_thumbnail) {
    throw new Error("Không thể vừa tải ảnh mới vừa xoá ảnh đại diện.");
  }
  if (!input.thumbnail) {
    const body: Record<string, unknown> = {
      site_type: input.site_type,
      title: input.title,
      slug: input.slug,
      content: input.content,
      is_published: input.is_published,
    };
    if (input.remove_thumbnail) body.remove_thumbnail = true;
    return body;
  }
  const form = new FormData();
  form.append("site_type", String(input.site_type));
  form.append("title", input.title);
  form.append("slug", input.slug);
  form.append("content", input.content);
  form.append("is_published", String(input.is_published));
  form.append("thumbnail", input.thumbnail);
  return form;
}

/**
 * Optional client-side downscale/re-encode to keep uploads small (faster uploads, fewer 413s,
 * and fits hosting body limits). Only large, still raster images are touched; GIF/AVIF and small
 * files are returned unchanged. Runs in the browser only.
 */
export async function optimizeImage(file: File, opts: { maxDimension?: number; quality?: number; minBytes?: number } = {}): Promise<File> {
  const maxDimension = opts.maxDimension ?? 2000;
  const minBytes = opts.minBytes ?? 1_500_000;
  if (typeof window === "undefined" || typeof createImageBitmap === "undefined") return file;
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < minBytes) {
      bitmap.close();
      return file;
    }
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", opts.quality ?? 0.86));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".webp", { type: "image/webp", lastModified: Date.now() });
  } catch {
    return file;
  }
}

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
 *  - Type/size checks happen when the admin picks a file (components/admin/notion-ui.tsx) and before upload
 *    (lib/admin/backend-writes.ts); the backend still decides.
 */
import type { NewsWriteInput, ProductCreateInput, ProductUpdateInput } from "@/types/api";

type Primitive = string | number | boolean;

function appendIfDefined(form: FormData, key: string, value: Primitive | null | undefined) {
  if (value === undefined || value === null) return;
  form.append(key, String(value));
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
  appendIfDefined(form, "flag_id", input.flag_id); // omitted = created without a label
  appendIfDefined(form, "is_published", input.is_published);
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
  // undefined = keep the current label, null = remove it (`flag_id=`), number = set it
  if (input.flag_id !== undefined) form.append("flag_id", input.flag_id === null ? "" : String(input.flag_id));
  appendIfDefined(form, "is_published", input.is_published);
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
 * Client-side re-encode of every photo before it is uploaded: max `UPLOAD_MAX_DIMENSION` px on the long side,
 * WebP at `UPLOAD_QUALITY`. Why always (not only for big files): the website's image optimizer downloads the
 * ORIGINAL from the bucket the first time a width is asked for – a 2 MB JPEG or a 10 MB PNG makes that first
 * view slow, a ~300 KB WebP does not. Larger than 1920 px is never shown (largest `deviceSizes` in
 * next.config.ts), so nothing visible is lost. WebP keeps transparency (packshots on transparent PNG stay
 * transparent). GIF (animation) and AVIF are sent unchanged; a file that is already a small WebP within the
 * size limit is kept as is, so re-saving never degrades a photo twice. Runs in the browser only.
 */
export const UPLOAD_MAX_DIMENSION = 1920;
export const UPLOAD_QUALITY = 0.82;
/** An already-WebP upload at or below this size and within the dimension limit is not re-encoded. */
const KEEP_WEBP_BYTES = 450_000;

export async function optimizeImage(file: File, opts: { maxDimension?: number; quality?: number } = {}): Promise<File> {
  const maxDimension = opts.maxDimension ?? UPLOAD_MAX_DIMENSION;
  if (typeof window === "undefined" || typeof createImageBitmap === "undefined") return file;
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return file;
  try {
    // honour the camera's EXIF rotation, so the stored WebP (which has no EXIF) is upright
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.type === "image/webp" && file.size <= KEEP_WEBP_BYTES) {
      bitmap.close();
      return file;
    }
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return file;
    }
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", opts.quality ?? UPLOAD_QUALITY));
    // browsers without a WebP encoder (old Safari) hand back PNG – never upload that instead of the original
    if (!blob || blob.type !== "image/webp" || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".webp", { type: "image/webp", lastModified: Date.now() });
  } catch {
    return file;
  }
}

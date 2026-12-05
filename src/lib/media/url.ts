/**
 * Stable image links for backend photos (shared by server and browser code).
 *
 * Problem: the backend returns presigned bucket links (`https://bucket/products/1/ab12….webp?X-Amz-…`)
 * that expire after 16 min and get a NEW signature every time they are signed again. A new signature
 * = a new URL, so every cache (browser, CDN, Next.js image optimizer) treated the same photo as a new
 * one: download the original again, resize it again → slow photos, and broken photos on pages cached
 * longer than 16 min.
 *
 * Solution: the PATH of a bucket file never changes (the file name is a random hash; a new photo gets a
 * new name). The website shows `/media/<path>` instead – permanent, same-origin – and the route
 * `app/media/[...path]/route.ts` fetches the file with a valid signature when a cache asks for it.
 */
import { isBackendImage } from "@/lib/image-hosts";

export const MEDIA_PREFIX = "/media";

/** One path segment of a bucket file: letters, digits, `_`, `-`, `.` (not starting with a dot). */
const SEGMENT = /^[A-Za-z0-9_-][A-Za-z0-9._-]{0,127}$/;
/** Raster formats only (an SVG could carry script). */
const EXTENSION = /\.(webp|png|jpe?g|gif|avif)$/i;
const MAX_SEGMENTS = 6;

/**
 * Bucket-relative path from path segments, or `null` when they are not a safe image path.
 * Input: `["products", "1", "ab12.webp"]`. Output: `"/products/1/ab12.webp"`.
 */
export function mediaKeyFromSegments(segments: readonly string[]): string | null {
  if (segments.length < 1 || segments.length > MAX_SEGMENTS) return null;
  if (!segments.every((s) => SEGMENT.test(s))) return null;
  if (!EXTENSION.test(segments[segments.length - 1])) return null;
  return `/${segments.join("/")}`;
}

/** Bucket-relative path of a backend bucket URL (`null` for anything else or an unsafe path). */
export function bucketKey(src: string): string | null {
  if (!isBackendImage(src)) return null;
  try {
    return mediaKeyFromSegments(new URL(src).pathname.split("/").filter(Boolean));
  } catch {
    return null;
  }
}

/**
 * Stable website link for an image.
 * Input: any image src. Output: `/media/<path>` for a backend bucket link, the input unchanged otherwise
 * (files in `public/`, `blob:` previews, other sites, empty values).
 */
export function toMediaUrl(src: string): string;
export function toMediaUrl(src: string | null | undefined): string | undefined;
export function toMediaUrl(src: string | null | undefined): string | undefined {
  if (!src) return src ?? undefined;
  const key = bucketKey(src);
  return key ? `${MEDIA_PREFIX}${key}` : src;
}

/**
 * Identity of an image regardless of how it is written: the bucket path for a bucket link (signed or
 * not) and for `/media/…`; the URL without query/hash otherwise. Used by the admin to recognise an
 * existing photo it must keep (instead of uploading it again).
 */
export function imageKey(src: string): string {
  if (src.startsWith(`${MEDIA_PREFIX}/`)) return src.slice(MEDIA_PREFIX.length).split(/[?#]/)[0];
  return bucketKey(src) ?? src.split(/[?#]/)[0];
}

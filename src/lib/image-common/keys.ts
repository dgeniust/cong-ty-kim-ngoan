/**
 * Image fields of the website content may hold an Image Common KEY instead of a path
 * (Admin → Thư viện ảnh: upload an image under a key, then type that key in the image field).
 *
 *   "/photos/lua.jpg", "https://…"   → a path / link, used as it is (default: the website's static images)
 *   "web.phanbon.banner"             → a key: replaced by its `image_url` before the page is rendered
 *
 * Which fields are images: the same names the admin's generic form shows as image inputs
 * (components/admin/common-editor/json-form.tsx), so the admin and the website always agree.
 * Shared by the server (one batched lookup per render) and the admin (thumbnails, previews).
 */

/** Field names whose string value (or array of strings) is an image. */
export const IMAGE_FIELD = /^(src|image|images|poster|firstFrame|firstFramePortrait|logo|cover|photo|photos|ogImage|img|background|thumbnail)$/i;

/** Backend rule for keys: 1–160 ASCII letters, digits, `_`, `.`, `-` (case-sensitive). */
export const IMAGE_KEY_PATTERN = /^[A-Za-z0-9_.-]{1,160}$/;

/** `true` when an image field value is a key (not a path, link, data: or blob: URL). */
export function isImageKeyRef(value: string | null | undefined): value is string {
  if (!value) return false;
  const v = value.trim();
  return v !== "" && !v.startsWith("/") && !/^[a-z][a-z0-9+.-]*:/i.test(v) && IMAGE_KEY_PATTERN.test(v);
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Every key used in the image fields of `value` (any depth), added to `out`. */
export function collectImageKeys(value: unknown, out: Set<string> = new Set(), imageField = false): Set<string> {
  if (typeof value === "string") {
    if (imageField && isImageKeyRef(value)) out.add(value.trim());
  } else if (Array.isArray(value)) {
    for (const v of value) collectImageKeys(v, out, imageField);
  } else if (isObj(value)) {
    for (const [k, v] of Object.entries(value)) collectImageKeys(v, out, IMAGE_FIELD.test(k));
  }
  return out;
}

/**
 * Copy of `value` with every key in an image field replaced by its link. A key that is not found becomes ""
 * (the component then shows its "no picture" state) – never the raw key, which is not a valid image path.
 */
export function applyImageKeys<T>(value: T, urls: ReadonlyMap<string, string>, imageField = false): T {
  if (typeof value === "string") {
    return (imageField && isImageKeyRef(value) ? (urls.get(value.trim()) ?? "") : value) as T;
  }
  if (Array.isArray(value)) return value.map((v) => applyImageKeys(v, urls, imageField)) as T;
  if (isObj(value)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = applyImageKeys(v, urls, IMAGE_FIELD.test(k));
    return out as T;
  }
  return value;
}

/** Keys per `GET /api/v1/image_common?keys=` request (backend limit). */
export const KEYS_PER_REQUEST = 100;

/** `list` split in chunks of ≤ 100 keys. */
export function chunkKeys(keys: Iterable<string>): string[][] {
  const all = [...keys].sort();
  const out: string[][] = [];
  for (let i = 0; i < all.length; i += KEYS_PER_REQUEST) out.push(all.slice(i, i + KEYS_PER_REQUEST));
  return out;
}

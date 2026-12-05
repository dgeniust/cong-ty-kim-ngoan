import "server-only";

import { createHash } from "node:crypto";

/**
 * "Compile" step for images stored as text in rich content (product long description, news body).
 *
 * Stored: `<img src="data:image/webp;base64,UklGR…">` (the admin uploads a photo, the browser turns it into text).
 * Rendered: `<img src="/anh-noi-dung/san-pham/{slug}/{hash}.webp">` – a short URL served by
 * app/anh-noi-dung/[kind]/[slug]/[file]/route.ts, which decodes the same text back to the image.
 *
 * Why not leave the data URI in the page: the image would travel inside the HTML (twice, with the React payload),
 * could not be lazy-loaded or cached by the browser/CDN, and would make every page view heavy.
 * The hash is taken from the image itself, so a changed image gets a new URL and the old one can be cached forever.
 */

export type InlineImageOwner = { kind: InlineImageKind; slug: string };
export type InlineImageKind = "san-pham" | "tin-tuc";
export const INLINE_IMAGE_KINDS: readonly InlineImageKind[] = ["san-pham", "tin-tuc"];

const DATA_URI = /data:image\/(webp|jpeg|png|gif);base64,([A-Za-z0-9+/]+={0,2})/g;
const EXT: Record<string, string> = { webp: "webp", jpeg: "jpg", png: "png", gif: "gif" };
const MIME: Record<string, string> = { webp: "image/webp", jpg: "image/jpeg", png: "image/png", gif: "image/gif" };

const hashOf = (base64: string) => createHash("sha256").update(base64).digest("base64url").slice(0, 16);

/** Replace every image stored as text in SANITIZED html by its short URL. */
export function externalizeInlineImages(html: string, owner: InlineImageOwner): string {
  if (!html.includes("data:image/")) return html;
  return html.replace(DATA_URI, (_, type: string, base64: string) => `/anh-noi-dung/${owner.kind}/${encodeURIComponent(owner.slug)}/${hashOf(base64)}.${EXT[type]}`);
}

/** Find the image whose short URL file name is `{hash}.{ext}` in a stored value. */
export function findInlineImage(stored: string, file: string): { bytes: Buffer; type: string } | null {
  const m = /^([\w-]{16})\.(webp|jpg|png|gif)$/.exec(file);
  if (!m) return null;
  for (const [, type, base64] of stored.matchAll(DATA_URI)) {
    if (EXT[type] === m[2] && hashOf(base64) === m[1]) return { bytes: Buffer.from(base64, "base64"), type: MIME[m[2]] };
  }
  return null;
}

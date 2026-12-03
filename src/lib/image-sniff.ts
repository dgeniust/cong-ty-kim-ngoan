/**
 * Detect an image's REAL format from its first bytes ("magic numbers").
 *
 * Why: browsers report an uploaded file's type from its NAME, not its content. Pictures saved from the
 * web are often WebP or AVIF files named `.jpg`; trusting that label made the backend reject them with
 * `422 IMAGE_INVALID` (it checks the file header against the declared type). Every server-side step that
 * stores or forwards an image therefore uses this detection instead of the browser's label.
 *
 * Input: the file's bytes (the first 32 are enough). Output: the detected format, or `null` when the bytes
 * are not one of the supported formats (e.g. HEIC photos, PDFs, renamed text files).
 */
export type ImageFormat = { mime: "image/jpeg" | "image/png" | "image/gif" | "image/webp" | "image/avif" | "image/svg+xml"; ext: ".jpg" | ".png" | ".gif" | ".webp" | ".avif" | ".svg" };

const ascii = (bytes: Uint8Array, start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end));

export function sniffImage(bytes: Uint8Array): ImageFormat | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { mime: "image/jpeg", ext: ".jpg" };
  if (bytes.length >= 8 && ascii(bytes, 1, 4) === "PNG" && bytes[0] === 0x89 && bytes[4] === 0x0d && bytes[5] === 0x0a) return { mime: "image/png", ext: ".png" };
  if (bytes.length >= 6 && (ascii(bytes, 0, 6) === "GIF87a" || ascii(bytes, 0, 6) === "GIF89a")) return { mime: "image/gif", ext: ".gif" };
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP") return { mime: "image/webp", ext: ".webp" };
  // ISO-BMFF: "ftyp" box at offset 4, major brand at 8 (avif = still image, avis = image sequence)
  if (bytes.length >= 12 && ascii(bytes, 4, 8) === "ftyp" && ["avif", "avis"].includes(ascii(bytes, 8, 12))) return { mime: "image/avif", ext: ".avif" };
  // SVG is text: allow a BOM, an XML declaration or comments before the <svg> root
  const head = new TextDecoder().decode(bytes.subarray(0, 512)).replace(/^﻿/, "").trimStart();
  if (/^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE svg[^>]*>\s*)?<svg[\s>]/i.test(head)) return { mime: "image/svg+xml", ext: ".svg" };
  return null;
}

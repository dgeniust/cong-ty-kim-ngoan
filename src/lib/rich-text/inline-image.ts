/**
 * Browser: photo file → image stored as text (`data:image/webp;base64,…`) for the rich-text editors.
 *
 * The photo is drawn on a canvas, scaled down and encoded as WebP, trying smaller sizes / lower quality until the
 * text fits {@link INLINE_IMAGE_TARGET} (~100 KB of image). The pixel size is returned so the page can reserve the
 * space before the image loads (no layout shift).
 */
import { INLINE_IMAGE_TARGET } from "./format";

export type InlineImage = { src: string; width: number; height: number; chars: number };

/** Tried in order until one fits: [longest side in px, WebP quality]. */
const STEPS: [number, number][] = [
  [1400, 0.82],
  [1400, 0.72],
  [1200, 0.72],
  [1000, 0.7],
  [900, 0.62],
  [800, 0.55],
];

const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif", "image/heic", "image/heif"];

/** Throws an Error with a Vietnamese message when the file cannot be used. */
export async function fileToInlineImage(file: File, target = INLINE_IMAGE_TARGET): Promise<InlineImage> {
  if (!file.type.startsWith("image/") || (file.type && !ACCEPTED.includes(file.type))) throw new Error("Chỉ nhận file ảnh (JPG, PNG, WebP, GIF)");
  if (file.size > 25_000_000) throw new Error("Ảnh lớn hơn 25 MB – hãy chọn ảnh khác");
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("Không đọc được ảnh này (định dạng chưa hỗ trợ). Hãy lưu lại dạng JPG rồi thử lại.");
  }
  try {
    let best: InlineImage | undefined;
    for (const [side, quality] of STEPS) {
      const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Trình duyệt không xử lý được ảnh");
      ctx.drawImage(bitmap, 0, 0, width, height);
      const src = canvas.toDataURL("image/webp", quality);
      // very old browsers fall back to PNG – too heavy as text, use JPEG instead
      const data = src.startsWith("data:image/webp") ? src : canvas.toDataURL("image/jpeg", quality);
      best = { src: data, width, height, chars: data.length };
      if (data.length <= target) return best;
    }
    if (best && best.chars <= target * 1.5) return best;
    throw new Error("Ảnh quá chi tiết để lưu trong nội dung. Hãy cắt bớt ảnh hoặc dùng link ảnh.");
  } finally {
    bitmap.close();
  }
}

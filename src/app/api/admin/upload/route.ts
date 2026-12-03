import { NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { requireAdmin } from "@/lib/auth/server";
import { ALLOWED_TYPES, MAX_UPLOAD_BYTES, UPLOAD_DIR } from "@/lib/uploads";
import { sniffImage } from "@/lib/image-sniff";

/**
 * `POST /api/admin/upload` – image upload for the admin editors (stored on this server's disk).
 * Input: multipart form with one `file` (JPEG, PNG, WebP, GIF, AVIF or SVG, max 5 000 000 bytes).
 * The format is detected from the file's bytes, not from its name or the browser's label.
 * Output: `200 { url: "/uploads/<name>" }`; `403` without an ADMIN session; `400` for a missing file,
 * content that is not a supported image, or an oversized file.
 * Flow: require ADMIN → check size → detect the real format → write under DATA_DIR/uploads with a random name
 * and the extension of the DETECTED format
 * (never the client's file name) → the file is then served by `app/uploads/[file]` with
 * `Content-Security-Policy: default-src 'none'`, so an SVG cannot run scripts.
 */
export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Thiếu file" }, { status: 400 });

  if (file.size > MAX_UPLOAD_BYTES) return NextResponse.json({ error: "Ảnh tối đa 5 MB – hãy giảm kích thước ảnh rồi tải lại" }, { status: 400 });

  // The browser's `file.type` comes from the file NAME (a WebP saved as "photo.jpg" is reported as
  // image/jpeg). Detect the real format from the bytes and store the file with the matching extension,
  // otherwise the backend later rejects it (422 IMAGE_INVALID: header ≠ declared type).
  const bytes = Buffer.from(await file.arrayBuffer());
  const format = sniffImage(bytes);
  if (!format || !ALLOWED_TYPES[format.mime]) {
    return NextResponse.json({ error: "File không phải ảnh JPG, PNG, WebP, GIF, AVIF hoặc SVG (ảnh HEIC của iPhone cần chuyển sang JPG trước)" }, { status: 400 });
  }

  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  const name = `${Date.now()}-${randomUUID().slice(0, 8)}${format.ext}`;
  await fs.writeFile(path.join(UPLOAD_DIR, name), bytes);
  return NextResponse.json({ url: `/uploads/${name}` });
}

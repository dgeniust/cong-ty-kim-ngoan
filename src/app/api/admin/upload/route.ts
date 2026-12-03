import { NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { requireAdmin } from "@/lib/auth/server";
import { ALLOWED_TYPES, MAX_UPLOAD_BYTES, UPLOAD_DIR } from "@/lib/uploads";

/**
 * `POST /api/admin/upload` – image upload for the admin editors (stored on this server's disk).
 * Input: multipart form with one `file` (JPEG, PNG, WebP, GIF or SVG, max 5 MB).
 * Output: `200 { url: "/uploads/<name>" }`; `403` without an ADMIN session; `400` for a missing file,
 * a type outside the allowlist or an oversized file.
 * Flow: require ADMIN → check MIME type and size → write under DATA_DIR/uploads with a random name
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

  const ext = ALLOWED_TYPES[file.type];
  if (!ext) return NextResponse.json({ error: "Chỉ hỗ trợ JPG, PNG, WEBP, GIF, SVG" }, { status: 400 });
  if (file.size > MAX_UPLOAD_BYTES) return NextResponse.json({ error: "File tối đa 5MB" }, { status: 400 });

  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  const name = `${Date.now()}-${randomUUID().slice(0, 8)}${ext}`;
  await fs.writeFile(path.join(UPLOAD_DIR, name), Buffer.from(await file.arrayBuffer()));
  return NextResponse.json({ url: `/uploads/${name}` });
}

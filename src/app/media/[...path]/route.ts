import { after } from "next/server";
import { logger } from "@/lib/logger";
import { signedUrlFor } from "@/lib/media/signed.server";
import { MEDIA_PREFIX, mediaKeyFromSegments } from "@/lib/media/url";
import { warmMedia } from "@/lib/media/warm.server";

/**
 * GET /media/<bucket path>   e.g. /media/products/1/0c975a7b….webp
 *
 * Permanent, same-origin link for a backend photo (see lib/media/url.ts for why).
 * Flow:
 *  1. validate the path (safe segments, raster extension only);
 *  2. find a still-valid presigned link for it (lib/media/signed.server.ts) – 404 if the public API does
 *     not know the file;
 *  3. download it from the bucket; if the bucket refuses the link (expired/clock skew) → sign again once;
 *  4. return the bytes with a one-year `immutable` cache: the browser, the CDN (Vercel/Cloudflare) and the
 *     Next.js image optimizer keep it, so this route runs about once per photo. A new photo always has a new
 *     file name, so nothing stale can be served.
 *  5. in the background: warm the optimizer's other widths of this photo (lib/media/warm.server.ts).
 */
const log = logger("Ảnh");
const YEAR = 31_536_000;
const IMMUTABLE = `public, max-age=${YEAR}, s-maxage=${YEAR}, immutable`;
const TIMEOUT_MS = 20_000;

export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const key = mediaKeyFromSegments((await params).path);
  if (!key) return notFound();

  let url = await signedUrlFor(key);
  if (!url) return notFound();
  let res = await download(url);
  if (res && (res.status === 400 || res.status === 403)) {
    url = await signedUrlFor(key, { force: true });
    res = url ? await download(url) : null;
  }
  if (!res) return unavailable();
  if (res.status === 404) return notFound();
  const type = res.headers.get("content-type") ?? "";
  if (!res.ok || !/^image\/(webp|png|jpeg|gif|avif)$/i.test(type.split(";")[0].trim())) {
    log.warn("Kho ảnh trả về phản hồi không hợp lệ", { key, status: res.status, type });
    await res.body?.cancel();
    return unavailable();
  }

  after(() => warmMedia([`${MEDIA_PREFIX}${key}`]));

  const headers = new Headers({
    "Content-Type": type,
    "Cache-Control": IMMUTABLE,
    "CDN-Cache-Control": `public, max-age=${YEAR}, immutable`,
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    "Cross-Origin-Resource-Policy": "cross-origin",
  });
  for (const h of ["content-length", "etag", "last-modified"]) {
    const v = res.headers.get(h);
    if (v) headers.set(h, v);
  }
  return new Response(res.body, { headers });
}

async function download(url: string): Promise<Response | null> {
  try {
    return await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (e) {
    log.warn("Không tải được ảnh từ kho ảnh", { error: e instanceof Error ? e.message : String(e) });
    return null;
  }
}

/** Short cache: a photo uploaded a moment ago may not be in the public lists yet. */
const notFound = () => new Response("Không tìm thấy ảnh", { status: 404, headers: { "Cache-Control": "public, max-age=60, s-maxage=60" } });
const unavailable = () => new Response("Tạm thời không tải được ảnh", { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "30" } });

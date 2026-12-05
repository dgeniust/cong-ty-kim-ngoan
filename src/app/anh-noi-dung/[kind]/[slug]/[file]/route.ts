import { isApiError } from "@/lib/api/errors";
import { serverApi } from "@/lib/api/server";
import { INLINE_IMAGE_KINDS, findInlineImage, type InlineImageKind } from "@/lib/rich-text/inline-images.server";

/**
 * GET /anh-noi-dung/{san-pham|tin-tuc}/{slug}/{hash}.{webp|jpg|png|gif}
 *
 * Serves an image that the admin stored AS TEXT inside a product's long description or a news body
 * (see lib/rich-text/inline-images.server.ts). Reads the same cached backend response as the page
 * (tags `products` / `news`), finds the image by its content hash and returns the bytes.
 * The URL changes whenever the image changes, so it is cached for a year (browser + CDN).
 * Only published news are served (drafts are previewed in the admin, never through this route).
 */
export async function GET(_req: Request, { params }: { params: Promise<{ kind: string; slug: string; file: string }> }) {
  const { kind, slug, file } = await params;
  if (!(INLINE_IMAGE_KINDS as readonly string[]).includes(kind) || !/^[a-z0-9-]{1,260}$/.test(slug)) return notFound();
  let stored: string;
  try {
    stored =
      (kind as InlineImageKind) === "san-pham"
        ? await serverApi.products.getBySlug(slug).then((p) => (p.is_published === false ? "" : (p.long_description ?? ""))) // drafts: nothing
        : ((await serverApi.news.getBySlug(slug)).content ?? "");
  } catch (error) {
    if (isApiError(error) && error.status === 404) return notFound();
    return new Response("Tạm thời không tải được ảnh", { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "30" } });
  }
  const image = findInlineImage(stored, file);
  if (!image) return notFound();
  return new Response(new Uint8Array(image.bytes), {
    headers: {
      "Content-Type": image.type,
      "Content-Length": String(image.bytes.length),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    },
  });
}

const notFound = () => new Response("Không tìm thấy ảnh", { status: 404, headers: { "Cache-Control": "public, max-age=60" } });

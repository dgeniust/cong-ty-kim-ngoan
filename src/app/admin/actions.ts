"use server";

/**
 * The ONLY Server Action left on the website: expire the cached public pages after the admin's browser
 * saved something in the backend (products, categories, news, or website content in `/api/v1/common`),
 * so visitors see the change instead of waiting for the cache lifetime (website content: served stale while it reloads).
 *
 * Everything else – reading and writing all content – is done by the browser directly against the
 * backend. The website stores nothing.
 *
 * Authentication: the website keeps no session. The browser passes its current ACCESS TOKEN and the
 * action asks the backend whether it is valid (lib/auth/verify-admin.server.ts) before doing anything.
 */
import { revalidateTag } from "next/cache";
import { after } from "next/server";
import { headers } from "next/headers";
import { warmPublicPages } from "@/lib/cache/warm-pages.server";
import { SITE_HOST, SITE_URL } from "@/lib/site";
import { INVALIDATION_PROFILE, TAGS_TO_INVALIDATE, type AdminResource } from "@/lib/api/cache";
import { isApiError } from "@/lib/api/errors";
import { verifyAdminToken } from "@/lib/auth/verify-admin.server";
import { logger } from "@/lib/logger";
import { allImageSources } from "@/lib/media/signed.server";
import { warmMedia } from "@/lib/media/warm.server";
import { isPublicBackendImage } from "@/lib/image-hosts";

const log = logger("Quản trị");

/** Form error map (field path → message), shared by the admin forms. */
export type FieldErrors = Record<string, string>;

/**
 * Expire the cached public pages of one resource after the browser saved it.
 * Input: access token + resource. Output: nothing (best effort, never blocks the admin).
 */
export async function refreshPublicCacheAction(token: string, resource: AdminResource): Promise<void> {
  if (!(resource in TAGS_TO_INVALIDATE)) return;
  try {
    await verifyAdminToken(token);
  } catch (e) {
    if (!(isApiError(e) && e.code === "SESSION_EXPIRED")) log.warn("Không kiểm tra được phiên đăng nhập – bỏ qua làm mới trang công khai", { code: isApiError(e) ? e.code : "UNKNOWN" });
    return;
  }
  // Tags only (no revalidatePath("/", "layout")): a path revalidation would also expire every other fetch of the
  // pages – website content included – and defeat the stale-while-revalidate "max" profile of `common`.
  for (const tag of TAGS_TO_INVALIDATE[resource]) revalidateTag(tag, INVALIDATION_PROFILE[resource]);
  // Rebuild the public pages now (in the background) so the first visitor already gets the new version
  // instead of the previous one (stale-while-revalidate) – lib/cache/warm-pages.server.ts.
  const origin = await publicOrigin();
  after(() => warmPublicPages(origin));
  // New/changed photos are resized in the background now, so the first visitor already gets them ready-made.
  if (resource === "products" || resource === "news") {
    after(async () => {
      const since = Date.now() - RECENT_MS;
      await warmMedia((await allImageSources()).filter((e) => e.updatedAt >= since).map((e) => e.src), { origin });
    });
  }
}

/** Website-content photos (Image Common keys) are drawn at both qualities – see warm.server.ts. */
const CONTENT_QUALITIES = [75, 82] as const;
const MAX_WARM_LINKS = 20;

/**
 * Resize photos the admin JUST uploaded (Thư viện ảnh: new key or "Thay ảnh") in the background, so the first
 * visitor of a page using the key gets a ready-made picture instead of waiting for the first resize.
 * Input: access token + the returned image links. Only public backend image links and same-origin paths are
 * accepted (they only go to this site's own optimizer, which checks its allowed hosts again). Never throws.
 */
export async function warmImagesAction(token: string, links: string[]): Promise<void> {
  const todo = [...new Set(links)].filter((l) => typeof l === "string" && (isPublicBackendImage(l) || (l.startsWith("/") && !l.startsWith("//")))).slice(0, MAX_WARM_LINKS);
  if (!todo.length) return;
  try {
    await verifyAdminToken(token);
  } catch {
    return;
  }
  const origin = await publicOrigin();
  after(() => warmMedia(todo, { origin, skipProbe: true, qualities: CONTENT_QUALITIES }));
}

/**
 * Origin of the public site served by THIS deployment: kimngoan.com in production (also when the admin works on
 * admin.kimngoan.com), the request's own origin elsewhere (localhost, *.vercel.app previews) – a preview or a dev
 * machine must never trigger rebuilds on production.
 */
async function publicOrigin() {
  const h = await headers();
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "").split(",")[0].trim().toLowerCase();
  const bare = host.split(":")[0];
  if (bare === SITE_HOST || bare.endsWith(`.${SITE_HOST}`)) return SITE_URL;
  const proto = h.get("x-forwarded-proto")?.split(",")[0].trim() || (bare === "localhost" || bare === "127.0.0.1" ? "http" : "https");
  return `${proto}://${host}`;
}

/** Photos of products/news changed within this window are warmed after an admin save. */
const RECENT_MS = 24 * 60 * 60 * 1000;

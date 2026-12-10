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
import { INVALIDATION_PROFILE, TAGS_TO_INVALIDATE, type AdminResource } from "@/lib/api/cache";
import { isApiError } from "@/lib/api/errors";
import { verifyAdminToken } from "@/lib/auth/verify-admin.server";
import { logger } from "@/lib/logger";
import { allImageSources } from "@/lib/media/signed.server";
import { warmMedia } from "@/lib/media/warm.server";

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
  // New/changed photos are resized in the background now, so the first visitor already gets them ready-made.
  if (resource === "products" || resource === "news") {
    after(async () => {
      const since = Date.now() - RECENT_MS;
      await warmMedia((await allImageSources()).filter((e) => e.updatedAt >= since).map((e) => e.src));
    });
  }
}

/** Photos of products/news changed within this window are warmed after an admin save. */
const RECENT_MS = 24 * 60 * 60 * 1000;

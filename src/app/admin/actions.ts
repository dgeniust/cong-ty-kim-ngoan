"use server";

/**
 * The ONLY Server Action left on the website: expire the cached public pages after the admin's browser
 * saved something in the backend (products, categories, news, or website content in `/api/v1/common`),
 * so visitors see the change at once instead of after the cache lifetime (60–600 s).
 *
 * Everything else – reading and writing all content – is done by the browser directly against the
 * backend. The website stores nothing.
 *
 * Authentication: the website keeps no session. The browser passes its current ACCESS TOKEN and the
 * action asks the backend whether it is valid (lib/auth/verify-admin.server.ts) before doing anything.
 */
import { revalidatePath, revalidateTag } from "next/cache";
import { TAGS_TO_INVALIDATE } from "@/lib/api/cache";
import { isApiError } from "@/lib/api/errors";
import { verifyAdminToken } from "@/lib/auth/verify-admin.server";
import { logger } from "@/lib/logger";

const log = logger("Quản trị");

/** Form error map (field path → message), shared by the admin forms. */
export type FieldErrors = Record<string, string>;

/**
 * Expire the cached public pages of one resource after the browser saved it.
 * Input: access token + resource. Output: nothing (best effort, never blocks the admin).
 */
export async function refreshPublicCacheAction(token: string, resource: "products" | "categories" | "news" | "common"): Promise<void> {
  if (!(resource in TAGS_TO_INVALIDATE)) return;
  try {
    await verifyAdminToken(token);
  } catch (e) {
    if (!(isApiError(e) && e.code === "SESSION_EXPIRED")) log.warn("Không kiểm tra được phiên đăng nhập – bỏ qua làm mới trang công khai", { code: isApiError(e) ? e.code : "UNKNOWN" });
    return;
  }
  for (const tag of TAGS_TO_INVALIDATE[resource]) revalidateTag(tag, { expire: 0 });
  revalidatePath("/", "layout");
}

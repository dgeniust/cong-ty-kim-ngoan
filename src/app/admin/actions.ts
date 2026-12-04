"use server";

/**
 * Server Actions that remain on the website — ONLY for content the backend has no resource for yet
 * (it is stored in DATA_DIR on the website server):
 *   - shared settings ("Thông tin chung"), fertilizer page content, tyre/steel page copy,
 *   - local articles ("Giới thiệu", "Dịch vụ") — news ("Tin tức") is written by the browser directly to the backend,
 *   - `refreshPublicCacheAction`: expire the cached public pages after the browser wrote to the backend.
 * TODO(BE): move these to `/api/v1/common` (key/value) so the website stores nothing (docs/AUTH-VA-BAO-MAT.md).
 *
 * Authentication: the website keeps no session. Every action receives the admin's current ACCESS TOKEN
 * from the browser and asks the backend whether it is valid (lib/auth/verify-admin.server.ts) before
 * doing anything. Products, categories, news, contact messages and the account are NOT here: the
 * browser calls the backend for those.
 */
import { revalidatePath, revalidateTag } from "next/cache";
import { isApiError } from "@/lib/api/errors";
import { TAGS_TO_INVALIDATE } from "@/lib/api/cache";
import { verifyAdminToken } from "@/lib/auth/verify-admin.server";
import { logger } from "@/lib/logger";
import { siteContentSchema, type SiteContent } from "@/lib/content/schema";
import { resetContent, saveContent } from "@/lib/content/store";
import { settingsSchema, type SiteSettings } from "@/lib/settings/schema";
import { defaultSettings, resetSettings, saveSettings } from "@/lib/settings/server";
import type { CatalogContent } from "@/types/catalog";
import { catalogContentSchema } from "@/lib/catalog-content/schema";
import { CATALOG_CONTENT_DEFAULTS, resetCatalogContent, saveCatalogContent } from "@/lib/catalog-content/server";
import { ARTICLE_SITES, articleSchema, readingMinutes, type ArticleSite, type StoredArticle } from "@/lib/articles/schema";
import { getLocalArticles, saveArticles } from "@/lib/articles/server";

const log = logger("Quản trị");

type ActionResult = { ok: true } | { ok: false; error: string; code?: "FORBIDDEN" };

const EXPIRED = "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
const UNREACHABLE = "Chưa kiểm tra được phiên đăng nhập do không kết nối được hệ thống. Vui lòng thử lại.";

/** Verify the token with the backend; returns an error result to send back, or `null` when allowed. */
async function denied(token: unknown): Promise<{ ok: false; error: string; code?: "FORBIDDEN" } | null> {
  try {
    await verifyAdminToken(token);
    return null;
  } catch (e) {
    if (isApiError(e) && e.code === "SESSION_EXPIRED") return { ok: false, error: EXPIRED, code: "FORBIDDEN" };
    log.error("Không kiểm tra được phiên đăng nhập với backend", { code: isApiError(e) ? e.code : "UNKNOWN", requestId: isApiError(e) ? e.requestId : null });
    return { ok: false, error: UNREACHABLE };
  }
}

/** Write to a DATA_DIR file; a read-only disk (e.g. Vercel) becomes a clear message instead of a crash. */
async function persist(label: string, write: () => Promise<void>): Promise<{ ok: false; error: string } | null> {
  try {
    await write();
    return null;
  } catch (e) {
    log.error(`Không lưu được ${label} vào ổ đĩa của website`, { error: e instanceof Error ? e.message : String(e) });
    return { ok: false, error: `Chưa lưu được ${label}: máy chủ website không cho ghi dữ liệu. Vui lòng báo bộ phận kỹ thuật.` };
  }
}

/**
 * Expire the cached public pages of one backend resource after the browser saved it.
 * Input: access token + resource. Output: nothing (best effort, never blocks the admin).
 */
export async function refreshPublicCacheAction(token: string, resource: "products" | "categories" | "news"): Promise<void> {
  if (!(resource in TAGS_TO_INVALIDATE)) return;
  if (await denied(token)) return;
  for (const tag of TAGS_TO_INVALIDATE[resource]) revalidateTag(tag, { expire: 0 });
  revalidatePath("/", "layout");
}

/**
 * Save the fertilizer-site content blocks (logo, menu, page sections) edited in /admin.
 * Input: the full `SiteContent` object from the editor. Output: `{ ok: true }`, or `{ ok: false, error }`
 * (FORBIDDEN when the admin session is missing/expired, or the first validation message).
 * Flow: require ADMIN → Zod-validate → write `data/content.json` → revalidate every page (layout scope).
 */
export async function saveContentAction(token: string, content: SiteContent): Promise<ActionResult> {
  const no = await denied(token);
  if (no) return no;
  const parsed = siteContentSchema.safeParse(content);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: `Dữ liệu không hợp lệ: ${issue.path.join(".")} – ${issue.message}` };
  }
  const failed = await persist("nội dung trang phân bón", () => saveContent(parsed.data));
  if (failed) return failed;
  revalidatePath("/", "layout");
  return { ok: true };
}

/**
 * Restore the fertilizer-site content to the built-in defaults.
 * Output: `{ ok: true }` or FORBIDDEN. Flow: require ADMIN → delete `data/content.json` → revalidate all pages.
 */
export async function resetContentAction(token: string): Promise<ActionResult> {
  const no = await denied(token);
  if (no) return no;
  const failed = await persist("nội dung trang phân bón", () => resetContent());
  if (failed) return failed;
  revalidatePath("/", "layout");
  return { ok: true };
}

/* =====================================================================
 * Shared settings (company + three sector sites)
 * ===================================================================== */

export type FieldErrors = Record<string, string>;
type FormResult = { ok: true } | { ok: false; error: string; code?: "FORBIDDEN"; fieldErrors?: FieldErrors };

const firstErrors = (issues: { path: PropertyKey[]; message: string }[]): FieldErrors => {
  const out: FieldErrors = {};
  for (const i of issues) {
    const k = i.path.map(String).join(".");
    out[k] ??= i.message;
  }
  return out;
};

const guard = (token: string): Promise<FormResult | null> => denied(token);

/**
 * Save the shared company settings (name, phones, addresses, SEO…) used by all three sites.
 * Input: `SiteSettings` from the settings form. Output: `{ ok: true }`, or `{ ok: false, error, fieldErrors }`
 * with one message per invalid field. Flow: require ADMIN → Zod-validate → write → revalidate all pages.
 */
export async function saveSettingsAction(token: string, input: SiteSettings): Promise<FormResult> {
  const no = await guard(token);
  if (no) return no;
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Vui lòng kiểm tra các ô được đánh dấu", fieldErrors: firstErrors(parsed.error.issues) };
  const failed = await persist("thông tin chung", () => saveSettings(parsed.data));
  if (failed) return failed;
  revalidatePath("/", "layout");
  return { ok: true };
}

/**
 * Restore the company settings to the defaults.
 * Output: `{ ok: true, settings }` with the defaults so the form can refresh without a reload.
 */
export async function resetSettingsAction(token: string): Promise<FormResult & { settings?: SiteSettings }> {
  const no = await guard(token);
  if (no) return no;
  const failed = await persist("thông tin chung", () => resetSettings());
  if (failed) return failed;
  revalidatePath("/", "layout");
  return { ok: true, settings: defaultSettings };
}

/* =====================================================================
 * Home-page content of the tyre / steel sites
 * ===================================================================== */

const CONTENT_SITES = ["lopxe", "satthep"] as const;
type ContentSite = (typeof CONTENT_SITES)[number];

/**
 * Save the page copy of a catalog site (/lopxe or /satthep).
 * Input: the site and its `CatalogContent`. Output: `{ ok: true }` or an error with `fieldErrors`.
 * Flow: require ADMIN → check the site is a catalog site → Zod-validate → write → revalidate all pages.
 */
export async function saveCatalogContentAction(token: string, site: ContentSite, input: CatalogContent): Promise<FormResult> {
  const no = await guard(token);
  if (no) return no;
  if (!CONTENT_SITES.includes(site)) return { ok: false, error: "Chuyên trang không hợp lệ" };
  const parsed = catalogContentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Vui lòng kiểm tra các ô được đánh dấu", fieldErrors: firstErrors(parsed.error.issues) };
  const failed = await persist("nội dung chuyên trang", () => saveCatalogContent(site, parsed.data as CatalogContent));
  if (failed) return failed;
  revalidatePath("/", "layout");
  return { ok: true };
}

/**
 * Restore a catalog site's page copy to the defaults.
 * Output: `{ ok: true, content }` with the defaults so the editor can refresh in place.
 */
export async function resetCatalogContentAction(token: string, site: ContentSite): Promise<FormResult & { content?: CatalogContent }> {
  const no = await guard(token);
  if (no) return no;
  if (!CONTENT_SITES.includes(site)) return { ok: false, error: "Chuyên trang không hợp lệ" };
  const failed = await persist("nội dung chuyên trang", () => resetCatalogContent(site));
  if (failed) return failed;
  revalidatePath("/", "layout");
  return { ok: true, content: CATALOG_CONTENT_DEFAULTS[site] };
}

/* =====================================================================
 * Local articles ("Giới thiệu", "Dịch vụ") – stored by the website.
 * News ("Tin tức") is created/updated/deleted by the browser directly in the backend.
 * ===================================================================== */

/** Local articles of a site incl. drafts (admin editor). Drafts are not public, so a valid token is required. */
export async function loadLocalArticlesAction(token: string, site: ArticleSite): Promise<FormResult & { articles?: StoredArticle[] }> {
  const no = await guard(token);
  if (no) return no;
  if (!ARTICLE_SITES.includes(site)) return { ok: false, error: "Chuyên trang không hợp lệ" };
  return { ok: true, articles: await getLocalArticles(site) };
}

/**
 * Create / update a local article. `original` = section + slug before editing (null for a new one);
 * `insertAt` restores the position after "Hoàn tác". Slugs are unique per section.
 */
export async function upsertArticleAction(token: string, site: ArticleSite, input: unknown, original: { section: string; slug: string } | null, insertAt?: number): Promise<FormResult & { slug?: string }> {
  const no = await guard(token);
  if (no) return no;
  if (!ARTICLE_SITES.includes(site)) return { ok: false, error: "Chuyên trang không hợp lệ" };

  const parsed = articleSchema.safeParse({ ...(input as object), site });
  if (!parsed.success) return { ok: false, error: "Vui lòng kiểm tra các ô được đánh dấu", fieldErrors: firstErrors(parsed.error.issues) };
  const next = { ...parsed.data, readingMinutes: readingMinutes(parsed.data.content) };
  if (next.section === "tin-tuc" || original?.section === "tin-tuc") return { ok: false, error: "Tin tức được lưu trực tiếp trên hệ thống – vui lòng tải lại trang rồi thử lại." };

  const list = [...(await getLocalArticles(site))];
  const idx = original ? list.findIndex((a) => a.section === original.section && a.slug === original.slug) : -1;
  const clash = list.findIndex((a) => a.section === next.section && a.slug === next.slug);
  if (clash !== -1 && clash !== idx) return { ok: false, error: "Đường dẫn (slug) đã tồn tại", fieldErrors: { slug: "Đã có bài viết dùng đường dẫn này trong chuyên mục" } };
  if (idx >= 0) list[idx] = next;
  else if (clash >= 0) list[clash] = next;
  else if (typeof insertAt === "number" && insertAt >= 0) list.splice(Math.min(insertAt, list.length), 0, next);
  else list.unshift(next);

  const failed = await persist("bài viết", () => saveArticles(site, list));
  if (failed) return failed;
  revalidatePath("/", "layout");
  return { ok: true, slug: next.slug };
}

/** Delete one local article (news is deleted by the browser in the backend). */
export async function deleteArticleAction(token: string, site: ArticleSite, section: string, slug: string): Promise<FormResult> {
  const no = await guard(token);
  if (no) return no;
  if (!ARTICLE_SITES.includes(site)) return { ok: false, error: "Chuyên trang không hợp lệ" };
  if (section === "tin-tuc") return { ok: false, error: "Tin tức được xoá trực tiếp trên hệ thống – vui lòng tải lại trang rồi thử lại." };
  const list = await getLocalArticles(site);
  const failed = await persist("bài viết", () => saveArticles(site, list.filter((a) => !(a.section === section && a.slug === slug))));
  if (failed) return failed;
  revalidatePath("/", "layout");
  return { ok: true };
}

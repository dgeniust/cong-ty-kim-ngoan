"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { isBackendEnabled } from "@/lib/env";
import { getErrorMessage, isApiError } from "@/lib/api/errors";
import { serverApi } from "@/lib/api/server";
import { clearSession, persistSession, requireAdmin } from "@/lib/auth/server";
import { clearLoginFailures, clientKey, loginRetryAfter, recordLoginFailure } from "@/lib/auth/login-throttle";
import { createSession } from "@/lib/auth/session";
import { loginSchema, safeAdminRedirect } from "@/validations/auth.schema";
import { siteContentSchema, type SiteContent } from "@/lib/content/schema";
import { resetContent, saveContent } from "@/lib/content/store";
import { settingsSchema, type SiteSettings } from "@/lib/settings/schema";
import { defaultSettings, resetSettings, saveSettings } from "@/lib/settings/server";
import { catalogProductSchema, fertilizerProductSchema } from "@/lib/products/schema";
import type { ProductSite } from "@/lib/products/server";
import { deleteNewsFromBackend, deleteProductFromBackend, fieldOf, loadProductForEdit, syncNewsToBackend, syncProductToBackend } from "@/lib/backend/admin-sync.server";
import type { CatalogContent, CatalogProduct } from "@/types/catalog";
import { catalogContentSchema } from "@/lib/catalog-content/schema";
import { CATALOG_CONTENT_DEFAULTS, resetCatalogContent, saveCatalogContent } from "@/lib/catalog-content/server";
import type { Product } from "@/types/phanbon";
import { ARTICLE_SITES, articleSchema, readingMinutes, type ArticleSite } from "@/lib/articles/schema";
import { getLocalArticles, saveArticles } from "@/lib/articles/server";

type ActionResult = { ok: true } | { ok: false; error: string; code?: "FORBIDDEN" };

/**
 * Admin login against the backend (BFF pattern).
 *
 * Endpoint: `POST /api/v1/admin/auth/login` (FRONTEND_API_INTEGRATION.md §4).
 * Flow: Zod-validate `{ username, password }` → call the backend server-side (relaying the browser's
 * real User-Agent for login-history) → seal both JWTs into the encrypted HttpOnly / Secure /
 * SameSite=Strict cookie → redirect to a sanitized `/admin…` path.
 * 401 `INVALID_CREDENTIALS` → generic message; 429 → wait message; never refreshes on a failed login,
 * never logs secrets.
 * Failed attempts are throttled per client first (lib/auth/login-throttle.ts), because the backend sees
 * only this server's IP and its own login limit is therefore shared by every visitor.
 */
export async function loginAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = loginSchema.safeParse({ username: formData.get("username"), password: formData.get("password") });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Vui lòng nhập tên đăng nhập và mật khẩu" };
  if (!isBackendEnabled()) return { ok: false, error: "Kết nối backend đang tắt (API_ORIGIN=off). Đặt API_ORIGIN về địa chỉ backend rồi khởi động lại máy chủ." };

  const requestHeaders = await headers();
  const client = clientKey(requestHeaders);
  const wait = loginRetryAfter(client);
  if (wait > 0) return { ok: false, error: `Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau ${Math.ceil(wait / 60)} phút` };

  let tokens;
  try {
    tokens = await serverApi.auth.login(parsed.data, { userAgent: requestHeaders.get("user-agent") ?? undefined });
  } catch (e) {
    if (isApiError(e) && e.code === "INVALID_CREDENTIALS") {
      recordLoginFailure(client);
      return { ok: false, error: "Tên đăng nhập hoặc mật khẩu không đúng, hoặc tài khoản đã bị khoá" };
    }
    if (isApiError(e) && e.status === 429) return { ok: false, error: "Bạn đã thử đăng nhập quá nhiều lần. Vui lòng chờ 1 phút rồi thử lại" };
    return { ok: false, error: getErrorMessage(e) };
  }
  clearLoginFailures(client);
  try {
    if (!(await persistSession(createSession(parsed.data.username, tokens.access_token, tokens.refresh_token)))) {
      return { ok: false, error: "Không lưu được phiên đăng nhập. Vui lòng thử lại." };
    }
  } catch (e) {
    // Only the configuration problem is logged – never the tokens or the password.
    console.error("[auth] Could not encrypt the admin session:", e instanceof Error ? e.message : e);
    return { ok: false, error: "Máy chủ chưa cấu hình AUTH_SECRET. Liên hệ bộ phận kỹ thuật." };
  }
  redirect(safeAdminRedirect(formData.get("next")));
}

/** Logout = drop the session cookie (the backend has no logout/revoke endpoint, §1.4). */
export async function logoutAction() {
  await clearSession();
  redirect("/admin/login");
}

/**
 * Save the fertilizer-site content blocks (logo, menu, page sections) edited in /admin.
 * Input: the full `SiteContent` object from the editor. Output: `{ ok: true }`, or `{ ok: false, error }`
 * (FORBIDDEN when the admin session is missing/expired, or the first validation message).
 * Flow: require ADMIN → Zod-validate → write `data/content.json` → revalidate every page (layout scope).
 */
export async function saveContentAction(content: SiteContent): Promise<ActionResult> {
  try {
    await requireAdmin();
  } catch {
    return { ok: false, error: "Phiên đăng nhập đã hết hạn hoặc bạn không có quyền ADMIN", code: "FORBIDDEN" };
  }
  const parsed = siteContentSchema.safeParse(content);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: `Dữ liệu không hợp lệ: ${issue.path.join(".")} – ${issue.message}` };
  }
  await saveContent(parsed.data);
  revalidatePath("/", "layout");
  return { ok: true };
}

/**
 * Restore the fertilizer-site content to the built-in defaults.
 * Output: `{ ok: true }` or FORBIDDEN. Flow: require ADMIN → delete `data/content.json` → revalidate all pages.
 */
export async function resetContentAction(): Promise<ActionResult> {
  try {
    await requireAdmin();
  } catch {
    return { ok: false, error: "Phiên đăng nhập đã hết hạn hoặc bạn không có quyền ADMIN", code: "FORBIDDEN" };
  }
  await resetContent();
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

async function guard(): Promise<FormResult | null> {
  try {
    await requireAdmin();
    return null;
  } catch {
    return { ok: false, error: "Phiên đăng nhập đã hết hạn hoặc bạn không có quyền ADMIN", code: "FORBIDDEN" };
  }
}

/**
 * Save the shared company settings (name, phones, addresses, SEO…) used by all three sites.
 * Input: `SiteSettings` from the settings form. Output: `{ ok: true }`, or `{ ok: false, error, fieldErrors }`
 * with one message per invalid field. Flow: require ADMIN → Zod-validate → write → revalidate all pages.
 */
export async function saveSettingsAction(input: SiteSettings): Promise<FormResult> {
  const denied = await guard();
  if (denied) return denied;
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Vui lòng kiểm tra các ô được đánh dấu", fieldErrors: firstErrors(parsed.error.issues) };
  await saveSettings(parsed.data);
  revalidatePath("/", "layout");
  return { ok: true };
}

/**
 * Restore the company settings to the defaults.
 * Output: `{ ok: true, settings }` with the defaults so the form can refresh without a reload.
 */
export async function resetSettingsAction(): Promise<FormResult & { settings?: SiteSettings }> {
  const denied = await guard();
  if (denied) return denied;
  await resetSettings();
  revalidatePath("/", "layout");
  return { ok: true, settings: defaultSettings };
}

/* =====================================================================
 * Products – CRUD per sector site
 * ===================================================================== */
/**
 * Create / update a product – backend only (lib/backend/admin-sync.server.ts): name, slug, category,
 * descriptions and images. Fields the backend does not model yet are no longer stored anywhere
 * (their form inputs are commented out – TODO(BE)).
 * `insertAt` is kept for the existing UI ("Undo" after a delete) and is ignored by the backend.
 */
export async function upsertProductAction(site: ProductSite, input: unknown, originalSlug: string | null, _insertAt?: number): Promise<FormResult & { slug?: string }> {
  const denied = await guard();
  if (denied) return denied;

  const parsed = site === "phanbon" ? fertilizerProductSchema.safeParse(input) : catalogProductSchema.safeParse({ ...(input as object), site });
  if (!parsed.success) return { ok: false, error: "Vui lòng kiểm tra các ô được đánh dấu", fieldErrors: firstErrors(parsed.error.issues) };
  const next = parsed.data as Product | CatalogProduct;

  try {
    await syncProductToBackend(site, next, originalSlug);
  } catch (e) {
    const { field, message } = fieldOf(e);
    if (isApiError(e) && e.code === "SESSION_EXPIRED") return { ok: false, error: message, code: "FORBIDDEN" };
    return { ok: false, error: field ? "Vui lòng kiểm tra các ô được đánh dấu" : message, fieldErrors: field ? { [field]: message } : undefined };
  }
  revalidatePath("/", "layout");
  return { ok: true, slug: next.slug };
}

/**
 * Load the full product for the edit form: the list API has no `long_description` (see loadProductForEdit),
 * so the form is only opened after this succeeds – never with an empty, unsaved-looking long description.
 */
export async function loadProductForEditAction(site: ProductSite, slug: string): Promise<FormResult & { product?: { shortDescription: string; description: string[]; images: string[] } }> {
  const denied = await guard();
  if (denied) return denied;
  try {
    return { ok: true, product: await loadProductForEdit(site, slug) };
  } catch (e) {
    if (isApiError(e) && e.code === "SESSION_EXPIRED") return { ok: false, error: fieldOf(e).message, code: "FORBIDDEN" };
    return { ok: false, error: isApiError(e) && e.status === 404 ? "Sản phẩm không còn trên backend – tải lại trang." : fieldOf(e).message };
  }
}

/** Delete a product and its images in the backend (`DELETE /api/v1/admin/products/{id}`). */
export async function deleteProductAction(site: ProductSite, slug: string): Promise<FormResult> {
  const denied = await guard();
  if (denied) return denied;
  try {
    await deleteProductFromBackend(site, slug);
  } catch (e) {
    return { ok: false, error: fieldOf(e).message };
  }
  revalidatePath("/", "layout");
  return { ok: true };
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
export async function saveCatalogContentAction(site: ContentSite, input: CatalogContent): Promise<FormResult> {
  const denied = await guard();
  if (denied) return denied;
  if (!CONTENT_SITES.includes(site)) return { ok: false, error: "Chuyên trang không hợp lệ" };
  const parsed = catalogContentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Vui lòng kiểm tra các ô được đánh dấu", fieldErrors: firstErrors(parsed.error.issues) };
  await saveCatalogContent(site, parsed.data as CatalogContent);
  revalidatePath("/", "layout");
  return { ok: true };
}

/**
 * Restore a catalog site's page copy to the defaults.
 * Output: `{ ok: true, content }` with the defaults so the editor can refresh in place.
 */
export async function resetCatalogContentAction(site: ContentSite): Promise<FormResult & { content?: CatalogContent }> {
  const denied = await guard();
  if (denied) return denied;
  if (!CONTENT_SITES.includes(site)) return { ok: false, error: "Chuyên trang không hợp lệ" };
  await resetCatalogContent(site);
  revalidatePath("/", "layout");
  return { ok: true, content: CATALOG_CONTENT_DEFAULTS[site] };
}

/* =====================================================================
 * Articles – CRUD per sector site (same flow as products)
 * ===================================================================== */
/**
 * `originalSlug` = slug before editing (null for a new article). `insertAt` restores the position on "Undo".
 * Slugs are unique per section, so /phanbon/tin-tuc/x and /phanbon/dich-vu/x can coexist.
 * News ("tin-tuc") goes to the backend first (title, slug, content blocks, cover, published state);
 * excerpt/author/tags/date/illustration stay in the local store. "dich-vu" / "gioi-thieu" are local only.
 */
export async function upsertArticleAction(site: ArticleSite, input: unknown, original: { section: string; slug: string } | null, insertAt?: number): Promise<FormResult & { slug?: string }> {
  const denied = await guard();
  if (denied) return denied;
  if (!ARTICLE_SITES.includes(site)) return { ok: false, error: "Chuyên trang không hợp lệ" };

  const parsed = articleSchema.safeParse({ ...(input as object), site });
  if (!parsed.success) return { ok: false, error: "Vui lòng kiểm tra các ô được đánh dấu", fieldErrors: firstErrors(parsed.error.issues) };
  const next = { ...parsed.data, readingMinutes: readingMinutes(parsed.data.content) };
  // News lives ONLY in the backend; Giới thiệu / Dịch vụ only in the local store (no backend resource).
  if (next.section === "tin-tuc") {
    if (original && original.section !== "tin-tuc") return { ok: false, error: "Không thể chuyển bài từ chuyên mục cục bộ sang Tin tức – hãy tạo bài mới" };
    try {
      await syncNewsToBackend(site, next, original?.slug ?? null);
    } catch (e) {
      const { field, message } = fieldOf(e);
      if (isApiError(e) && e.code === "SESSION_EXPIRED") return { ok: false, error: message, code: "FORBIDDEN" };
      return { ok: false, error: field ? "Vui lòng kiểm tra các ô được đánh dấu" : message, fieldErrors: field ? { [field]: message } : undefined };
    }
    revalidatePath("/", "layout");
    return { ok: true, slug: next.slug };
  }
  if (original?.section === "tin-tuc") return { ok: false, error: "Tin tức đang lưu trên backend – không thể chuyển sang chuyên mục cục bộ" };

  const list = [...(await getLocalArticles(site))];
  const idx = original ? list.findIndex((a) => a.section === original.section && a.slug === original.slug) : -1;
  const clash = list.findIndex((a) => a.section === next.section && a.slug === next.slug);
  if (clash !== -1 && clash !== idx) return { ok: false, error: "Đường dẫn (slug) đã tồn tại", fieldErrors: { slug: "Đã có bài viết dùng đường dẫn này trong chuyên mục" } };
  if (idx >= 0) list[idx] = next;
  else if (clash >= 0) list[clash] = next;
  else if (typeof insertAt === "number" && insertAt >= 0) list.splice(Math.min(insertAt, list.length), 0, next);
  else list.unshift(next);

  await saveArticles(site, list);
  revalidatePath("/", "layout");
  return { ok: true, slug: next.slug };
}

/**
 * Delete one article.
 * Input: site, section and slug. Output: `{ ok: true }` or `{ ok: false, error }`.
 * Flow: require ADMIN → validate the site → news (`tin-tuc`) is deleted in the backend
 * (`DELETE /api/v1/admin/news/{id}`, looked up by slug); the other sections are removed from the local
 * store → revalidate all pages.
 */
export async function deleteArticleAction(site: ArticleSite, section: string, slug: string): Promise<FormResult> {
  const denied = await guard();
  if (denied) return denied;
  if (!ARTICLE_SITES.includes(site)) return { ok: false, error: "Chuyên trang không hợp lệ" };
  if (section === "tin-tuc") {
    try {
      await deleteNewsFromBackend(site, slug);
      revalidatePath("/", "layout");
      return { ok: true };
    } catch (e) {
      return { ok: false, error: fieldOf(e).message };
    }
  }
  const list = await getLocalArticles(site);
  await saveArticles(site, list.filter((a) => !(a.section === section && a.slug === slug)));
  revalidatePath("/", "layout");
  return { ok: true };
}

"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { isBackendEnabled } from "@/lib/env";
import { getErrorMessage, isApiError } from "@/lib/api/errors";
import { serverApi } from "@/lib/api/server";
import { clearSession, persistSession, requireAdmin } from "@/lib/auth/server";
import { createSession } from "@/lib/auth/session";
import { loginSchema, safeAdminRedirect } from "@/validations/auth.schema";
import { siteContentSchema, type SiteContent } from "@/lib/content/schema";
import { resetContent, saveContent } from "@/lib/content/store";
import { settingsSchema, type SiteSettings } from "@/lib/settings/schema";
import { defaultSettings, resetSettings, saveSettings } from "@/lib/settings/server";
import { catalogProductSchema, fertilizerProductSchema } from "@/lib/products/schema";
import { getLocalCatalogProducts, getLocalFertilizerProducts, saveCatalogProducts, saveFertilizerProducts, type ProductSite } from "@/lib/products/server";
import { deleteNewsFromBackend, deleteProductFromBackend, fieldOf, syncNewsToBackend, syncProductToBackend } from "@/lib/backend/admin-sync.server";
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
 */
export async function loginAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = loginSchema.safeParse({ username: formData.get("username"), password: formData.get("password") });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Vui lòng nhập tên đăng nhập và mật khẩu" };
  if (!isBackendEnabled()) return { ok: false, error: "Kết nối backend đang tắt (API_ORIGIN=off). Đặt API_ORIGIN về địa chỉ backend rồi khởi động lại máy chủ." };

  let tokens;
  try {
    const userAgent = (await headers()).get("user-agent") ?? undefined;
    tokens = await serverApi.auth.login(parsed.data, { userAgent });
  } catch (e) {
    if (isApiError(e) && e.code === "INVALID_CREDENTIALS") return { ok: false, error: "Tên đăng nhập hoặc mật khẩu không đúng, hoặc tài khoản đã bị khoá" };
    if (isApiError(e) && e.status === 429) return { ok: false, error: "Bạn đã thử đăng nhập quá nhiều lần. Vui lòng chờ 1 phút rồi thử lại" };
    return { ok: false, error: getErrorMessage(e) };
  }
  try {
    await persistSession(createSession(parsed.data.username, tokens.access_token, tokens.refresh_token));
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Máy chủ chưa cấu hình AUTH_SECRET. Liên hệ bộ phận kỹ thuật." };
  }
  redirect(safeAdminRedirect(formData.get("next")));
}

/** Logout = drop the session cookie (the backend has no logout/revoke endpoint, §1.4). */
export async function logoutAction() {
  await clearSession();
  redirect("/admin/login");
}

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

export async function saveSettingsAction(input: SiteSettings): Promise<FormResult> {
  const denied = await guard();
  if (denied) return denied;
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Vui lòng kiểm tra các ô được đánh dấu", fieldErrors: firstErrors(parsed.error.issues) };
  await saveSettings(parsed.data);
  revalidatePath("/", "layout");
  return { ok: true };
}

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
 * Create / update a product.
 * Backend first (when API_ORIGIN is set): name, slug, category, descriptions and images go to the API
 * (lib/backend/admin-sync.server.ts). The fields the backend does not have yet (SKU, packing, specs…)
 * are still saved to the local store, so the form keeps working exactly as before.
 * `insertAt`: insertion index for new items (used by "Undo" after a delete to restore the original position).
 */
export async function upsertProductAction(site: ProductSite, input: unknown, originalSlug: string | null, insertAt?: number): Promise<FormResult & { slug?: string }> {
  const denied = await guard();
  if (denied) return denied;

  const parsed = site === "phanbon" ? fertilizerProductSchema.safeParse(input) : catalogProductSchema.safeParse({ ...(input as object), site });
  if (!parsed.success) return { ok: false, error: "Vui lòng kiểm tra các ô được đánh dấu", fieldErrors: firstErrors(parsed.error.issues) };
  const next = parsed.data as Product | CatalogProduct;

  // 1. backend (source of truth for the fields it models)
  if (isBackendEnabled()) {
    try {
      await syncProductToBackend(site, next, originalSlug);
    } catch (e) {
      const { field, message } = fieldOf(e);
      if (isApiError(e) && e.code === "SESSION_EXPIRED") return { ok: false, error: message, code: "FORBIDDEN" };
      return { ok: false, error: field ? "Vui lòng kiểm tra các ô được đánh dấu" : message, fieldErrors: field ? { [field]: message } : undefined };
    }
  }

  // 2. local store (non-backend fields; the whole record when the backend is off)
  const list: (Product | CatalogProduct)[] = [...(site === "phanbon" ? await getLocalFertilizerProducts() : await getLocalCatalogProducts(site))];
  const clash = list.findIndex((p) => p.slug === next.slug);
  const idx = originalSlug ? list.findIndex((p) => p.slug === originalSlug) : -1;
  if (!isBackendEnabled() && clash !== -1 && clash !== idx) return { ok: false, error: "Đường dẫn (slug) đã tồn tại", fieldErrors: { slug: "Đã có sản phẩm dùng đường dẫn này" } };
  if (idx >= 0) list[idx] = next;
  else if (clash >= 0) list[clash] = next;
  else if (typeof insertAt === "number" && insertAt >= 0) list.splice(Math.min(insertAt, list.length), 0, next);
  else list.unshift(next);
  if (site === "phanbon") await saveFertilizerProducts(list as Product[]);
  else await saveCatalogProducts(site, list as CatalogProduct[]);

  revalidatePath("/", "layout");
  return { ok: true, slug: next.slug };
}

export async function deleteProductAction(site: ProductSite, slug: string): Promise<FormResult> {
  const denied = await guard();
  if (denied) return denied;
  if (isBackendEnabled()) {
    try {
      await deleteProductFromBackend(site, slug);
    } catch (e) {
      return { ok: false, error: fieldOf(e).message };
    }
  }
  if (site === "phanbon") {
    const list = await getLocalFertilizerProducts();
    if (!isBackendEnabled() && list.length <= 1) return { ok: false, error: "Cần giữ lại ít nhất 1 sản phẩm" };
    await saveFertilizerProducts(list.filter((p) => p.slug !== slug));
  } else {
    const list = await getLocalCatalogProducts(site);
    if (!isBackendEnabled() && list.length <= 1) return { ok: false, error: "Cần giữ lại ít nhất 1 sản phẩm" };
    await saveCatalogProducts(site, list.filter((p) => p.slug !== slug));
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/* =====================================================================
 * Home-page content of the tyre / steel sites
 * ===================================================================== */

const CONTENT_SITES = ["lopxe", "satthep"] as const;
type ContentSite = (typeof CONTENT_SITES)[number];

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
  const toBackend = isBackendEnabled() && next.section === "tin-tuc";

  if (toBackend) {
    if (original && original.section !== "tin-tuc") return { ok: false, error: "Không thể chuyển bài từ chuyên mục cục bộ sang Tin tức – hãy tạo bài mới" };
    try {
      await syncNewsToBackend(site, next, original?.slug ?? null);
    } catch (e) {
      const { field, message } = fieldOf(e);
      if (isApiError(e) && e.code === "SESSION_EXPIRED") return { ok: false, error: message, code: "FORBIDDEN" };
      return { ok: false, error: field ? "Vui lòng kiểm tra các ô được đánh dấu" : message, fieldErrors: field ? { [field]: message } : undefined };
    }
  } else if (isBackendEnabled() && original?.section === "tin-tuc") {
    return { ok: false, error: "Tin tức đang lưu trên backend – không thể chuyển sang chuyên mục cục bộ" };
  }

  const list = [...(await getLocalArticles(site))];
  const idx = original ? list.findIndex((a) => a.section === original.section && a.slug === original.slug) : -1;
  const clash = list.findIndex((a) => a.section === next.section && a.slug === next.slug);
  if (!toBackend && clash !== -1 && clash !== idx) return { ok: false, error: "Đường dẫn (slug) đã tồn tại", fieldErrors: { slug: "Đã có bài viết dùng đường dẫn này trong chuyên mục" } };
  if (idx >= 0) list[idx] = next;
  else if (clash >= 0) list[clash] = next;
  else if (typeof insertAt === "number" && insertAt >= 0) list.splice(Math.min(insertAt, list.length), 0, next);
  else list.unshift(next);

  await saveArticles(site, list);
  revalidatePath("/", "layout");
  return { ok: true, slug: next.slug };
}

export async function deleteArticleAction(site: ArticleSite, section: string, slug: string): Promise<FormResult> {
  const denied = await guard();
  if (denied) return denied;
  if (!ARTICLE_SITES.includes(site)) return { ok: false, error: "Chuyên trang không hợp lệ" };
  if (isBackendEnabled() && section === "tin-tuc") {
    try {
      await deleteNewsFromBackend(site, slug);
    } catch (e) {
      return { ok: false, error: fieldOf(e).message };
    }
  }
  const list = await getLocalArticles(site);
  await saveArticles(site, list.filter((a) => !(a.section === section && a.slug === slug)));
  revalidatePath("/", "layout");
  return { ok: true };
}

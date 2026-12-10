/**
 * "Giới thiệu" / "Dịch vụ" articles (sections the backend news API does not cover), stored as ONE list per
 * site in the backend key/value store: "web.phanbon.articles", "web.lopxe.articles", "web.satthep.articles".
 *
 * Each write reads the CURRENT list from the backend first (never a stale copy from the page), applies the
 * change, validates the whole list and saves it (lib/common/client.ts). Runs in the admin's browser.
 * Note: common values are public – drafts here can be read through the API (they are not listed on the site).
 */
import { articleSchema, readingMinutes, type ArticleSite, type StoredArticle } from "@/lib/articles/schema";
import { loadSavedValue, saveWebContent } from "@/lib/common/client";
import { getErrorMessage } from "@/lib/api/errors";
import { fallbackOf, schemaOf } from "@/lib/common/registry";
import type { WriteResult } from "./backend-writes";

const keyOf = (site: ArticleSite) => `web.${site}.articles` as const;

const issuesToFields = (issues: { path: PropertyKey[]; message: string }[]) => {
  const out: Record<string, string> = {};
  for (const i of issues) out[i.path.map(String).join(".")] ??= i.message;
  return out;
};

/**
 * Current local articles of a site, read fresh from the backend.
 * - not stored → the fallback list (empty while sample content is off) · stored JSON null → []
 * - stored but invalid → throws: every write rewrites the WHOLE list, so continuing from a default would delete the
 *   real articles. The admin restores a valid version first (Nội dung website → Lịch sử thay đổi).
 * Network/server errors are thrown as well (never read as "not stored").
 */
export async function loadLocalArticles(site: ArticleSite): Promise<StoredArticle[]> {
  const key = keyOf(site);
  const saved = await loadSavedValue(key);
  if (saved === undefined) return fallbackOf(key) as StoredArticle[];
  if (saved === null) return [];
  const parsed = schemaOf(key).safeParse(saved);
  if (!parsed.success) throw new Error(`Danh sách bài viết đã lưu (${key}) không hợp lệ nên tạm khoá chỉnh sửa để tránh mất bài. Hãy khôi phục một phiên bản cũ trong Nội dung website → Lịch sử thay đổi.`);
  return (parsed.data as StoredArticle[]).filter((a) => a.section !== "tin-tuc");
}

/** Read the current list for a write; a read failure becomes a write failure (nothing is sent). */
async function currentList(site: ArticleSite): Promise<{ ok: true; list: StoredArticle[] } | { ok: false; error: string }> {
  try {
    return { ok: true, list: await loadLocalArticles(site) };
  } catch (e) {
    return { ok: false, error: getErrorMessage(e) };
  }
}

async function writeList(site: ArticleSite, list: StoredArticle[]): Promise<WriteResult> {
  const res = await saveWebContent(keyOf(site), list.filter((a) => a.section !== "tin-tuc"));
  return res.ok ? { ok: true } : { ok: false, error: res.error, code: res.code };
}

/** Create / update one local article. `original` = section + slug before editing; `insertAt` = position for "Hoàn tác". */
export async function upsertLocalArticle(site: ArticleSite, input: unknown, original: { section: string; slug: string } | null, insertAt?: number): Promise<WriteResult> {
  const parsed = articleSchema.safeParse({ ...(input as object), site });
  if (!parsed.success) return { ok: false, error: "Vui lòng kiểm tra các ô được đánh dấu", fieldErrors: issuesToFields(parsed.error.issues) };
  const next = { ...parsed.data, readingMinutes: readingMinutes(parsed.data.content) };
  if (next.section === "tin-tuc" || original?.section === "tin-tuc") return { ok: false, error: "Không thể chuyển bài giữa Tin tức và mục khác – hãy tạo bài mới." };

  const current = await currentList(site);
  if (!current.ok) return current;
  const list = [...current.list];
  const idx = original ? list.findIndex((a) => a.section === original.section && a.slug === original.slug) : -1;
  const clash = list.findIndex((a) => a.section === next.section && a.slug === next.slug);
  if (clash !== -1 && clash !== idx) return { ok: false, error: "Đường dẫn (slug) đã tồn tại", fieldErrors: { slug: "Đã có bài viết dùng đường dẫn này trong chuyên mục" } };
  if (idx >= 0) list[idx] = next;
  else if (typeof insertAt === "number" && insertAt >= 0) list.splice(Math.min(insertAt, list.length), 0, next);
  else list.unshift(next);
  const res = await writeList(site, list);
  return res.ok ? { ok: true, slug: next.slug } : res;
}

/** Delete one local article. */
export async function deleteLocalArticle(site: ArticleSite, section: string, slug: string): Promise<WriteResult> {
  const current = await currentList(site);
  if (!current.ok) return current;
  return writeList(site, current.list.filter((a) => !(a.section === section && a.slug === slug)));
}

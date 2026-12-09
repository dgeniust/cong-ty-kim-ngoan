/**
 * Admin (browser) writes of website content to the backend key/value store, with the admin's token.
 *
 *   save   → GET /api/v1/common/{key} (find the id) → PUT /api/v1/admin/common/{id}
 *            or, when the key does not exist yet, POST /api/v1/admin/common { key, value }
 *   reset  → DELETE /api/v1/admin/common/{id} (the website falls back to the default value)
 *   seed   → POST every key that is not saved yet, with its current default ("lưu mặc định vào DB")
 * Every value is validated with the same schema the website uses to read it (lib/common/registry.ts)
 * BEFORE it is sent. After each write the browser transport refreshes the cached public pages.
 */
import { browserApi } from "@/lib/api/browser";
import { getErrorMessage, isApiError } from "@/lib/api/errors";
import { logger } from "@/lib/logger";
import { fallbackOf, SAMPLE_CONTENT_KEYS, schemaOf, WEB_CONTENT, WEB_CONTENT_KEYS, type WebContentKey, type WebContentValue } from "./registry";
import { SHOW_SAMPLE_CONTENT } from "@/constants/sample-content";

const log = logger("Nội dung");

export type SaveResult<V = unknown> = { ok: true; value: V } | { ok: false; error: string; fieldErrors?: Record<string, string>; code?: "FORBIDDEN" };

const fieldErrorsOf = (issues: { path: PropertyKey[]; message: string }[]) => {
  const out: Record<string, string> = {};
  for (const i of issues) out[i.path.map(String).join(".")] ??= i.message;
  return out;
};

/** Stored item of a key, or `null` when the key was never saved. */
async function findItem(key: string) {
  try {
    return await browserApi.common.get(key);
  } catch (e) {
    if (isApiError(e) && e.status === 404) return null;
    throw e;
  }
}

function failure(e: unknown): { ok: false; error: string; code?: "FORBIDDEN" } {
  if (isApiError(e) && e.status === 401) return { ok: false, error: e.message, code: "FORBIDDEN" };
  return { ok: false, error: getErrorMessage(e) };
}

/** Validate and save one content group. */
export async function saveWebContent<K extends WebContentKey>(key: K, value: unknown): Promise<SaveResult<WebContentValue<K>>> {
  const parsed = schemaOf(key).safeParse(value);
  if (!parsed.success) return { ok: false, error: "Vui lòng kiểm tra các ô được đánh dấu", fieldErrors: fieldErrorsOf(parsed.error.issues) };
  try {
    const existing = await findItem(key);
    if (existing) await browserApi.common.update(existing.id, { key, value: parsed.data });
    else {
      try {
        await browserApi.common.create({ key, value: parsed.data });
      } catch (e) {
        // created meanwhile in another tab → update it instead
        if (!(isApiError(e) && e.code === "COMMON_KEY_EXISTS")) throw e;
        const again = await findItem(key);
        if (!again) throw e;
        await browserApi.common.update(again.id, { key, value: parsed.data });
      }
    }
    log.success(`Đã lưu "${WEB_CONTENT[key].label}"`, { key });
    return { ok: true, value: parsed.data as WebContentValue<K> };
  } catch (e) {
    return failure(e);
  }
}

/** Remove the saved value (the website uses the default again). Returns the default. */
export async function resetWebContent<K extends WebContentKey>(key: K): Promise<SaveResult<WebContentValue<K>>> {
  try {
    const existing = await findItem(key);
    if (existing) await browserApi.common.remove(existing.id);
    log.info(`Đã khôi phục mặc định "${WEB_CONTENT[key].label}"`, { key });
    return { ok: true, value: fallbackOf(key) };
  } catch (e) {
    return failure(e);
  }
}

/** Current saved value of a key, read fresh (merging is done by the caller's form), or `undefined`. */
export async function loadSavedValue(key: WebContentKey): Promise<unknown | undefined> {
  const item = await findItem(key);
  return item ? item.value : undefined;
}

/**
 * Write the default of every key that is not saved yet, so the whole website content lives in the
 * backend DB. Keys already saved are never touched. Output: how many were created / failed.
 */
export async function seedMissingWebContent(saved: Record<string, unknown>): Promise<{ created: WebContentKey[]; failed: { key: WebContentKey; error: string }[] }> {
  const created: WebContentKey[] = [];
  const failed: { key: WebContentKey; error: string }[] = [];
  for (const key of WEB_CONTENT_KEYS) {
    if (key in saved) continue;
    // never write sample (demo) content to the backend while it is switched off (constants/sample-content.ts)
    if (!SHOW_SAMPLE_CONTENT && SAMPLE_CONTENT_KEYS.includes(key)) continue;
    try {
      await browserApi.common.create({ key, value: WEB_CONTENT[key].default });
      created.push(key);
    } catch (e) {
      if (isApiError(e) && e.code === "COMMON_KEY_EXISTS") continue;
      failed.push({ key, error: getErrorMessage(e) });
    }
  }
  if (created.length) log.success(`Đã lưu ${created.length} nhóm nội dung mặc định lên hệ thống`, { keys: created });
  if (failed.length) log.error(`${failed.length} nhóm nội dung chưa lưu được`, failed);
  return { created, failed };
}

/**
 * Admin (browser) writes of website content to the backend key/value store, with the admin's token.
 *
 *   save    → PUT /api/v1/admin/common/{key} { value }; only a 404 (key not stored yet) → POST { key, value }
 *             (a network error / 500 is NEVER read as "missing": it is reported and nothing else is sent)
 *   reset   → DELETE /api/v1/admin/common/{key} (the website falls back to its default value; history is kept)
 *   seed    → POST every key that is not saved yet, with its current default ("lưu mặc định vào DB")
 *   history → GET /api/v1/admin/common/history?key=…; restore → POST …/history/{history_id}/restore
 * Every value is validated with the same schema the website uses to read it (lib/common/registry.ts)
 * BEFORE it is sent. After each write the browser transport refreshes the cached public pages.
 */
import { browserApi } from "@/lib/api/browser";
import { getErrorMessage, isApiError } from "@/lib/api/errors";
import { logger } from "@/lib/logger";
import { mergeWithDefault } from "./shape";
import { fallbackOf, SAMPLE_CONTENT_KEYS, schemaOf, WEB_CONTENT, WEB_CONTENT_KEYS, type WebContentKey, type WebContentValue } from "./registry";
import { SHOW_SAMPLE_CONTENT } from "@/constants/sample-content";
import type { CommonHistoryItem, CommonHistoryPage, JsonValue } from "@/types/api";

const log = logger("Nội dung");

export type SaveResult<V = unknown> = { ok: true; value: V } | { ok: false; error: string; fieldErrors?: Record<string, string>; code?: "FORBIDDEN" };

const fieldErrorsOf = (issues: { path: PropertyKey[]; message: string }[]) => {
  const out: Record<string, string> = {};
  for (const i of issues) out[i.path.map(String).join(".")] ??= i.message;
  return out;
};

/** Stored item of a key, or `null` when the key is not stored (404). Any other error is thrown. */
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
    try {
      await browserApi.common.update(key, { value: parsed.data as JsonValue });
    } catch (e) {
      // PUT never creates: only a 404 means "not stored yet". Anything else (network, 500, 401…) is a real failure.
      if (!(isApiError(e) && e.status === 404)) throw e;
      try {
        await browserApi.common.create({ key, value: parsed.data as JsonValue });
      } catch (createError) {
        // another tab created it in between → the key exists now, so the update is the right write
        if (!(isApiError(createError) && createError.code === "COMMON_KEY_EXISTS")) throw createError;
        await browserApi.common.update(key, { value: parsed.data as JsonValue });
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
    try {
      await browserApi.common.remove(key);
    } catch (e) {
      if (!(isApiError(e) && e.status === 404)) throw e; // already not stored = already reset
    }
    log.info(`Đã khôi phục mặc định "${WEB_CONTENT[key].label}"`, { key });
    return { ok: true, value: fallbackOf(key) };
  } catch (e) {
    return failure(e);
  }
}

/** Current saved value of a key, read fresh (merging is done by the caller's form), or `undefined` when not stored.
 *  A stored JSON `null` is returned as `null`; network/server errors are thrown, never turned into "not stored". */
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
      await browserApi.common.create({ key, value: WEB_CONTENT[key].default as JsonValue });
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

/** Page of saved versions of one key (newest first), read fresh with the admin's token. */
export async function loadWebContentHistory(key: WebContentKey, page = 1, perPage = HISTORY_PER_PAGE): Promise<{ ok: true; page: CommonHistoryPage } | { ok: false; error: string; code?: "FORBIDDEN" }> {
  try {
    return { ok: true, page: await browserApi.common.history({ key, page, per_page: perPage }) };
  } catch (e) {
    return failure(e);
  }
}

/** Versions shown per page in the history panel. */
export const HISTORY_PER_PAGE = 10;

/**
 * Restore one snapshot as a NEW version of its key (POST …/history/{history_id}/restore). The response value is
 * validated with the key's schema so the form only ever receives content the website can display.
 */
export async function restoreWebContent<K extends WebContentKey>(key: K, snapshot: CommonHistoryItem): Promise<SaveResult<WebContentValue<K>>> {
  if (snapshot.key !== key) return { ok: false, error: "Phiên bản này thuộc nhóm nội dung khác" };
  try {
    const item = await browserApi.common.restore(snapshot.id);
    const parsed = schemaOf(key).safeParse(mergeWithDefault(fallbackOf(key), item.value));
    log.success(`Đã khôi phục "${WEB_CONTENT[key].label}" về phiên bản ${snapshot.version}`, { key, version: item.version });
    if (!parsed.success) return { ok: false, error: "Đã khôi phục trên hệ thống, nhưng nội dung của phiên bản này không còn hợp lệ với website. Hãy sửa lại rồi lưu." };
    return { ok: true, value: parsed.data as WebContentValue<K> };
  } catch (e) {
    return failure(e);
  }
}

import "server-only";

/**
 * Server-side reader of the website content stored in the backend key/value store (`/api/v1/common`).
 *
 * One request loads EVERY key (`GET /api/v1/common`, ≤ 100 per page, usually 1 page) and is shared by
 * the whole render (React `cache`) and across requests (Next.js data cache, tag `common`, 300 s, expired
 * right after each admin save through `refreshPublicCacheAction`).
 *
 * `getWebContent(key)` = saved value merged over the fallback (registry `fallbackOf`: the default, or EMPTY for
 * sample-content groups – constants/sample-content.ts), validated with the key's schema. The fallback is used when: the key was never saved, the saved value is invalid ([ WARNING ] in the log),
 * or the backend cannot be reached ([ ERROR ] in the log) – a page never breaks because of content.
 */
import { cache } from "react";
import { MAX_PER_PAGE } from "@/lib/api/constants";
import { serverApi } from "@/lib/api/server";
import { logger } from "@/lib/logger";
import type { CommonItem } from "@/types/api";
import { fallbackOf, schemaOf, WEB_CONTENT, type WebContentKey, type WebContentValue } from "./registry";
import { mergeWithDefault } from "./shape";

const log = logger("Nội dung");

async function loadAll(fresh: boolean): Promise<Map<string, CommonItem>> {
  const out = new Map<string, CommonItem>();
  for (let page = 1; page <= 20; page++) {
    const res = await serverApi.common.list({ page, per_page: MAX_PER_PAGE }, { fresh });
    for (const item of res.items) out.set(item.key, item);
    if (page >= res.pages) break;
  }
  return out;
}

/** Every stored item by key (`fresh` = bypass the data cache, for admin screens). `null` when unreachable. */
const getAll = cache(async (fresh: boolean): Promise<Map<string, CommonItem> | null> => {
  try {
    return await loadAll(fresh);
  } catch (error) {
    log.error("Không tải được nội dung website từ hệ thống – các khối nội dung đang trống", { error: error instanceof Error ? error.message : String(error) });
    return null;
  }
});

/** Default merged with the saved value, validated; falls back to the default (see file header). */
function resolve<K extends WebContentKey>(key: K, item: CommonItem | undefined): WebContentValue<K> {
  // sample groups fall back to EMPTY content while constants/sample-content.ts is off
  const def = fallbackOf(key);
  if (!item) return def;
  const merged = mergeWithDefault(def, item.value);
  const parsed = schemaOf(key).safeParse(merged);
  if (parsed.success) return parsed.data as WebContentValue<K>;
  log.warn(`Nội dung "${WEB_CONTENT[key].label}" (${key}) đã lưu không hợp lệ – đang dùng nội dung mặc định`, parsed.error.issues.slice(0, 3));
  return def;
}

/** Content of one group for the website. */
export async function getWebContent<K extends WebContentKey>(key: K): Promise<WebContentValue<K>> {
  const all = await getAll(false);
  return resolve(key, all?.get(key));
}

/** Admin: current value + whether it is saved in the backend (id/updated_at), read without cache. */
export async function getWebContentRecord<K extends WebContentKey>(key: K): Promise<{ value: WebContentValue<K>; id: number | null; updatedAt: string | null; reachable: boolean }> {
  const all = await getAll(true);
  const item = all?.get(key);
  return { value: resolve(key, item), id: item?.id ?? null, updatedAt: item?.updated_at ?? null, reachable: all !== null };
}

/** Admin overview: which keys are saved in the backend. */
export async function getWebContentStatus(): Promise<{ reachable: boolean; saved: Record<string, { id: number; updatedAt: string }> }> {
  const all = await getAll(true);
  const saved: Record<string, { id: number; updatedAt: string }> = {};
  for (const [k, v] of all ?? []) saved[k] = { id: v.id, updatedAt: v.updated_at };
  return { reachable: all !== null, saved };
}

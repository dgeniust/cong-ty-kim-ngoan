import "server-only";

/**
 * Server-side reader of the website content stored in the backend key/value store (`/api/v1/common`).
 * Plan: docs/API-common-field-cach-tai-giai-phap-cache.md, contract: docs/COMMON_FRONTEND_INTEGRATION.md.
 *
 * Loading – one request loads EVERY key (`GET /api/v1/common`, ≤ 100 per page; all pages are read and must carry the
 * same `revision`, otherwise the set changed mid-way and is reloaded). The result is shared by the whole render
 * (React `cache`) and across requests by the Next.js data cache (tag `common`, 1 day). After an admin save the tag is
 * marked stale with the "max" profile: visitors keep the previous data while the new one loads in the background.
 *
 * Last known good data, from the most to the least recent:
 *   1. Next.js data cache – durable and shared between instances; only `200` answers are stored, and a failing
 *      background reload keeps the cached answer (stale-while-revalidate).
 *   2. Runtime snapshot – the last successful load of THIS server process (helps while the data cache is cold).
 *   3. Build snapshot – `snapshots/common.snapshot.json`, written by scripts/snapshot-common.mjs before `next build`.
 *   Only when none of them exists do the blocks fall back to their defaults (empty while sample content is off).
 *
 * Per key – the saved value is merged over the fallback and validated ONCE per (key, version, updated_at); the result
 * is reused by later requests (each request gets its own copy). States are kept apart:
 *   saved   → validated value          empty (stored JSON null) → empty content, not the sample default
 *   missing → fallback (registry)      invalid → last valid value of that key, else the fallback ([ WARNING ] in log)
 * Admin screens read with `fresh` (no cache, no snapshot): an unreachable backend is reported, never shown as empty
 * content that could be saved over the real data.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { cache } from "react";
import { MAX_PER_PAGE } from "@/lib/api/constants";
import { serverApi } from "@/lib/api/server";
import { logger } from "@/lib/logger";
import type { CommonItem } from "@/types/api";
import { fallbackOf, schemaOf, WEB_CONTENT, type WebContentKey, type WebContentValue } from "./registry";
import { emptyLike, mergeWithDefault } from "./shape";
import { applyImageKeys, collectImageKeys } from "@/lib/image-common/keys";
import { lookupImageKeys } from "@/lib/image-common/server";
import type { AdminContentState, ContentState } from "./state";

const log = logger("Nội dung");

/** Safety bound: 20 pages × 100 keys. */
const MAX_PAGES = 20;
/** Attempts to read a consistent set (same revision on every page). */
const MAX_LOAD_ATTEMPTS = 3;
/** Written by scripts/snapshot-common.mjs (prebuild); git-ignored. */
export const BUILD_SNAPSHOT_FILE = path.join(process.cwd(), "snapshots", "common.snapshot.json");

type StoreSource = "backend" | "runtime-snapshot" | "build-snapshot";
interface Store {
  items: Map<string, CommonItem>;
  revision: number | null;
  source: StoreSource;
}

/** Every stored item by key. Throws when the backend cannot be read or the set keeps changing between pages. */
async function loadAll(fresh: boolean): Promise<Omit<Store, "source">> {
  for (let attempt = 1; attempt <= MAX_LOAD_ATTEMPTS; attempt++) {
    // a retry reads around the cache: cached pages written at different times can carry different revisions
    const bypassCache = fresh || attempt > 1;
    const items = new Map<string, CommonItem>();
    let revision: number | null = null;
    let consistent = true;
    for (let page = 1; page <= MAX_PAGES; page++) {
      const res = await serverApi.common.list({ page, per_page: MAX_PER_PAGE }, { fresh: bypassCache });
      if (page === 1) revision = res.revision;
      else if (res.revision !== revision) {
        consistent = false;
        break;
      }
      for (const item of res.items) items.set(item.key, item);
      if (page >= res.pages) break;
    }
    if (consistent) return { items, revision };
    log.info("Nội dung website vừa thay đổi trong lúc tải – đang tải lại", { attempt });
  }
  throw new Error(`Nội dung thay đổi liên tục trong lúc tải (${MAX_LOAD_ATTEMPTS} lần)`);
}

/** Last successful load of this process (runtime snapshot). */
let runtimeSnapshot: Store | null = null;

/** Build snapshot, read once; `null` when the file is missing or unreadable. */
let buildSnapshotPromise: Promise<Store | null> | null = null;
function readBuildSnapshot(): Promise<Store | null> {
  buildSnapshotPromise ??= readFile(BUILD_SNAPSHOT_FILE, "utf8")
    .then((text) => {
      const data = JSON.parse(text) as { revision?: number | null; items?: CommonItem[] };
      if (!Array.isArray(data.items)) return null;
      return { items: new Map(data.items.map((i) => [i.key, i])), revision: data.revision ?? null, source: "build-snapshot" as const };
    })
    .catch(() => null);
  return buildSnapshotPromise;
}

/**
 * Stored items for this render. Public reads (`fresh = false`) fall back to the last known good data when the backend
 * fails; admin reads (`fresh = true`) return `null` instead so the screen can report it.
 */
const getStore = cache(async (fresh: boolean): Promise<Store | null> => {
  try {
    const store: Store = { ...(await loadAll(fresh)), source: "backend" };
    runtimeSnapshot = { ...store, source: "runtime-snapshot" };
    return store;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (fresh) {
      log.error("Không tải được nội dung website từ hệ thống", { error: message });
      return null;
    }
    const snapshot = runtimeSnapshot ?? (await readBuildSnapshot());
    if (snapshot) log.warn(`Không tải được nội dung website – đang dùng bản lưu gần nhất (${snapshot.source}, revision ${snapshot.revision ?? "?"})`, { error: message });
    else log.error("Không tải được nội dung website và chưa có bản lưu nào – các khối nội dung đang trống", { error: message });
    return snapshot;
  }
});

interface Resolved {
  value: unknown;
  state: ContentState;
}

/** Validated result per key, valid for one (version, updated_at) of that key. */
const memo = new Map<WebContentKey, { stamp: string; resolved: Resolved }>();
/** Last value of each key that passed validation (used when the stored one becomes invalid). */
const lastValid = new Map<WebContentKey, unknown>();

const stampOf = (item: CommonItem | undefined) => (item ? `v${item.version}@${item.updated_at}` : "missing");

function computeResolved(key: WebContentKey, item: CommonItem | undefined): Resolved {
  if (!item) return { value: fallbackOf(key), state: "missing" };
  // an explicit JSON null = "stored, intentionally empty": empty content, never the sample default
  if (item.value === null) return { value: emptyLike(WEB_CONTENT[key].default), state: "empty" };
  const parsed = schemaOf(key).safeParse(mergeWithDefault(fallbackOf(key), item.value));
  if (parsed.success) return { value: parsed.data, state: "saved" };
  const previous = lastValid.get(key);
  log.warn(
    `Nội dung "${WEB_CONTENT[key].label}" (${key}, phiên bản ${item.version}) đã lưu không hợp lệ – đang dùng ${previous === undefined ? "nội dung mặc định" : "bản hợp lệ gần nhất"}`,
    parsed.error.issues.slice(0, 3),
  );
  return { value: previous ?? fallbackOf(key), state: "invalid" };
}

/** Merge + validate once per stored version of a key; later calls reuse the result. */
function resolveKey(key: WebContentKey, item: CommonItem | undefined): Resolved {
  const stamp = stampOf(item);
  const hit = memo.get(key);
  if (hit && hit.stamp === stamp) return hit.resolved;
  const resolved = computeResolved(key, item);
  memo.set(key, { stamp, resolved });
  if (resolved.state === "saved") lastValid.set(key, resolved.value);
  return resolved;
}

/**
 * Image Common keys used anywhere in the website content (image fields holding a key instead of a path – Admin →
 * Thư viện ảnh), resolved ONCE per render for every group together: one batched request, or none at all when no
 * field uses a key (the default: static images of the website).
 */
const getImageKeyUrls = cache(async (): Promise<Map<string, string> | null> => {
  const store = await getStore(false);
  const keys = new Set<string>();
  for (const key of Object.keys(WEB_CONTENT) as WebContentKey[]) collectImageKeys(resolveKey(key, store?.items.get(key)).value, keys);
  return keys.size ? lookupImageKeys(keys) : null;
});

/** One copy per request: the memoised value is shared between requests and must not be mutated by a page. */
const getPublicValue = cache(async (key: WebContentKey): Promise<unknown> => {
  const store = await getStore(false);
  const value = resolveKey(key, store?.items.get(key)).value;
  const urls = await getImageKeyUrls();
  // applyImageKeys returns a new tree (no shared object is mutated); without keys a plain copy is enough
  return urls ? applyImageKeys(value, urls) : structuredClone(value);
});

/** Content of one group for the website. */
export async function getWebContent<K extends WebContentKey>(key: K): Promise<WebContentValue<K>> {
  return (await getPublicValue(key)) as WebContentValue<K>;
}

/** What an admin form needs to edit a key safely. */
export interface WebContentRecord<V> {
  /** Validated value to start the form from (meaningless when `state` is "unreachable" – do not show a form then). */
  value: V;
  state: AdminContentState;
  reachable: boolean;
  id: number | null;
  version: number | null;
  updatedAt: string | null;
  updatedBy: number | null;
}

/** Admin: current value read without cache, with its state and version. */
export async function getWebContentRecord<K extends WebContentKey>(key: K): Promise<WebContentRecord<WebContentValue<K>>> {
  const store = await getStore(true);
  if (!store) return { value: fallbackOf(key), state: "unreachable", reachable: false, id: null, version: null, updatedAt: null, updatedBy: null };
  const item = store.items.get(key);
  const resolved = resolveKey(key, item);
  return {
    value: structuredClone(resolved.value) as WebContentValue<K>,
    state: resolved.state,
    reachable: true,
    id: item?.id ?? null,
    version: item?.version ?? null,
    updatedAt: item?.updated_at ?? null,
    updatedBy: item?.updated_by ?? null,
  };
}

/** Admin overview: which keys are saved in the backend, and their version. */
export async function getWebContentStatus(): Promise<{ reachable: boolean; revision: number | null; saved: Record<string, { id: number; version: number; updatedAt: string }> }> {
  const store = await getStore(true);
  const saved: Record<string, { id: number; version: number; updatedAt: string }> = {};
  for (const [k, v] of store?.items ?? []) saved[k] = { id: v.id, version: v.version, updatedAt: v.updated_at };
  return { reachable: store !== null, revision: store?.revision ?? null, saved };
}

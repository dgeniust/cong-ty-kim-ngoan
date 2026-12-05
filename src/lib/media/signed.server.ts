import "server-only";

/**
 * Bucket path → a presigned link that is still valid, for `app/media/[...path]/route.ts`.
 *
 * The backend has no "sign this file" endpoint; signed links only come inside product and news payloads.
 * So the website keeps an in-memory index (path → link + expiry), built from the public lists:
 *  1. first from the Next.js data cache (no backend request when the cached lists are still fresh enough);
 *  2. if the path is missing or its link expires within a minute → from the backend directly (`fresh`).
 * Fresh rebuilds are de-duplicated and at most one per {@link MIN_FRESH_INTERVAL_MS}, so unknown paths
 * cannot be used to flood the backend.
 *
 * Only files that the public API itself hands out are reachable: the route is not an open proxy.
 * The index also gives each file the `updated_at` of its product/news (lib/media/warm.server.ts warms
 * the recently changed ones).
 */
import { MAX_PER_PAGE } from "@/lib/api/constants";
import { serverApi } from "@/lib/api/server";
import { logger } from "@/lib/logger";
import { isPublicBackendImage } from "@/lib/image-hosts";
import { bucketKey, MEDIA_PREFIX } from "./url";

const log = logger("Ảnh");

/** A link must stay valid at least this long after we hand it out (download + resize time). */
const SAFETY_MS = 60_000;
const MIN_FRESH_INTERVAL_MS = 15_000;
const MAX_PAGES = 10;

type MediaEntry = { url: string; expiresAt: number; updatedAt: number };

let index = new Map<string, MediaEntry>();
/** Permanent public links (no signing needed) seen in the last build, for warming. */
let publicLinks = new Map<string, number>();
let lastFresh = 0;
let inFlight: { fresh: boolean; done: Promise<void> } | null = null;

/** Expiry of a presigned link from `X-Amz-Date` + `X-Amz-Expires` (`Infinity` when it is not signed). */
function expiryOf(url: string): number {
  try {
    const q = new URL(url).searchParams;
    const date = q.get("X-Amz-Date");
    const seconds = Number(q.get("X-Amz-Expires"));
    if (!date || !Number.isFinite(seconds)) return Number.POSITIVE_INFINITY;
    const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(date);
    if (!m) return 0;
    return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) + seconds * 1000;
  } catch {
    return 0;
  }
}

const usable = (e: MediaEntry | undefined): e is MediaEntry => !!e && e.expiresAt - Date.now() > SAFETY_MS;

/** All image links (+ `updated_at`) of every public product and published news item. */
async function collect(fresh: boolean): Promise<{ url: string; updatedAt: number }[]> {
  const out: { url: string; updatedAt: number }[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const res = await serverApi.products.list({ page, per_page: MAX_PER_PAGE, sort_by: "updated_at", order: "desc" }, undefined, { fresh });
    for (const p of res.items) for (const url of p.images ?? []) out.push({ url, updatedAt: Date.parse(p.updated_at) || 0 });
    if (page >= res.pages) break;
  }
  for (let page = 1; page <= MAX_PAGES; page++) {
    const res = await serverApi.news.list({ page, per_page: MAX_PER_PAGE, sort_by: "updated_at", order: "desc" }, undefined, { fresh });
    for (const n of res.items) if (n.thumbnail) out.push({ url: n.thumbnail, updatedAt: Date.parse(n.updated_at) || 0 });
    if (page >= res.pages) break;
  }
  return out;
}

async function rebuild(fresh: boolean): Promise<void> {
  if (fresh && Date.now() - lastFresh < MIN_FRESH_INTERVAL_MS) return;
  if (inFlight && (inFlight.fresh || !fresh)) return inFlight.done;
  if (fresh) lastFresh = Date.now();
  const done = collect(fresh)
    .then((items) => {
      const next = fresh ? new Map<string, MediaEntry>() : new Map(index);
      const pub = fresh ? new Map<string, number>() : new Map(publicLinks);
      for (const { url, updatedAt } of items) {
        if (isPublicBackendImage(url)) {
          pub.set(url.split("#")[0], updatedAt);
          continue;
        }
        const key = bucketKey(url);
        if (!key) continue;
        const entry = { url, expiresAt: expiryOf(url), updatedAt };
        const old = next.get(key);
        // keep the link that stays valid longest (one file can appear in several payloads)
        if (!old || entry.expiresAt > old.expiresAt || (!fresh && old.expiresAt < Date.now())) next.set(key, entry);
      }
      index = next;
      publicLinks = pub;
    })
    .catch((e: unknown) => log.warn("Không tải được danh sách ảnh từ hệ thống", { fresh, error: e instanceof Error ? e.message : String(e) }))
    .finally(() => {
      if (inFlight?.done === done) inFlight = null;
    });
  inFlight = { fresh, done };
  return done;
}

/**
 * Valid presigned link for a bucket path (`/products/1/ab12.webp`), or `null` when the public API does
 * not (or no longer) know the file. `force` skips the cached lists (the bucket refused the last link).
 */
export async function signedUrlFor(key: string, opts: { force?: boolean } = {}): Promise<string | null> {
  if (!opts.force) {
    if (usable(index.get(key))) return index.get(key)!.url;
    await rebuild(false);
    if (usable(index.get(key))) return index.get(key)!.url;
  }
  await rebuild(true);
  const entry = index.get(key);
  return usable(entry) ? entry.url : null;
}

/**
 * Every backend photo as pages request it from the optimizer, with the `updated_at` of its product/news
 * (fresh from the backend): `/media/<path>` for the private bucket, the link itself for the public bucket.
 */
export async function allImageSources(): Promise<{ src: string; updatedAt: number }[]> {
  await rebuild(true);
  return [...[...index].map(([key, e]) => ({ src: `${MEDIA_PREFIX}${key}`, updatedAt: e.updatedAt })), ...[...publicLinks].map(([src, updatedAt]) => ({ src, updatedAt }))];
}

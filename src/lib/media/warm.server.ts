import "server-only";

/**
 * Pre-warm the image optimizer, so even the FIRST visitor gets ready-made, resized photos.
 *
 * With stable `/media/…` links, each photo has to be resized only once per width (then it is cached for
 * 30 days by the optimizer and the CDN). Without warming, that one time is paid by a real visitor
 * (download of the original from the bucket + resize ≈ 0.5–3 s). Warming asks the website itself for every
 * width a page can request, right after the photo appears:
 *  - after an admin save of products/news (app/admin/actions.ts) → photos changed in the last 24 h;
 *  - once a day (Vercel Cron → app/api/media/warm/route.ts) and on demand → every photo;
 *  - when `/media/<path>` is fetched for a photo the optimizer did not have yet → that photo's other widths.
 *
 * Cost control: one probe request per photo first; if the optimizer already has it (cache HIT), the other
 * widths are skipped. Requests run a few at a time. Each photo is warmed at most once per hour per server.
 */
import { SITE_URL } from "@/lib/site";
import { logger } from "@/lib/logger";

const log = logger("Ảnh");

/**
 * Widths a page can request for a backend photo = `images.deviceSizes` + `images.imageSizes` (next.config.ts)
 * from 128 px up (smaller ones are only used for decorative icons, never for backend photos).
 */
const WARM_WIDTHS = [128, 256, 384, 640, 828, 1080, 1200, 1920] as const;
/** Product cards / thumbnails on phones and laptops – warmed before the large widths. */
const WARM_WIDTHS_FIRST = [640, 384, 828, 256, 128] as const;
/** `next/image` qualities used for backend photos: 75 (default) and 82 (website-content photos – crops, about,
 *  hero panels – that can be Image Common keys). Products/news only use 75. */
const DEFAULT_QUALITIES = [75] as const;
const PROBE_WIDTH = 640;
const CONCURRENCY = 4;
const ONCE_PER_MS = 60 * 60 * 1000;
const TIMEOUT_MS = 30_000;

const recentlyWarmed = new Map<string, number>();

type Variant = { origin: string; quality: number };
const optimizerUrl = (src: string, width: number, v: Variant) => `${v.origin}/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=${v.quality}`;

/** Request one variant; `true` when it was already cached. The body is read so the cache entry is complete. */
async function hit(src: string, width: number, v: Variant): Promise<boolean> {
  const res = await fetch(optimizerUrl(src, width, v), {
    // same negotiated format (WebP) as browsers get → same cache entry
    headers: { Accept: "image/webp,image/*;q=0.8", "User-Agent": "KimNgoan-ImageWarmup/1.0" },
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  await res.arrayBuffer();
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const state = `${res.headers.get("x-vercel-cache") ?? ""} ${res.headers.get("x-nextjs-cache") ?? ""}`.toUpperCase();
  return /\bHIT\b/.test(state);
}

async function warmOne(key: string, skipProbe: boolean, origin: string, qualities: readonly number[]): Promise<"cached" | "warmed" | "failed"> {
  try {
    const [first, ...rest] = qualities.map((quality) => ({ origin, quality }));
    if (!skipProbe && (await hit(key, PROBE_WIDTH, first))) return "cached";
    // the widths a phone / laptop asks for first, then the rest – a visitor arriving mid-warm-up already gets those
    for (const w of WARM_WIDTHS_FIRST) if (skipProbe || w !== PROBE_WIDTH) await hit(key, w, first);
    for (const w of WARM_WIDTHS.filter((x) => !(WARM_WIDTHS_FIRST as readonly number[]).includes(x))) await hit(key, w, first);
    for (const v of rest) for (const w of WARM_WIDTHS) await hit(key, w, v);
    return "warmed";
  } catch (e) {
    log.warn("Không làm nóng được ảnh", { key, error: e instanceof Error ? e.message : String(e) });
    return "failed";
  }
}

/**
 * Warm the given image sources as pages use them: `/media/products/1/ab12.webp` (old private bucket) or a
 * public bucket link `https://pub-….r2.dev/products/1/ab12.jpg`.
 * Output: how many were already cached / freshly warmed / failed. Never throws.
 */
export async function warmMedia(keys: readonly string[], opts: { skipProbe?: boolean; origin?: string; qualities?: readonly number[] } = {}) {
  const origin = opts.origin ?? SITE_URL;
  const qualities = opts.qualities?.length ? opts.qualities : DEFAULT_QUALITIES;
  const now = Date.now();
  const todo = [...new Set(keys)].filter((k) => now - (recentlyWarmed.get(k) ?? 0) > ONCE_PER_MS);
  for (const k of todo) recentlyWarmed.set(k, now);
  const result = { cached: 0, warmed: 0, failed: 0, skipped: keys.length - todo.length };
  let next = 0;
  const worker = async () => {
    while (next < todo.length) {
      const key = todo[next++];
      const r = await warmOne(key, opts.skipProbe ?? false, origin, qualities);
      result[r]++;
      if (r === "failed") recentlyWarmed.delete(key);
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, todo.length) }, worker));
  if (todo.length) log.info("Đã làm nóng ảnh", result);
  return result;
}

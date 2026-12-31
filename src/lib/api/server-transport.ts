import "server-only";

/**
 * Server-side transport used by Server Components (public pages, sitemap, build-time prerender).
 *
 * PUBLIC endpoints only: the website server never holds an admin token. Admin work is done in the
 * browser, which calls the backend directly (lib/api/browser-transport.ts).
 *
 * Flow per request:
 *  1. Build `${API_ORIGIN}${path}?query`.
 *  2. Attach Next.js data-cache hints (`revalidate`, `tags`) so public data is cached and shared
 *     across renders; idempotent GETs get bounded retries.
 *  3. Parse 204/JSON/text and normalize errors into `ApiError`.
 *  An `auth: true` request is refused here (programming error), so a token can never be needed server-side.
 */
import { getApiOrigin } from "./config.server";
import { UPLOAD_TIMEOUT_MS } from "./constants";
import { ApiError, isApiError } from "./errors";
import { logger } from "@/lib/logger";
import { buildUrl, encodeBody, fetchWithTimeout, isFormData, parseResponse, retryBudget, type ApiRequest, type ApiTransport } from "./http";
import { withRetry } from "./retry";

async function send<T>(req: ApiRequest): Promise<T> {
  if (req.auth) throw new ApiError({ status: 0, code: "FORBIDDEN", message: "Thao tác quản trị chỉ thực hiện được trên trình duyệt đã đăng nhập." });
  const headers = new Headers({ ...req.headers, Accept: "application/json" });
  const body = encodeBody(req.body, headers);

  const init: RequestInit & { next?: { revalidate?: number | false; tags?: string[] } } = {
    method: req.method ?? "GET",
    headers,
    body,
  };
  if (req.cache === "no-store" || (req.method && req.method !== "GET")) init.cache = "no-store";
  else if (req.cache) init.next = req.cache;

  const timeoutMs = req.timeoutMs ?? (isFormData(req.body) ? UPLOAD_TIMEOUT_MS : SERVER_READ_TIMEOUT_MS);
  const res = await fetchWithTimeout(buildUrl(getApiOrigin(), req.path, req.query), init, { timeoutMs, signal: req.signal });
  return parseResponse<T>(res);
}

/**
 * Public reads made while a page renders: the backend answers in ~0.3–0.4 s, so 8 s means it is down. With one retry a
 * page that has nothing cached fails after ~17 s at worst (was 15 s × 3 tries ≈ 45 s, longer than a visitor waits).
 * Cached pages are not affected: a failing background refresh keeps the cached page (stale-while-revalidate).
 */
const SERVER_READ_TIMEOUT_MS = 8_000;
const SERVER_READ_RETRIES = 1;

/* ------------------------------------------------------------------------------------------------------------
 * Protection of the backend's rate limit (100 requests / minute / IP – a 429 answers "Bạn đã gửi quá nhiều yêu cầu").
 *
 * Why it was hit: the Next.js data cache shares a response only AFTER it is stored. When several pages render at
 * the same time with nothing cached yet (server start, `next dev`, many product links prefetched, a crawler, a
 * revalidation), every render sent its own copy of the same reads (/common, /image_common, /categories, the product
 * lists…): 8 pages at once = 8× each read. Past the limit every read fails, nothing gets cached, the next renders
 * fail too, and a page that already started streaming dies (React then logs "Aborted, errored or already flushed
 * boundaries should not be flushed again").
 *
 *  1. ONE request per URL at a time: identical reads running at the same moment share one backend call.
 *  2. Last good answer per URL (in memory, bounded): when the backend refuses (429), fails (5xx) or times out, the
 *     page gets the last data it had instead of an error page. Only for cacheable public reads.
 *  3. After a 429 the backend is left alone for a short pause (`Retry-After`, 10 s by default): reads are served
 *     from (2) or fail at once instead of piling up more refused calls and keeping pages waiting 20 s.
 * Set API_LOG=1 to log every backend call (method, path, status, time) while investigating.
 * ------------------------------------------------------------------------------------------------------------ */

const log = logger("API máy chủ");
const LOG_CALLS = process.env.API_LOG === "1";

const inflight = new Map<string, Promise<unknown>>();
const MAX_LAST_GOOD = 400;
const lastGood = new Map<string, unknown>();
/** Backend answered 429: no read is sent before this time (ms epoch). */
let pauseUntil = 0;
const PAUSE_MS = 10_000;

/** Failures worth answering with the last good data (the backend is overloaded or down – not a 404/422). */
const isOutage = (e: unknown) => isApiError(e) && (e.status === 429 || e.status >= 500 || e.code === "TIMEOUT" || e.code === "NETWORK_ERROR");

function remember(key: string, data: unknown) {
  lastGood.delete(key);
  lastGood.set(key, data);
  if (lastGood.size > MAX_LAST_GOOD) lastGood.delete(lastGood.keys().next().value as string);
}

/** Every caller gets its own copy: one shared answer must never be changed by another page's code. */
const copy = <T>(v: T): T => (v === undefined || v === null || typeof v !== "object" ? v : structuredClone(v));

async function read<T>(req: ApiRequest, key: string, retries: number): Promise<T> {
  const t0 = Date.now();
  try {
    const data = await (retries > 0 ? withRetry(() => send<T>(req), { retries, signal: req.signal }) : send<T>(req));
    if (LOG_CALLS) log.info(`GET ${key} → OK ${Date.now() - t0} ms`);
    return data;
  } catch (e) {
    if (isApiError(e) && e.status === 429) {
      pauseUntil = Math.max(pauseUntil, Date.now() + PAUSE_MS);
      log.warn("Backend báo quá nhiều yêu cầu (429) – tạm ngừng gọi 10 giây, trang dùng dữ liệu gần nhất nếu có", { path: req.path, requestId: e.requestId });
    } else if (LOG_CALLS) log.warn(`GET ${key} → lỗi ${Date.now() - t0} ms`, { status: isApiError(e) ? e.status : undefined, code: isApiError(e) ? e.code : undefined });
    throw e;
  }
}

/** The single server transport (public calls). */
export const serverTransport: ApiTransport = {
  async request<T>(req: ApiRequest): Promise<T> {
    const retries = req.retry === undefined ? Math.min(retryBudget(req), SERVER_READ_RETRIES) : retryBudget(req);
    // writes, and reads the caller may cancel (a shared call must not be cancelled for the others): as before
    if ((req.method ?? "GET") !== "GET" || req.auth || req.signal) return retries > 0 ? withRetry(() => send<T>(req), { retries, signal: req.signal }) : send<T>(req);

    const url = buildUrl("", req.path, req.query);
    const fresh = req.cache === "no-store";
    const key = fresh ? `${url} [no-store]` : url;
    const stale = () => (!fresh && lastGood.has(url) ? copy(lastGood.get(url) as T) : undefined);

    // (3) backend asked for a pause: last good data, else fail at once (no 20 s wait)
    if (Date.now() < pauseUntil) {
      const s = stale();
      if (s !== undefined) return s;
      throw new ApiError({ status: 429, code: "TOO_MANY_REQUESTS", message: "Hệ thống đang bận, vui lòng thử lại sau ít giây." });
    }

    // (1) one backend call per URL at a time
    let shared = inflight.get(key) as Promise<T> | undefined;
    if (!shared) {
      shared = read<T>(req, key, retries).finally(() => inflight.delete(key));
      inflight.set(key, shared);
    }
    try {
      const data = await shared;
      if (!fresh) remember(url, data);
      return copy(data);
    } catch (e) {
      // (2) overloaded / down: the last good answer instead of an error page
      const s = isOutage(e) ? stale() : undefined;
      if (s !== undefined) return s;
      throw e;
    }
  },
};

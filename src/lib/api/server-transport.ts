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
import { ApiError } from "./errors";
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

/** The single server transport (public calls). */
export const serverTransport: ApiTransport = {
  request<T>(req: ApiRequest): Promise<T> {
    const retries = req.retry === undefined ? Math.min(retryBudget(req), SERVER_READ_RETRIES) : retryBudget(req);
    return retries > 0 ? withRetry(() => send<T>(req), { retries, signal: req.signal }) : send<T>(req);
  },
};

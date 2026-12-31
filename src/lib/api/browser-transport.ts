/**
 * Browser transport: calls the Backend Phan Bon API DIRECTLY (no proxy on the website).
 *
 * Flow per request:
 *  1. URL = `${NEXT_PUBLIC_API_ORIGIN}${path}` (the backend's CORS allows this site's origin).
 *  2. `auth: true` → `Authorization: Bearer <access>` from lib/auth/admin-auth.ts (renewed in advance).
 *     `credentials: "omit"`: no cookie is ever sent, so cross-site request forgery has nothing to ride on.
 *  3. Honour the caller's AbortSignal, apply a timeout, retry idempotent GETs on transient failures.
 *  4. 401 on an authenticated call → renew the access token ONCE and replay; if renewal fails the
 *     session is over → ONE redirect to the login page however many calls failed at the same time.
 *  5. After a successful admin write to products / categories / news / common (website content), ask the website to refresh its
 *     public pages (lib/admin/public-cache.ts) so visitors see the change at once.
 */
import type { AdminResource } from "./cache";
import { BROWSER_API_ORIGIN, getAccessToken } from "@/lib/auth/admin-auth";
import { toAdminPath } from "@/hooks/use-admin-pathname";
import { logger } from "@/lib/logger";
import { UPLOAD_TIMEOUT_MS } from "./constants";
import { ApiError } from "./errors";
import { buildUrl, encodeBody, fetchWithTimeout, isFormData, parseResponse, retryBudget, type ApiRequest, type ApiTransport } from "./http";
import { withRetry } from "./retry";

const log = logger("Kết nối");
let redirecting = false;

/** Single-flight full navigation to the login page (drops every in-memory cache of the old session). */
export function redirectToLogin(reason: "expired" | "required" = "expired") {
  if (redirecting || typeof window === "undefined") return;
  const path = window.location.pathname;
  // on admin.kimngoan.com the admin is served without the /admin prefix (lib/host-routing.ts): /san-pham/phanbon is
  // /admin/san-pham/phanbon. `next` always carries the internal /admin path (safeAdminRedirect only accepts those).
  const internal = toAdminPath(path);
  if (internal.startsWith("/admin/login")) return;
  redirecting = true;
  const next = internal + window.location.search;
  // A full navigation (not router.push) is intentional: it drops every in-memory cache of the old session.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign(`/admin/login?next=${encodeURIComponent(next)}&reason=${reason}`);
}

/** Resource whose public pages change after a successful admin write (`null` = nothing public). */
function writtenResource(req: ApiRequest): AdminResource | null {
  if ((req.method ?? "GET") === "GET") return null;
  const m = req.path.match(/^\/api\/v1\/admin\/(products|product-flags|categories|news|common|image_common)\b/);
  if (!m) return null;
  // a label rename / delete changes the products that carry it (and the label filter) → product pages
  return m[1] === "product-flags" ? "products" : (m[1] as AdminResource);
}

/** Hook set by the admin shell (avoids importing Server Actions into this isomorphic module). */
let afterWrite: ((resource: AdminResource) => Promise<void>) | null = null;
export function setAfterAdminWrite(fn: typeof afterWrite) {
  afterWrite = fn;
}

/** Resources written while a batch runs (see batchAdminWrites); `null` = no batch. */
let batched: Set<AdminResource> | null = null;

/**
 * Run many admin writes (bulk publish, Excel import…) and refresh each public cache tag ONCE at the end,
 * instead of once per request. Resolves after the refresh, so a router.refresh() afterwards sees the new data.
 */
export async function batchAdminWrites<T>(run: () => Promise<T>): Promise<T> {
  if (batched) return run(); // nested: the outer batch refreshes
  batched = new Set();
  try {
    return await run();
  } finally {
    const resources = [...batched];
    batched = null;
    if (afterWrite) for (const r of resources) await afterWrite(r).catch(() => undefined);
  }
}

async function send<T>(req: ApiRequest, token?: string): Promise<T> {
  if (!BROWSER_API_ORIGIN) throw new ApiError({ status: 0, code: "NETWORK_ERROR", message: "Website chưa được kết nối với hệ thống dữ liệu. Vui lòng báo bộ phận kỹ thuật." });
  const headers = new Headers({ Accept: "application/json" });
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const body = encodeBody(req.body, headers);
  const timeoutMs = req.timeoutMs ?? (isFormData(req.body) ? UPLOAD_TIMEOUT_MS : undefined);
  const res = await fetchWithTimeout(
    buildUrl(BROWSER_API_ORIGIN, req.path, req.query),
    { method: req.method ?? "GET", headers, body, credentials: "omit", cache: "no-store" },
    { timeoutMs, signal: req.signal },
  );
  return parseResponse<T>(res);
}

async function sendAuthenticated<T>(req: ApiRequest): Promise<T> {
  try {
    return await send<T>(req, await getAccessToken());
  } catch (error) {
    if (error instanceof ApiError && error.status === 401 && error.code !== "SESSION_EXPIRED") {
      // token rejected (expired early / server restarted): renew once and replay
      return send<T>(req, await getAccessToken(true));
    }
    throw error;
  }
}

async function run<T>(req: ApiRequest): Promise<T> {
  try {
    const result = await (req.auth ? sendAuthenticated<T>(req) : send<T>(req));
    const resource = writtenResource(req);
    // awaited (never throws) so a router.refresh() right after the save already sees the new data
    if (resource && batched) batched.add(resource);
    else if (resource && afterWrite) await afterWrite(resource).catch(() => undefined);
    return result;
  } catch (error) {
    if (error instanceof ApiError) {
      if (req.auth && error.status === 401) redirectToLogin("expired");
      else if (error.code !== "ABORTED") {
        const detail = { method: req.method ?? "GET", path: req.path, status: error.status, code: error.code, requestId: error.requestId };
        if (error.status === 0 || error.status >= 500) log.error(error.message, detail);
        else log.warn(error.message, detail);
      }
    }
    throw error;
  }
}

export const browserTransport: ApiTransport = {
  request<T>(req: ApiRequest): Promise<T> {
    const retries = retryBudget(req);
    return retries > 0 ? withRetry(() => run<T>(req), { retries, signal: req.signal }) : run<T>(req);
  },
};

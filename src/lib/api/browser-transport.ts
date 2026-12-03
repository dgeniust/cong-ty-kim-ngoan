/**
 * Browser transport: talks ONLY to the same-origin BFF (`/api/bff/*`), never to the backend.
 *
 * Execution flow:
 *  1. Rewrite `/api/v1/<rest>` → `/api/bff/<rest>` (the BFF re-adds the prefix server-side).
 *  2. Send `x-kn-csrf: 1` + `credentials: "same-origin"`; the HttpOnly session cookie is attached
 *     by the browser automatically, JavaScript never sees a token.
 *  3. Honour the caller's AbortSignal (React Query passes one per query → cancelled on unmount or
 *     when filters change), apply a timeout, retry idempotent GETs on transient failures.
 *  4. If the BFF reports `401 SESSION_EXPIRED` (refresh failed server-side), perform ONE redirect to
 *     the login page no matter how many requests failed concurrently.
 */
import { API_PREFIX, BFF_PREFIX, CSRF_HEADER, CSRF_HEADER_VALUE, UPLOAD_TIMEOUT_MS } from "./constants";
import { ApiError } from "./errors";
import { buildUrl, encodeBody, fetchWithTimeout, isFormData, parseResponse, retryBudget, type ApiRequest, type ApiTransport } from "./http";
import { withRetry } from "./retry";

let redirecting = false;

/** Single-flight redirect to the login page after the server failed to refresh the session. */
function redirectToLogin() {
  if (redirecting || typeof window === "undefined") return;
  redirecting = true;
  const next = window.location.pathname + window.location.search;
  // A full navigation (not router.push) is intentional: it drops all in-memory client state/caches
  // of the expired session. This module is not a React component, so no router is available.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign(`/admin/login?next=${encodeURIComponent(next)}&reason=expired`);
}

function toBffPath(path: string): string {
  if (!path.startsWith(`${API_PREFIX}/`)) {
    throw new ApiError({ status: 0, code: "BAD_REQUEST", message: `Đường dẫn không được hỗ trợ qua BFF: ${path}` });
  }
  return BFF_PREFIX + path.slice(API_PREFIX.length);
}

async function send<T>(req: ApiRequest): Promise<T> {
  const headers = new Headers({ Accept: "application/json", [CSRF_HEADER]: CSRF_HEADER_VALUE });
  const body = encodeBody(req.body, headers);
  const timeoutMs = req.timeoutMs ?? (isFormData(req.body) ? UPLOAD_TIMEOUT_MS : undefined);
  const res = await fetchWithTimeout(
    buildUrl("", toBffPath(req.path), req.query),
    { method: req.method ?? "GET", headers, body, credentials: "same-origin", cache: "no-store" },
    { timeoutMs, signal: req.signal }
  );
  try {
    return await parseResponse<T>(res);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401 && (error.code === "SESSION_EXPIRED" || error.code === "AUTH_REQUIRED")) {
      redirectToLogin();
    }
    throw error;
  }
}

export const browserTransport: ApiTransport = {
  request<T>(req: ApiRequest): Promise<T> {
    const retries = retryBudget(req);
    return retries > 0 ? withRetry(() => send<T>(req), { retries, signal: req.signal }) : send<T>(req);
  },
};

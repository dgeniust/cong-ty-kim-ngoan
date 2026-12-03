import "server-only";

/**
 * Server-side transport used by Server Components, Server Actions and Route Handlers.
 *
 * Execution flow for each request:
 *  1. Build `${API_ORIGIN}${path}?query`.
 *  2. Public request → attach Next.js data-cache hints (`revalidate`, `tags`) so the result is
 *     cached and de-duplicated across renders; idempotent GETs get bounded retries.
 *  3. Admin request (`auth: true`) → ALWAYS `cache: "no-store"` (authenticated data must never
 *     land in the shared data cache), inject `Authorization: Bearer <access>` from the encrypted
 *     session; on `401 AUTH_REQUIRED` refresh once (single-flight) and replay the request.
 *  4. Parse 204/JSON/text and normalize errors into `ApiError`.
 */
import { clearSession, getFreshSession } from "@/lib/auth/server";
import { getApiOrigin } from "./config.server";
import { UPLOAD_TIMEOUT_MS } from "./constants";
import { ApiError } from "./errors";
import { buildUrl, encodeBody, fetchWithTimeout, isFormData, parseResponse, retryBudget, type ApiRequest, type ApiTransport } from "./http";
import { withRetry } from "./retry";

async function send<T>(req: ApiRequest, accessToken?: string): Promise<T> {
  const headers = new Headers({ ...req.headers, Accept: "application/json" });
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  const body = encodeBody(req.body, headers);

  const init: RequestInit & { next?: { revalidate?: number | false; tags?: string[] } } = {
    method: req.method ?? "GET",
    headers,
    body,
  };
  if (req.auth || req.cache === "no-store" || (req.method && req.method !== "GET")) {
    init.cache = "no-store";
  } else if (req.cache) {
    init.next = req.cache;
  }

  const timeoutMs = req.timeoutMs ?? (isFormData(req.body) ? UPLOAD_TIMEOUT_MS : undefined);
  const res = await fetchWithTimeout(buildUrl(getApiOrigin(), req.path, req.query), init, { timeoutMs, signal: req.signal });
  return parseResponse<T>(res);
}

async function sendAuthenticated<T>(req: ApiRequest): Promise<T> {
  const session = await getFreshSession();
  try {
    return await send<T>(req, session.accessToken);
  } catch (error) {
    // Token expired between our freshness check and the backend check, or was invalidated.
    if (error instanceof ApiError && error.status === 401 && error.code === "AUTH_REQUIRED") {
      const refreshed = await getFreshSession(true);
      try {
        return await send<T>(req, refreshed.accessToken);
      } catch (retryError) {
        if (retryError instanceof ApiError && retryError.status === 401) {
          await clearSession();
          throw new ApiError({ status: 401, code: "SESSION_EXPIRED", message: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.", requestId: retryError.requestId });
        }
        throw retryError;
      }
    }
    throw error;
  }
}

/** The single server transport. Services decide per request whether `auth` is needed. */
export const serverTransport: ApiTransport = {
  request<T>(req: ApiRequest): Promise<T> {
    const run = () => (req.auth ? sendAuthenticated<T>(req) : send<T>(req));
    const retries = retryBudget(req);
    return retries > 0 ? withRetry(run, { retries, signal: req.signal }) : run();
  },
};

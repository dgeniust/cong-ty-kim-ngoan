/**
 * Backend-for-Frontend proxy: `/api/bff/<rest>` → `${API_ORIGIN}/api/v1/<rest>`.
 *
 * Why: the browser must never hold the admin's JWTs (XSS-safe). The HttpOnly, SameSite=Strict
 * session cookie reaches this same-origin handler, which injects the bearer token server-side.
 *
 * Execution flow per request:
 *  1. CSRF guard (`x-kn-csrf` header + same-origin `Origin`/`Sec-Fetch-Site`) → 403 `CSRF_REJECTED`.
 *  2. Allowlist match (method + path) → 404 when the operation is not exposed.
 *  3. Admin routes: decrypt session → 401 `SESSION_EXPIRED` when missing/expired.
 *  4. Proactive refresh when the access token is about to expire (single-flight).
 *  5. Forward method, query string and body (buffered once so it can be replayed; multipart keeps
 *     its original boundary). Client aborts propagate to the backend call.
 *  6. On `401 AUTH_REQUIRED` → refresh once (single-flight) and replay. If refresh is rejected →
 *     clear cookie and answer `401 SESSION_EXPIRED` (the browser redirects to login once).
 *  7. On successful mutations → expire public cache tags immediately (read-your-own-writes).
 *  8. Stream the backend status/body back with `X-Request-ID`, never cached.
 */
import { revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { TAGS_TO_INVALIDATE } from "@/lib/api/cache";
import { matchBffRoute, BFF_MAX_BODY_BYTES } from "@/lib/api/bff-policy";
import { getApiOrigin } from "@/lib/api/config.server";
import { API_PREFIX, UPLOAD_TIMEOUT_MS } from "@/lib/api/constants";
import { ApiError, fallbackMessage, normalizeError, type ApiErrorCode } from "@/lib/api/errors";
import { fetchWithTimeout } from "@/lib/api/http";
import { verifyCsrf } from "@/lib/auth/csrf";
import { isAccessTokenFresh, sealSession, SESSION_COOKIE, sessionCookieOptions, unsealSession, type AdminSession } from "@/lib/auth/session";
import { refreshSession } from "@/lib/auth/token-refresh";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ path: string[] }> };

function errorJson(status: number, code: ApiErrorCode, message = fallbackMessage(code), requestId: string | null = null) {
  return NextResponse.json(
    { message, error_code: code, request_id: requestId },
    { status, headers: { "Cache-Control": "no-store" } }
  );
}

function sessionExpired(requestId: string | null = null) {
  const res = errorJson(401, "SESSION_EXPIRED", undefined, requestId);
  res.cookies.delete(SESSION_COOKIE);
  return res;
}

/**
 * Read the request body into memory, stopping as soon as it exceeds `limit` bytes.
 *
 * Input: the incoming request and the byte limit. Output: the body (empty when there is none), or
 * `null` when it is larger than `limit`. Reading chunk by chunk matters for chunked uploads, which
 * carry no `Content-Length`: `request.arrayBuffer()` would buffer an unbounded body before any check.
 * The body is buffered (not streamed) so it can be replayed after a token refresh.
 */
async function readBodyCapped(request: Request, limit: number): Promise<ArrayBuffer | null> {
  if (!request.body) return new ArrayBuffer(0);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out.buffer;
}

async function handle(request: NextRequest, ctx: Ctx): Promise<Response> {
  const method = request.method.toUpperCase();

  // 1. CSRF
  if (!verifyCsrf(request)) return errorJson(403, "CSRF_REJECTED");

  // 2. Allowlist
  const segments = (await ctx.params).path ?? [];
  // Decoded segments must not smuggle separators or traversal (e.g. `..%2Fadmin`).
  if (segments.some((s) => s.includes("/") || s.includes("\\") || s.includes(".."))) return errorJson(404, "NOT_FOUND", "Không tìm thấy API.");
  const path = segments.map((s) => encodeURIComponent(s)).join("/");
  const route = matchBffRoute(method, path);
  if (!route) return errorJson(404, "NOT_FOUND", "Không tìm thấy API.");

  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (declaredLength > BFF_MAX_BODY_BYTES) return errorJson(413, "REQUEST_ENTITY_TOO_LARGE", "Dung lượng yêu cầu quá lớn.");

  // 3. Session
  let session: AdminSession | null = null;
  let sessionChanged = false;
  if (route.admin) {
    session = await unsealSession(request.cookies.get(SESSION_COOKIE)?.value);
    if (!session) return sessionExpired();

    // 4. Proactive refresh
    if (!isAccessTokenFresh(session)) {
      try {
        session = await refreshSession(session);
        sessionChanged = true;
      } catch (error) {
        const e = normalizeError(error);
        if (e.code === "SESSION_EXPIRED") return sessionExpired(e.requestId);
        // Transient refresh failure: still try with the current token; the backend decides.
      }
    }
  }

  // 5. Forward
  const body = method === "POST" || method === "PUT" || method === "PATCH" ? await readBodyCapped(request, BFF_MAX_BODY_BYTES) : undefined;
  if (body === null) return errorJson(413, "REQUEST_ENTITY_TOO_LARGE", "Dung lượng yêu cầu quá lớn.");
  const contentType = request.headers.get("content-type");
  const target = `${getApiOrigin()}${API_PREFIX}/${path}${request.nextUrl.search}`;

  const forward = (token?: string) => {
    const headers = new Headers({ Accept: "application/json" });
    if (contentType && body) headers.set("Content-Type", contentType);
    if (token) headers.set("Authorization", `Bearer ${token}`);
    return fetchWithTimeout(
      target,
      { method, headers, body, cache: "no-store" },
      { signal: request.signal, timeoutMs: body && body.byteLength > 0 ? UPLOAD_TIMEOUT_MS : undefined }
    );
  };

  let upstream: Response;
  try {
    upstream = await forward(session?.accessToken);

    // 6. Reactive refresh on AUTH_REQUIRED
    if (upstream.status === 401 && session) {
      const payload = (await upstream.clone().json().catch(() => null)) as { error_code?: string } | null;
      if (payload?.error_code === "AUTH_REQUIRED") {
        try {
          session = await refreshSession(session);
          sessionChanged = true;
        } catch (error) {
          const e = normalizeError(error);
          if (e.code === "SESSION_EXPIRED") return sessionExpired(e.requestId);
          throw e;
        }
        upstream = await forward(session.accessToken);
        if (upstream.status === 401) return sessionExpired(upstream.headers.get("x-request-id"));
      }
    }
  } catch (error) {
    const e = error instanceof ApiError ? error : normalizeError(error);
    if (e.code === "ABORTED") return new Response(null, { status: 499 });
    const status = e.code === "TIMEOUT" ? 504 : e.status >= 400 ? e.status : 502;
    return errorJson(status, e.code, e.message, e.requestId);
  }

  // 7. Cache invalidation after successful mutations
  if (upstream.ok && method !== "GET" && route.resource && route.resource !== "auth") {
    for (const tag of TAGS_TO_INVALIDATE[route.resource]) revalidateTag(tag, { expire: 0 });
  }

  // 8. Relay response
  const headers = new Headers({ "Cache-Control": "no-store" });
  for (const name of ["content-type", "x-request-id", "retry-after"]) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  const response = new NextResponse(upstream.status === 204 ? null : upstream.body, { status: upstream.status, headers });
  if (sessionChanged && session) response.cookies.set(SESSION_COOKIE, await sealSession(session), sessionCookieOptions(session));
  return response;
}

/** Every allowed method goes through the same handler (allowlist in lib/api/bff-policy.ts). */
export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;

import "server-only";

/**
 * Single-flight access-token refresh.
 *
 * Endpoint: `POST /api/v1/admin/auth/refresh`
 * API Doc Reference: FRONTEND_API_INTEGRATION.md §4 "POST /api/v1/admin/auth/refresh", §1.4.
 *
 * Input: the refresh JWT, sent as `Authorization: Bearer <refresh-token>` (NOT in the body).
 * Output: a new access token. The refresh token is not rotated, so the caller keeps it.
 * Errors:
 *  - 401 from the backend → throws `ApiError(SESSION_EXPIRED)`: caller must purge the session.
 *  - network/timeout/5xx → rethrown as-is: the session is NOT purged on transient failures.
 *
 * Execution flow:
 *  1. Look up an in-flight refresh for this refresh token in `inflight`.
 *  2. If one exists, await it (concurrent 401s share ONE backend call — no refresh storm,
 *     no multiple logouts).
 *  3. Otherwise call the backend, store the promise, and delete it once settled.
 *
 * Scope: the lock is per server instance. Across serverless instances two refreshes may run
 * in parallel, which is harmless because the backend does not rotate/revoke refresh tokens.
 */
import { getApiOrigin } from "@/lib/api/config.server";
import { API_PREFIX } from "@/lib/api/constants";
import { ApiError } from "@/lib/api/errors";
import { fetchWithTimeout, parseResponse } from "@/lib/api/http";
import type { AccessTokenResponse } from "@/types/api";
import { withAccessToken, type AdminSession } from "./session";

const inflight = new Map<string, Promise<string>>();

async function callRefresh(refreshToken: string): Promise<string> {
  try {
    const res = await fetchWithTimeout(
      `${getApiOrigin()}${API_PREFIX}/admin/auth/refresh`,
      {
        method: "POST",
        headers: { Accept: "application/json", Authorization: `Bearer ${refreshToken}` },
        cache: "no-store",
      },
      { timeoutMs: 10_000 }
    );
    const data = await parseResponse<AccessTokenResponse>(res);
    if (!data?.access_token) throw new ApiError({ status: 502, code: "INTERNAL_ERROR", message: "Phản hồi làm mới phiên không hợp lệ." });
    return data.access_token;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      throw new ApiError({ status: 401, code: "SESSION_EXPIRED", message: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.", requestId: error.requestId });
    }
    throw error;
  }
}

/** Refresh the access token for `refreshToken`, de-duplicating concurrent calls. */
export function refreshAccessToken(refreshToken: string): Promise<string> {
  const existing = inflight.get(refreshToken);
  if (existing) return existing;
  const promise = callRefresh(refreshToken).finally(() => inflight.delete(refreshToken));
  inflight.set(refreshToken, promise);
  return promise;
}

/** Convenience: refresh and return the updated session object. */
export async function refreshSession(session: AdminSession): Promise<AdminSession> {
  return withAccessToken(session, await refreshAccessToken(session.refreshToken));
}

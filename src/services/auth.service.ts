/**
 * Admin auth endpoints (FRONTEND_API_INTEGRATION.md §4 "POST /api/v1/admin/auth/*").
 *
 * NOTE: `login` and `refresh` are executed server-side only (Server Action / token-refresh
 * module) because their responses contain raw JWTs that must never reach the browser.
 * The browser can only call `changePassword` and `loginHistory` through the BFF.
 */
import { API_PREFIX } from "@/lib/api/constants";
import type { ApiTransport } from "@/lib/api/http";
import type { ChangePasswordRequest, LoginHistoryEntry, LoginRequest, MessageResponse, TokenPair } from "@/types/api";

/** Admin auth endpoints bound to a transport (server or browser). */
export function createAuthService(t: ApiTransport) {
  return {
    /**
     * Endpoint & Method: `POST /api/v1/admin/auth/login` — "Đăng nhập admin" (Public).
     * Input: JSON `{ username, password }`.
     * Output: `200 TokenPair { access_token, refresh_token }` (no role/profile/expires_in).
     * Errors: 401 `INVALID_CREDENTIALS` (wrong credentials or inactive admin), 422, 429 (20 req/min/IP), 500.
     * Flow: validate with `loginSchema` → POST JSON without token → never retried (not idempotent,
     * counts towards the login rate limit) → caller seals tokens into the HttpOnly cookie.
     */
    login(body: LoginRequest, opts: { signal?: AbortSignal; userAgent?: string } = {}) {
      return t.request<TokenPair>({
        method: "POST",
        path: `${API_PREFIX}/admin/auth/login`,
        body,
        signal: opts.signal,
        cache: "no-store",
        // Relay the admin's real browser User-Agent (never invented) so login-history shows the device.
        headers: opts.userAgent ? { "User-Agent": opts.userAgent } : undefined,
      });
    },

    /**
     * Endpoint & Method: `POST /api/v1/admin/auth/change-password` — "Đổi mật khẩu admin" (Access JWT).
     * Input: JSON `{ current_password, new_password }` (new: 12–256 chars, lower+upper+digit+special).
     * Output: `200 { message }`. Existing tokens stay valid; no new token is issued.
     * Errors: 400 `CURRENT_PASSWORD_INCORRECT` | `NEW_PASSWORD_UNCHANGED`, 401 `AUTH_REQUIRED` |
     * `ADMIN_NOT_AVAILABLE`, 422, 500.
     * Flow: Zod `changePasswordSchema` → bearer injected by transport → refresh-on-401 → message.
     */
    changePassword(body: ChangePasswordRequest, signal?: AbortSignal) {
      return t.request<MessageResponse>({ method: "POST", path: `${API_PREFIX}/admin/auth/change-password`, body, signal, auth: true });
    },

    /**
     * Endpoint & Method: `GET /api/v1/admin/auth/login-history` — "Xem lịch sử đăng nhập" (Access JWT).
     * Input: none. Output: `200 LoginHistoryEntry[]` — 20 most recent successful logins, not paginated.
     * `location` may be an object, `"Unknow"` or `null`; `device` may be `null`.
     * Errors: 401, 500. Flow: bearer injected → no caching (authenticated) → array.
     */
    loginHistory(signal?: AbortSignal) {
      return t.request<LoginHistoryEntry[]>({ path: `${API_PREFIX}/admin/auth/login-history`, signal, auth: true });
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;

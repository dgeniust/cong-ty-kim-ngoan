/**
 * Admin auth endpoints (FRONTEND_API_INTEGRATION.md §4 "POST /api/v1/admin/auth/*").
 *
 * Every call is made by the browser, directly to the backend. `login` / `refresh` are implemented in
 * lib/auth/admin-auth.ts (which keeps the tokens); `changePassword` / `loginHistory` use the bearer token.
 */
import { API_PREFIX } from "@/lib/api/constants";
import type { ApiTransport } from "@/lib/api/http";
import type { ChangePasswordRequest, LoginHistoryEntry, MessageResponse } from "@/types/api";

/** Admin auth endpoints bound to a transport (server or browser). */
export function createAuthService(t: ApiTransport) {
  return {
    // `POST /api/v1/admin/auth/login` and `POST /api/v1/admin/auth/refresh` live in lib/auth/admin-auth.ts: they create and
    // renew the tokens this transport injects, so they cannot go through it (circular dependency). The browser sends
    // its own User-Agent; the website never sets or relays one.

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

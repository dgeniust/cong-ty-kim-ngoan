/**
 * Admin authentication — done entirely by the BACKEND, the website only keeps the tokens it receives.
 *
 * Backend endpoints used (Backend Phan Bon API, tag "auth"):
 *   POST /api/v1/admin/auth/login     { username, password } → { access_token, refresh_token }
 *   POST /api/v1/admin/auth/refresh   Authorization: Bearer <refresh> → { access_token } (refresh not rotated)
 *   (change-password and login-history are ordinary authenticated calls, see services/auth.service.ts)
 * The browser calls them DIRECTLY (the backend allows this site's origin via CORS). No website server,
 * no secret, no cookie, nothing stored server-side.
 *
 * Where the tokens live (chosen for the least exposure without a server):
 *   - access token (15 min)  → JavaScript memory only. Gone on reload; renewed from the refresh token.
 *   - refresh token (30 days) + username → `sessionStorage` of THIS tab. Closing the tab/browser logs out;
 *     other sites can never read it (same-origin rule); it is not sent automatically with any request
 *     (unlike a cookie), so classic CSRF is impossible.
 * Main residual risk: an XSS bug on this origin could read sessionStorage. Mitigations: React escaping,
 * DOMPurify/sanitize-html for rich text, strict security headers (next.config.ts), short access-token life.
 *
 * Flow:
 *   login()            → POST login → keep tokens → notify listeners.
 *   getAccessToken()   → memory token if it has > 30 s left, else ONE shared refresh call (single-flight).
 *   refresh 401        → refresh token expired/revoked → logout("expired") → listeners redirect to login.
 *   logout()           → forget tokens (the backend has no logout/revoke endpoint).
 */
import { ApiError } from "@/lib/api/errors";
import { API_PREFIX } from "@/lib/api/constants";
import { fetchWithTimeout, parseResponse } from "@/lib/api/http";
import { logger } from "@/lib/logger";
import type { AccessTokenResponse, TokenPair } from "@/types/api";

const log = logger("Đăng nhập");

/** Backend origin, inlined at build time from API_ORIGIN (next.config.ts). Public: it is just a URL. */
export const BROWSER_API_ORIGIN = (process.env.NEXT_PUBLIC_API_ORIGIN ?? "").replace(/\/+$/, "");

const RT_KEY = "kn.admin.refresh";
const USER_KEY = "kn.admin.user";
/** Renew the access token this many seconds before it expires. */
const SKEW_S = 30;

export type AuthStatus = "unknown" | "signed-in" | "signed-out";
export type LogoutReason = "manual" | "expired";

let access: { token: string; exp: number } | null = null;
let refreshing: Promise<string> | null = null;
let lastLogout: LogoutReason | null = null;
const listeners = new Set<() => void>();

/* ------------------------------------------------------------------ storage helpers */

function store(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null; // storage disabled (privacy mode) → login works for this page view only
  }
}
const readRefresh = () => store()?.getItem(RT_KEY) ?? null;

/** `exp` claim (seconds) of a JWT, read WITHOUT verifying it — only used to schedule renewals. */
function jwtExp(token: string): number | null {
  try {
    const part = token.split(".")[1];
    const json = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/")));
    return typeof json.exp === "number" ? json.exp : null;
  } catch {
    return null;
  }
}
const now = () => Math.floor(Date.now() / 1000);
const notify = () => listeners.forEach((l) => l());

/* ------------------------------------------------------------------ public API */

/** Subscribe to sign-in / sign-out changes (used by `useAdminAuth`). */
export function onAuthChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Current status from what this tab holds (no network). */
export function authStatus(): AuthStatus {
  if (typeof window === "undefined") return "unknown";
  const rt = readRefresh();
  if (!rt) return "signed-out";
  const exp = jwtExp(rt);
  return exp !== null && exp <= now() ? "signed-out" : "signed-in";
}

/** Username typed at login (display only — the backend token is the real identity). */
export const currentUsername = () => store()?.getItem(USER_KEY) ?? "";

/**
 * Why the last logout happened (the login page shows "Phiên đã hết hạn" for `expired`).
 * A refresh token whose `exp` has passed also counts as `expired` (the tab was left open too long).
 */
export function lastLogoutReason(): LogoutReason | null {
  if (lastLogout) return lastLogout;
  const rt = readRefresh();
  const exp = rt ? jwtExp(rt) : null;
  return exp !== null && exp <= now() ? "expired" : null;
}

/**
 * Log in against the backend.
 * Errors: `ApiError` 401 INVALID_CREDENTIALS, 422, 429 (20 req/min per IP — the backend now sees the
 * admin's real IP and browser, so login history is accurate), NETWORK_ERROR / TIMEOUT.
 */
export async function login(username: string, password: string): Promise<void> {
  if (!BROWSER_API_ORIGIN) throw new ApiError({ status: 0, code: "NETWORK_ERROR", message: "Website chưa được kết nối với hệ thống quản trị. Vui lòng báo bộ phận kỹ thuật." });
  const res = await fetchWithTimeout(
    `${BROWSER_API_ORIGIN}${API_PREFIX}/admin/auth/login`,
    { method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json" }, body: JSON.stringify({ username, password }), cache: "no-store", credentials: "omit" },
    { timeoutMs: 15_000 },
  );
  const tokens = await parseResponse<TokenPair>(res);
  if (!tokens?.access_token || !tokens?.refresh_token) throw new ApiError({ status: 502, code: "INTERNAL_ERROR", message: "Hệ thống đăng nhập phản hồi không hợp lệ. Vui lòng thử lại." });
  access = { token: tokens.access_token, exp: jwtExp(tokens.access_token) ?? now() + 900 };
  const s = store();
  s?.setItem(RT_KEY, tokens.refresh_token);
  s?.setItem(USER_KEY, username);
  lastLogout = null;
  log.success(`Đã đăng nhập với tài khoản "${username}"`);
  notify();
}

/** Forget the tokens of this tab. */
export function logout(reason: LogoutReason = "manual"): void {
  const had = !!readRefresh() || !!access;
  access = null;
  refreshing = null;
  const s = store();
  s?.removeItem(RT_KEY);
  s?.removeItem(USER_KEY);
  lastLogout = reason;
  if (had) {
    if (reason === "expired") log.warn("Phiên đăng nhập đã hết hạn – vui lòng đăng nhập lại");
    else log.info("Đã đăng xuất");
  }
  notify();
}

async function callRefresh(refreshToken: string): Promise<string> {
  try {
    const res = await fetchWithTimeout(
      `${BROWSER_API_ORIGIN}${API_PREFIX}/admin/auth/refresh`,
      { method: "POST", headers: { Accept: "application/json", Authorization: `Bearer ${refreshToken}` }, cache: "no-store", credentials: "omit" },
      { timeoutMs: 10_000 },
    );
    const data = await parseResponse<AccessTokenResponse>(res);
    if (!data?.access_token) throw new ApiError({ status: 502, code: "INTERNAL_ERROR", message: "Không gia hạn được phiên đăng nhập. Vui lòng thử lại." });
    access = { token: data.access_token, exp: jwtExp(data.access_token) ?? now() + 900 };
    log.debug("Đã gia hạn phiên đăng nhập");
    return data.access_token;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      logout("expired");
      throw new ApiError({ status: 401, code: "SESSION_EXPIRED", message: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.", requestId: error.requestId });
    }
    // network / 5xx: keep the session, the next call will try again
    throw error;
  }
}

/**
 * A valid access token for an admin call.
 * `force` = the backend just answered 401 with the current token → renew even if it looks valid.
 * Throws `SESSION_EXPIRED` when there is no session (caller / transport redirects to login).
 */
export async function getAccessToken(force = false): Promise<string> {
  if (!force && access && access.exp - SKEW_S > now()) return access.token;
  const rt = readRefresh();
  if (!rt) throw new ApiError({ status: 401, code: "SESSION_EXPIRED", message: "Bạn cần đăng nhập để tiếp tục." });
  refreshing ??= callRefresh(rt).finally(() => {
    refreshing = null;
  });
  return refreshing;
}

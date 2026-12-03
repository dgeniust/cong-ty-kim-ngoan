import "server-only";

/**
 * Server-side session helpers for Server Components, Server Actions and Route Handlers.
 *
 * Layered admin protection:
 *  1. `src/proxy.ts` blocks unauthenticated `/admin/*` requests before rendering.
 *  2. `requireAdminPage()` re-checks the decrypted session + ADMIN role inside the admin layout.
 *  3. `requireAdminSession()` is called by every Server Action / Route Handler that mutates data.
 *  4. The backend validates the bearer token on every admin endpoint.
 */
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/errors";
import type { AdminSessionInfo } from "@/types/api";
import { hasRole } from "./rbac";
import { isAccessTokenFresh, sealSession, SESSION_COOKIE, sessionCookieOptions, toSessionInfo, unsealSession, type AdminSession } from "./session";
import { refreshSession } from "./token-refresh";

/** Session as used across the app. `sub` (= backend username) is kept for the existing admin UI. */
export type Session = AdminSession & { sub: string };

/** Decrypt the session cookie of the current request (or `null`). */
export async function getSession(): Promise<Session | null> {
  const store = await cookies();
  const session = await unsealSession(store.get(SESSION_COOKIE)?.value);
  return session ? { ...session, sub: session.username } : null;
}

/** Non-secret session projection for UI (username, role, expiry). */
export async function getSessionInfo(): Promise<AdminSessionInfo | null> {
  const session = await getSession();
  return session ? toSessionInfo(session) : null;
}

/**
 * Persist the session cookie.
 *
 * Input: the session to store. Output: `true` when the cookie was written, `false` when the current
 * context cannot write cookies (a Server Component render – Next.js forbids it there; `proxy.ts`
 * keeps the cookie fresh for page renders instead).
 *
 * Throws when the session cannot be ENCRYPTED (e.g. `AUTH_SECRET` missing/too short in production).
 * That error is deliberately not swallowed: silently skipping the cookie would make a correct login
 * bounce straight back to the login page with no explanation.
 */
export async function persistSession(session: AdminSession): Promise<boolean> {
  const sealed = await sealSession(session);
  try {
    (await cookies()).set(SESSION_COOKIE, sealed, sessionCookieOptions(session));
    return true;
  } catch {
    return false;
  }
}

/** Delete the session cookie (logout / failed refresh). Best effort outside actions/handlers. */
export async function clearSession(): Promise<void> {
  try {
    (await cookies()).delete(SESSION_COOKIE);
  } catch {
    /* read-only context (Server Component render) */
  }
}

/** Throw `AUTH_REQUIRED` unless an ADMIN session exists. Use in Server Actions / Route Handlers. */
export async function requireAdminSession(): Promise<Session> {
  const session = await getSession();
  if (!session || !hasRole(session, "ADMIN")) {
    throw new ApiError({ status: 401, code: "AUTH_REQUIRED", message: "Bạn cần đăng nhập bằng tài khoản quản trị." });
  }
  return session;
}

/** Backwards-compatible name used by existing Server Actions and route handlers. */
export const requireAdmin = requireAdminSession;

/** Page guard: redirect to the login page unless an ADMIN session exists. */
export async function requireAdminPage(next = "/admin"): Promise<AdminSession> {
  const session = await getSession();
  if (!session || !hasRole(session, "ADMIN")) redirect(`/admin/login?next=${encodeURIComponent(next)}`);
  return session;
}

/**
 * Return a session whose access token is valid for at least the refresh skew,
 * refreshing (single-flight) and persisting it if needed.
 * Throws `SESSION_EXPIRED` (and clears the cookie) when the refresh token is rejected.
 */
export async function getFreshSession(force = false): Promise<AdminSession> {
  const session = await requireAdminSession();
  if (!force && isAccessTokenFresh(session)) return session;
  try {
    const refreshed = await refreshSession(session);
    await persistSession(refreshed);
    return refreshed;
  } catch (error) {
    if (error instanceof ApiError && error.code === "SESSION_EXPIRED") await clearSession();
    throw error;
  }
}

/**
 * Admin-session types shared between the BFF (Route Handlers / Server Actions / Proxy)
 * and the admin UI. These are FRONTEND types, not backend schemas: the backend has no
 * profile/role endpoint (§1.4), so the BFF derives the session from a successful login.
 */

/** Roles understood by the frontend RBAC layer. The backend only issues tokens to admins. */
export type AdminRole = "ADMIN";

/** Public (non-secret) view of the admin session, safe to pass to Client Components. */
export interface AdminSessionInfo {
  username: string;
  role: AdminRole;
  /** Unix epoch seconds when the refresh token (and thus the session) expires. */
  expiresAt: number;
}

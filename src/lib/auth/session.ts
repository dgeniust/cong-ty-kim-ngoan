/**
 * Encrypted admin session cookie (BFF pattern).
 *
 * API Doc Reference: FRONTEND_API_INTEGRATION.md §1.4 "JWT và CORS".
 *
 * The backend issues an access JWT (~15 min) and a refresh JWT (~30 days) and has no cookie
 * session of its own. We never expose these tokens to JavaScript (no localStorage /
 * sessionStorage). Instead both tokens are sealed into ONE cookie that is:
 *  - encrypted + authenticated with JWE `dir` / `A256GCM` (key derived from `AUTH_SECRET`),
 *    so the tokens are unreadable even if the cookie value leaks and cannot be forged,
 *  - `HttpOnly; Secure; SameSite=Strict; Path=/`, expiring with the refresh token.
 *
 * This module is runtime-agnostic (Web Crypto + jose) so it works in `proxy.ts`, Route
 * Handlers, Server Actions and Server Components. It must never be imported by client code.
 */
import { EncryptJWT, jwtDecrypt } from "jose";
import { authEnv } from "@/lib/env";
import type { AdminRole, AdminSessionInfo } from "@/types/api";

export const SESSION_COOKIE = "kn_session";

/** Seconds before access-token expiry at which we proactively refresh. */
export const ACCESS_TOKEN_REFRESH_SKEW = 60;

/** Fallback lifetimes when a backend JWT carries no `exp` claim (backend defaults, §1.4). */
const DEFAULT_ACCESS_TTL = 900;
const DEFAULT_REFRESH_TTL = 2_592_000;

export interface AdminSession {
  username: string;
  /** The backend only authenticates admins, so a valid login always yields ADMIN (§1.4). */
  role: AdminRole;
  accessToken: string;
  refreshToken: string;
  /** Unix seconds. */
  accessExp: number;
  /** Unix seconds — the session itself ends here. */
  refreshExp: number;
}

const nowSeconds = () => Math.floor(Date.now() / 1000);

let cachedKey: Promise<Uint8Array> | null = null;

/** Derive a 256-bit key from AUTH_SECRET (SHA-256). Fails closed in production. */
function getKey(): Promise<Uint8Array> {
  if (cachedKey) return cachedKey;
  // authEnv() validates AUTH_SECRET (>= 32 chars) and fails closed in production.
  const material = new TextEncoder().encode(authEnv().AUTH_SECRET);
  cachedKey = crypto.subtle.digest("SHA-256", material).then((buf) => new Uint8Array(buf));
  return cachedKey;
}

/**
 * Read the `exp` claim of a backend JWT WITHOUT verifying its signature.
 * Safe because: (1) the token came from the backend over TLS and is stored encrypted,
 * (2) the backend re-verifies every token it receives. We only use `exp` for scheduling.
 */
export function decodeJwtExp(jwt: string): number | null {
  try {
    const part = jwt.split(".")[1];
    if (!part) return null;
    const json = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=")));
    return typeof json.exp === "number" ? json.exp : null;
  } catch {
    return null;
  }
}

/** Build a session from a fresh login response. */
export function createSession(username: string, accessToken: string, refreshToken: string): AdminSession {
  const now = nowSeconds();
  return {
    username,
    role: "ADMIN",
    accessToken,
    refreshToken,
    accessExp: decodeJwtExp(accessToken) ?? now + DEFAULT_ACCESS_TTL,
    refreshExp: decodeJwtExp(refreshToken) ?? now + DEFAULT_REFRESH_TTL,
  };
}

/** Return a copy of the session with a newly refreshed access token (refresh token is kept, §1.4). */
export function withAccessToken(session: AdminSession, accessToken: string): AdminSession {
  return { ...session, accessToken, accessExp: decodeJwtExp(accessToken) ?? nowSeconds() + DEFAULT_ACCESS_TTL };
}

/** `true` while the access token is valid for at least `skew` more seconds. */
export function isAccessTokenFresh(session: AdminSession, skew = ACCESS_TOKEN_REFRESH_SKEW): boolean {
  return session.accessExp - skew > nowSeconds();
}

/** `true` while the refresh token – and therefore the whole session – has not expired. */
export function isSessionAlive(session: AdminSession): boolean {
  return session.refreshExp > nowSeconds();
}

/** Encrypt the session into a compact JWE string. */
export async function sealSession(session: AdminSession): Promise<string> {
  return new EncryptJWT({ ...session })
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setIssuedAt()
    .setExpirationTime(session.refreshExp)
    .encrypt(await getKey());
}

/**
 * Decrypt and validate a session cookie. Returns `null` when missing, tampered,
 * structurally invalid, of the wrong role, or expired.
 */
export async function unsealSession(token: string | undefined | null): Promise<AdminSession | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtDecrypt(token, await getKey());
    const s = payload as unknown as Partial<AdminSession>;
    if (
      typeof s.username !== "string" ||
      s.role !== "ADMIN" ||
      typeof s.accessToken !== "string" ||
      typeof s.refreshToken !== "string" ||
      typeof s.accessExp !== "number" ||
      typeof s.refreshExp !== "number"
    ) {
      return null;
    }
    // Project only known fields (drop JWT claims such as iat/exp).
    const session: AdminSession = {
      username: s.username,
      role: s.role,
      accessToken: s.accessToken,
      refreshToken: s.refreshToken,
      accessExp: s.accessExp,
      refreshExp: s.refreshExp,
    };
    return isSessionAlive(session) ? session : null;
  } catch {
    return null;
  }
}

/** Cookie attributes. `SameSite=Strict` blocks the cookie on every cross-site request (CSRF). */
export function sessionCookieOptions(session: Pick<AdminSession, "refreshExp">) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/",
    expires: new Date(session.refreshExp * 1000),
  };
}

/** Non-secret projection that may be passed to Client Components. */
export function toSessionInfo(session: AdminSession): AdminSessionInfo {
  return { username: session.username, role: session.role, expiresAt: session.refreshExp };
}

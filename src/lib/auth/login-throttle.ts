import "server-only";

/**
 * Per-client throttle for failed admin logins (defence in depth in front of the backend limiter).
 *
 * Why it exists: every login reaches the backend from THIS server, so the backend's
 * "20 login requests / minute / IP" limit (FRONTEND_API_INTEGRATION.md §1.7) is shared by every
 * visitor. Without a limit here, one client guessing passwords would exhaust that shared budget and
 * lock the real admins out. This module limits each client separately before the backend is called.
 *
 * Policy: at most `MAX_FAILURES` failed attempts per client within `WINDOW_MS`. A successful login
 * clears the client's record. Records expire on their own, and the map is pruned so it cannot grow
 * without bound.
 *
 * Scope: in-memory, per server instance (no shared store). On serverless hosting each instance keeps
 * its own counters, so this is best effort. The backend limiter remains the hard limit.
 *
 * Usage (see `loginAction`):
 *   const key = clientKey(await headers());
 *   const wait = loginRetryAfter(key);       // seconds to wait, or 0 when allowed
 *   …call the backend…
 *   ok ? clearLoginFailures(key) : recordLoginFailure(key);
 */

const MAX_FAILURES = 5;
const WINDOW_MS = 10 * 60 * 1000;
/** Upper bound on tracked clients; the oldest records are evicted first. */
const MAX_TRACKED = 5_000;

type Entry = { failures: number; windowStart: number };
const entries = new Map<string, Entry>();

/**
 * Identify the client from proxy headers.
 *
 * Input: the request headers. Output: the first `X-Forwarded-For` address (the original client, as
 * set by the hosting proxy, e.g. Vercel), else `X-Real-IP`, else `"unknown"` (all such clients then
 * share one bucket, which fails safe).
 */
export function clientKey(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("x-real-ip")?.trim() || "unknown";
}

/** Live record for `key`, or `undefined` when there is none or its window has passed. */
function current(key: string, now: number): Entry | undefined {
  const entry = entries.get(key);
  if (entry && now - entry.windowStart >= WINDOW_MS) {
    entries.delete(key);
    return undefined;
  }
  return entry;
}

/**
 * Whether `key` may try to log in now.
 *
 * Output: `0` when allowed, otherwise the number of seconds until the window resets.
 */
export function loginRetryAfter(key: string, now = Date.now()): number {
  const entry = current(key, now);
  if (!entry || entry.failures < MAX_FAILURES) return 0;
  return Math.ceil((entry.windowStart + WINDOW_MS - now) / 1000);
}

/** Count one failed attempt (wrong credentials) for `key`. */
export function recordLoginFailure(key: string, now = Date.now()): void {
  const entry = current(key, now);
  if (entry) {
    entry.failures += 1;
    return;
  }
  if (entries.size >= MAX_TRACKED) {
    // Maps iterate in insertion order: drop the oldest record.
    const oldest = entries.keys().next().value;
    if (oldest !== undefined) entries.delete(oldest);
  }
  entries.set(key, { failures: 1, windowStart: now });
}

/** Forget `key` after a successful login. */
export function clearLoginFailures(key: string): void {
  entries.delete(key);
}

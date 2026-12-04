import "server-only";

/**
 * Per-visitor throttle for the public contact form (defence in depth in front of the backend limiter).
 *
 * Why: every submission reaches the backend from THIS server, so the backend limit
 * "5 requests / minute / IP" would otherwise be shared by ALL visitors — one spammer could block
 * real customers. Each visitor gets its own budget here: at most `MAX_PER_WINDOW` sends per
 * `WINDOW_MS`. In-memory and per server instance (best effort on serverless); the backend stays the
 * hard limit.
 */

const MAX_PER_WINDOW = 3;
const WINDOW_MS = 10 * 60 * 1000;
const MAX_TRACKED = 5_000;

type Entry = { count: number; windowStart: number };
const entries = new Map<string, Entry>();

/**
 * Reserve one send for `key`.
 * Output: `0` when allowed (the send is counted), otherwise the seconds to wait.
 */
export function takeContactSlot(key: string, now = Date.now()): number {
  let entry = entries.get(key);
  if (entry && now - entry.windowStart >= WINDOW_MS) {
    entries.delete(key);
    entry = undefined;
  }
  if (entry) {
    if (entry.count >= MAX_PER_WINDOW) return Math.ceil((entry.windowStart + WINDOW_MS - now) / 1000);
    entry.count += 1;
    return 0;
  }
  if (entries.size >= MAX_TRACKED) {
    const oldest = entries.keys().next().value;
    if (oldest !== undefined) entries.delete(oldest);
  }
  entries.set(key, { count: 1, windowStart: now });
  return 0;
}

/** Give the slot back when the send failed for a reason that is not the visitor's fault (network, 5xx). */
export function releaseContactSlot(key: string): void {
  const entry = entries.get(key);
  if (entry && entry.count > 0) entry.count -= 1;
}

/**
 * Controlled retry for idempotent requests.
 *
 * Policy (FRONTEND_API_INTEGRATION.md §1.7, §5.5):
 * - Only `GET` requests are retried; mutations are NEVER retried automatically.
 * - Only transient failures are retried: network errors, timeouts and 502/503/504.
 * - 429 is NOT retried in a loop (the backend rate limit is per endpoint/IP).
 * - Exponential backoff with jitter, aborted immediately when the caller's signal aborts.
 */
import { ApiError, isApiError } from "./errors";

export interface RetryOptions {
  /** Extra attempts after the first one. Default 2. */
  retries?: number;
  /** Base delay in ms (doubled on each attempt). Default 300. */
  baseDelayMs?: number;
  signal?: AbortSignal;
}

const RETRYABLE_STATUS = new Set([502, 503, 504]);

/** Whether an error is worth retrying for an idempotent request. */
export function isRetryableError(error: unknown): boolean {
  if (!isApiError(error)) return false;
  if (error.code === "ABORTED") return false;
  if (error.status === 0) return error.code === "NETWORK_ERROR" || error.code === "TIMEOUT";
  return RETRYABLE_STATUS.has(error.status);
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new ApiError({ status: 0, code: "ABORTED", message: "Yêu cầu đã bị huỷ." }));
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    function onAbort() {
      clearTimeout(timer);
      reject(new ApiError({ status: 0, code: "ABORTED", message: "Yêu cầu đã bị huỷ." }));
    }
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Run `task` and retry it on transient failures.
 *
 * Execution flow: attempt → on retryable error wait `base * 2^n + jitter` → re-attempt,
 * up to `retries` extra times → rethrow the last error.
 */
export async function withRetry<T>(task: (attempt: number) => Promise<T>, opts: RetryOptions = {}): Promise<T> {
  const retries = opts.retries ?? 2;
  const base = opts.baseDelayMs ?? 300;
  let attempt = 0;
  for (;;) {
    try {
      return await task(attempt);
    } catch (error) {
      if (attempt >= retries || !isRetryableError(error)) throw error;
      const delay = base * 2 ** attempt + Math.floor(Math.random() * base);
      attempt += 1;
      await sleep(delay, opts.signal);
    }
  }
}

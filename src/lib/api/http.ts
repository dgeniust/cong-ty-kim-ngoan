/**
 * Core HTTP primitives shared by every transport (server: public reads; browser: direct backend calls).
 *
 * API Doc Reference: FRONTEND_API_INTEGRATION.md §7.1 "Client chung".
 *
 * Responsibilities:
 * - serialize query strings (dropping `undefined`/`null` — never send "null"/"undefined"),
 * - choose JSON vs. multipart body (never set Content-Type for FormData — the browser/undici
 *   must add the boundary),
 * - enforce a timeout and honour the caller's AbortSignal,
 * - parse 204 / JSON / text responses and normalize failures into `ApiError`.
 */
import { DEFAULT_TIMEOUT_MS } from "./constants";
import { errorFromResponse, normalizeError } from "./errors";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
export type QueryValue = string | number | boolean | null | undefined;
export type QueryParams = Record<string, QueryValue>;

/** Next.js data-cache hints. Ignored by the browser transport. */
export interface CacheHints {
  /** Seconds, or `false` to cache indefinitely until a tag is revalidated. */
  revalidate?: number | false;
  tags?: string[];
}

/** Transport-agnostic description of one backend call. */
export interface ApiRequest {
  method?: HttpMethod;
  /** Full backend path INCLUDING `/api/v1` (e.g. `/api/v1/products`), or `/health`. */
  path: string;
  query?: QueryParams;
  /** Plain object → JSON; `FormData` → multipart. */
  body?: unknown;
  signal?: AbortSignal;
  /** `true` when the endpoint needs the admin access token. */
  auth?: boolean;
  /** Server-side caching. `"no-store"` disables the Next.js data cache. */
  cache?: CacheHints | "no-store";
  /** Override the default retry policy (GET only). `false` disables retries. */
  retry?: boolean | number;
  timeoutMs?: number;
  /** Extra request headers (server transport only, e.g. relaying the browser User-Agent on login). */
  headers?: Record<string, string>;
}

/** Anything able to execute an {@link ApiRequest}. Services depend only on this interface. */
export interface ApiTransport {
  request<T>(req: ApiRequest): Promise<T>;
}

/** Append query params, skipping empty values, using `URLSearchParams` encoding. */
export function buildUrl(base: string, path: string, query?: QueryParams): string {
  const url = `${base}${path}`;
  if (!query) return url;
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    sp.set(key, String(value));
  }
  const qs = sp.toString();
  return qs ? `${url}?${qs}` : url;
}

/** Encode a path segment (slugs, ids) — §1.1 "slug trong path dùng encodeURIComponent". */
export const seg = (value: string | number) => encodeURIComponent(String(value));

/** `true` for a `FormData` body (multipart – its Content-Type must be left to fetch). */
export function isFormData(body: unknown): body is FormData {
  return typeof FormData !== "undefined" && body instanceof FormData;
}

/** Build headers + body for fetch. JSON gets a Content-Type; FormData must not. */
export function encodeBody(body: unknown, headers: Headers): BodyInit | undefined {
  if (body === undefined) return undefined;
  if (isFormData(body)) return body;
  headers.set("Content-Type", "application/json");
  return JSON.stringify(body);
}

/**
 * Parse a fetch Response.
 * - 204 → `undefined` (never call `.json()` on an empty body, §4 DELETE)
 * - JSON content-type → parsed JSON, otherwise text
 * - non-2xx → throws a normalized `ApiError` carrying `X-Request-ID`.
 */
export async function parseResponse<T>(response: Response): Promise<T> {
  if (response.status === 204 || response.status === 205) return undefined as T;
  const contentType = response.headers.get("content-type") ?? "";
  let payload: unknown;
  try {
    payload = contentType.includes("json") ? await response.json() : await response.text();
  } catch {
    payload = undefined;
  }
  if (!response.ok) throw errorFromResponse(response.status, payload, response.headers.get("x-request-id"));
  return payload as T;
}

/**
 * `fetch` with timeout + caller abort combined into one signal.
 * Distinguishes "our timeout fired" (→ TIMEOUT) from "caller aborted" (→ ABORTED).
 */
export async function fetchWithTimeout(
  input: string,
  init: RequestInit & { next?: CacheHints },
  opts: { timeoutMs?: number; signal?: AbortSignal } = {}
): Promise<Response> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, opts.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const onAbort = () => controller.abort();
  if (opts.signal?.aborted) controller.abort();
  opts.signal?.addEventListener("abort", onAbort, { once: true });
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } catch (error) {
    throw normalizeError(error, { timedOut });
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener("abort", onAbort);
  }
}

/** Whether a request may be retried automatically (idempotent GET only). */
export function retryBudget(req: ApiRequest): number {
  if ((req.method ?? "GET") !== "GET" || req.retry === false) return 0;
  if (typeof req.retry === "number") return Math.max(0, req.retry);
  return 2;
}

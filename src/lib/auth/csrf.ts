/**
 * CSRF protection for state-changing BFF requests.
 *
 * Defence in depth on top of `SameSite=Strict` session cookies:
 *  1. The browser client must send the custom header `x-kn-csrf: 1`. A cross-site page cannot
 *     add custom headers without a CORS preflight, which our BFF never approves.
 *  2. When the browser sends `Origin` (always for POST/PUT/DELETE) or `Sec-Fetch-Site`, they
 *     must indicate a same-origin request.
 */
import { CSRF_HEADER, CSRF_HEADER_VALUE } from "@/lib/api/constants";

/**
 * Input: the incoming BFF request. Output: `true` when it may proceed.
 * Rejects when the `x-kn-csrf` header is missing, when `Sec-Fetch-Site` is not `same-origin`,
 * or when `Origin` names another host than this site.
 */
export function verifyCsrf(request: Request): boolean {
  if (request.headers.get(CSRF_HEADER) !== CSRF_HEADER_VALUE) return false;

  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin") return false;

  const origin = request.headers.get("origin");
  if (origin) {
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    try {
      if (!host || new URL(origin).host !== host) return false;
    } catch {
      return false;
    }
  }
  return true;
}

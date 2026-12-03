/**
 * Edge-level admin protection (Next.js 16 renamed `middleware.ts` → `proxy.ts`).
 *
 * Layer 1 of the multi-layer admin guard. Runs before any `/admin/*` page or `/api/admin/*`
 * route renders:
 *  1. `/admin/login` → if an ADMIN session already exists, bounce to `/admin`; otherwise allow.
 *  2. Decrypt the session cookie (JWE, tamper-proof). Missing/invalid/expired/non-ADMIN →
 *     redirect to `/admin/login?next=…` (pages) or `401` JSON (API), and delete the bad cookie.
 *  3. If the access token is about to expire, refresh it ONCE here (single-flight) and forward the
 *     updated cookie both to the downstream render (request header) and to the browser
 *     (Set-Cookie). Server Components can't write cookies, so this keeps page renders fresh.
 *  4. Refresh rejected by the backend → purge session and redirect to login.
 *     Transient refresh failures fall through (the server transport retries the refresh).
 *
 * Layer 2 is `requireAdminPage()` in the admin layout; layer 3 is the backend itself.
 * `/api/bff/*` performs its own equivalent checks so it can answer JSON with CSRF validation.
 */
import { NextResponse, type NextRequest } from "next/server";
import { hasRole } from "@/lib/auth/rbac";
import { isAccessTokenFresh, sealSession, SESSION_COOKIE, sessionCookieOptions, unsealSession } from "@/lib/auth/session";
import { refreshSession } from "@/lib/auth/token-refresh";

function deny(req: NextRequest, reason: "required" | "expired") {
  const { pathname, search } = req.nextUrl;
  const res = pathname.startsWith("/api/")
    ? NextResponse.json({ message: "Bạn cần đăng nhập bằng tài khoản quản trị.", error_code: "AUTH_REQUIRED", request_id: null }, { status: 401 })
    : (() => {
        const url = req.nextUrl.clone();
        url.pathname = "/admin/login";
        url.search = "";
        url.searchParams.set("next", pathname + search);
        if (reason === "expired") url.searchParams.set("reason", "expired");
        return NextResponse.redirect(url);
      })();
  if (req.cookies.has(SESSION_COOKIE)) res.cookies.delete(SESSION_COOKIE);
  return res;
}

/** Runs for `/admin/*` and `/api/admin/*` (see `config.matcher`); steps described at the top of the file. */
export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const raw = req.cookies.get(SESSION_COOKIE)?.value;
  const session = await unsealSession(raw);

  if (pathname === "/admin/login" || pathname.startsWith("/admin/login/")) {
    if (session && hasRole(session, "ADMIN")) return NextResponse.redirect(new URL("/admin", req.url));
    return NextResponse.next();
  }

  if (!session || !hasRole(session, "ADMIN")) return deny(req, raw ? "expired" : "required");

  if (isAccessTokenFresh(session)) return NextResponse.next();

  try {
    const refreshed = await refreshSession(session);
    const sealed = await sealSession(refreshed);
    // Make the fresh cookie visible to this very request's Server Components…
    req.cookies.set(SESSION_COOKIE, sealed);
    const requestHeaders = new Headers(req.headers);
    requestHeaders.set("cookie", req.cookies.toString());
    const res = NextResponse.next({ request: { headers: requestHeaders } });
    // …and persist it in the browser.
    res.cookies.set(SESSION_COOKIE, sealed, sessionCookieOptions(refreshed));
    return res;
  } catch (error) {
    if (error instanceof Error && "code" in error && (error as { code: string }).code === "SESSION_EXPIRED") return deny(req, "expired");
    return NextResponse.next();
  }
}

export const config = { matcher: ["/admin/:path*", "/api/admin/:path*"] };

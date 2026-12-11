import { NextResponse, type NextRequest } from "next/server";
import { SITE_HOST, SITE_URL } from "@/lib/site";

/**
 * Host-based routing between the public website and the admin (Next 16 "proxy", formerly middleware).
 *
 * - kimngoan.com/admin…        → 308 to admin.kimngoan.com/…  (the admin lives on its own subdomain)
 * - admin.kimngoan.com/…       → served by the /admin routes (rewrite: /san-pham/phanbon → /admin/san-pham/phanbon);
 *                                 /admin/… paths (links inside the admin) are served as they are
 * - admin.kimngoan.com/phanbon… (public pages opened from the admin) → 307 to the same page on kimngoan.com
 * - admin host responses carry `X-Robots-Tag: noindex` (the admin must never be indexed)
 * - any other host (localhost, *.vercel.app previews) is left untouched, so development and previews keep /admin.
 *
 * Admin host: ADMIN_HOST, default `admin.<site host>`. The backend CORS already allows https://admin.kimngoan.com.
 */
const MAIN_HOSTS = new Set([SITE_HOST, `www.${SITE_HOST}`]);
const ADMIN_HOST = (process.env.ADMIN_HOST || `admin.${SITE_HOST}`).toLowerCase();

/** Public pages: opened from the admin host, they go to the main domain. */
const PUBLIC_PAGE = /^\/(phanbon|lopxe|satthep|tin-tuc|chinh-sach-bao-mat|dieu-khoan-su-dung)(\/|$)/;
/** Served as-is on every host: framework assets, APIs, media/image routes, metadata files, any file with an extension. */
const PASS_THROUGH = /^\/(_next|api|media|anh-noi-dung|monitoring)(\/|$)|\.[a-z0-9]+$/i;

const hostOf = (req: NextRequest) => (req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "").split(":")[0].toLowerCase();

export function proxy(req: NextRequest) {
  const host = hostOf(req);
  const { pathname, search } = req.nextUrl;

  if (MAIN_HOSTS.has(host)) {
    if (pathname === "/admin" || pathname.startsWith("/admin/")) {
      const rest = pathname.slice("/admin".length) || "/";
      return NextResponse.redirect(`https://${ADMIN_HOST}${rest}${search}`, 308);
    }
    return NextResponse.next();
  }

  if (host !== ADMIN_HOST) return NextResponse.next();

  if (PASS_THROUGH.test(pathname)) return noindex(NextResponse.next());
  if (PUBLIC_PAGE.test(pathname)) return NextResponse.redirect(`${SITE_URL}${pathname}${search}`, 307);
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return noindex(NextResponse.next());

  const url = req.nextUrl.clone();
  url.pathname = pathname === "/" ? "/admin" : `/admin${pathname}`;
  return noindex(NextResponse.rewrite(url));
}

function noindex(res: NextResponse) {
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  return res;
}

export const config = {
  // skip static build assets and the image optimizer (they never need host routing)
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};

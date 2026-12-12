/**
 * Host-based routing between the public website and the admin, as STATIC rules (next.config.ts redirects /
 * rewrites / headers with a `host` condition). It used to be a Next.js proxy (src/proxy.ts, removed 12/2026).
 *
 * Why static rules: on Vercel a proxy is Routing Middleware – a Node.js function that runs BEFORE the CDN cache on
 * every matched request. With the proxy matching every path, each page view and each link prefetch of
 * kimngoan.com (even fully cached static pages) first went to the function region (iad1, USA) and back: about
 * 0.25–0.5 s more per navigation from Vietnam, plus cold starts. Static rules are applied by the CDN itself.
 *
 *   kimngoan.com/admin…                → 308 https://admin.kimngoan.com/…  (the admin lives on its own subdomain)
 *   admin.kimngoan.com/phanbon…        → 307 same page on kimngoan.com (public pages opened from the admin)
 *   admin.kimngoan.com/admin/…         → served as is (links inside the admin)
 *   admin.kimngoan.com/x               → rewritten to /admin/x (except framework files, APIs, media and files)
 *   admin.kimngoan.com (every answer)  → X-Robots-Tag: noindex; pages also Cache-Control: no-store
 *   any other host (localhost, *.vercel.app previews) → untouched, so development and previews keep /admin.
 *
 * Admin host: ADMIN_HOST, default `admin.<site host>`. Read at BUILD time (next.config.ts): change it → redeploy.
 * Browser side: hooks/use-admin-pathname.ts turns the prefix-less admin URLs back into `/admin/…`.
 */
type Has = { type: "host"; value: string };
type Redirect = { source: string; destination: string; permanent: boolean; has?: Has[] };
type Rewrite = { source: string; destination: string; has?: Has[] };
type Header = { source: string; has?: Has[]; headers: { key: string; value: string }[] };

/** Public sections: opened on the admin host they go to the main domain. */
export const PUBLIC_SECTIONS = ["phanbon", "lopxe", "satthep", "tin-tuc", "chinh-sach-bao-mat", "dieu-khoan-su-dung"] as const;

/** Paths served as they are on the admin host: the admin itself, framework files, APIs, media/image routes. */
const PASS = "admin(?:/|$)|_next/|api/|media/|anh-noi-dung/|monitoring(?:/|$)";
/** Admin-host page paths to prefix with /admin: not a pass-through path and no file extension (no dot). */
const ADMIN_PAGE = `/:path((?!${PASS})[^.]*)`;

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function hostRouting(siteUrl: string, adminHostEnv?: string) {
  const site = new URL(siteUrl);
  const mainHost = site.hostname.replace(/^www\./, "").toLowerCase();
  const adminHost = (adminHostEnv?.trim() || `admin.${mainHost}`).toLowerCase();
  const onMain: Has[] = [{ type: "host", value: `(?:www\\.)?${escape(mainHost)}` }];
  const onAdmin: Has[] = [{ type: "host", value: escape(adminHost) }];
  const sections = PUBLIC_SECTIONS.join("|");

  const redirects: Redirect[] = [
    { source: "/admin", has: onMain, destination: `https://${adminHost}/`, permanent: true },
    { source: "/admin/:path*", has: onMain, destination: `https://${adminHost}/:path*`, permanent: true },
    { source: `/:section(${sections})`, has: onAdmin, destination: `${site.origin}/:section`, permanent: false },
    { source: `/:section(${sections})/:rest*`, has: onAdmin, destination: `${site.origin}/:section/:rest*`, permanent: false },
  ];

  // beforeFiles: "/" exists as a page (the hub home), so the admin rewrite must win over the file system
  const rewrites: Rewrite[] = [
    { source: "/", has: onAdmin, destination: "/admin" },
    { source: ADMIN_PAGE, has: onAdmin, destination: "/admin/:path" },
  ];

  const headers: Header[] = [
    { source: "/:path*", has: onAdmin, headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
    { source: "/", has: onAdmin, headers: [{ key: "Cache-Control", value: "no-store" }] },
    { source: ADMIN_PAGE, has: onAdmin, headers: [{ key: "Cache-Control", value: "no-store" }] },
  ];

  return { mainHost, adminHost, redirects, rewrites, headers };
}

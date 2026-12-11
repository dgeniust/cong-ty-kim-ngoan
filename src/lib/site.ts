/** Last-resort domain in production (localhost must never leak to Google). */
const PRODUCTION_FALLBACK = "https://kimngoan.com";

/**
 * Public origin of the website, used for metadataBase, canonical URLs, og:url/og:image, sitemap, robots and JSON-LD.
 * Order: NEXT_PUBLIC_SITE_URL (set it on Vercel to the domain registered in Google Search Console)
 *   → https://kimngoan.com in production builds, http://localhost:3000 in development.
 *
 * `VERCEL_PROJECT_PRODUCTION_URL` is deliberately NOT used: on this project it is the *.vercel.app address, so
 * canonical links, the sitemap and the share images pointed to cong-ty-kim-ngoan.vercel.app instead of the real
 * domain (share cards then fetched images through another host and some apps showed a bare logo card).
 */
const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
/**
 * A *.vercel.app value in a production build is a configuration mistake (Search Console, canonical links and share
 * cards must use the company domain): it is ignored in favour of kimngoan.com. Previews keep working because
 * they do not set NEXT_PUBLIC_SITE_URL (or set it to their own domain, which is not *.vercel.app on production).
 */
const usable = configured && !(process.env.VERCEL_ENV === "production" && /\.vercel\.app\/?$/i.test(configured)) ? configured : "";
export const SITE_URL = (usable || (process.env.NODE_ENV === "production" ? PRODUCTION_FALLBACK : "http://localhost:3000")).replace(/\/$/, "");
/**
 * Public home page for links from the admin: absolute in production (on admin.kimngoan.com "/" is the admin
 * overview), "/" in development.
 */
export const PUBLIC_HOME = process.env.NODE_ENV === "production" ? `${SITE_URL}/` : "/";
/** Display host, e.g. kimngoan.com */
export const SITE_HOST = new URL(SITE_URL).host.replace(/^www\./, "");

/** Absolute URL on this site (`/x` → `https://domain/x`); absolute input is returned unchanged. */
export const absoluteUrl = (path = "/") =>
  /^https?:\/\//.test(path) ? path : `${SITE_URL}${path.startsWith("/") ? "" : "/"}${path}`;

/** The fertilizer site lives under /phanbon (see src/lib/verticals.ts). */
const PHANBON_BASE = "/phanbon";
const PHANBON_ROUTES = /^\/(san-pham|danh-muc|dich-vu|tin-tuc|lien-he|tim-kiem)(\/|\?|#|$)/;

/**
 * Links saved in the fertilizer-site CMS:
 *  - "#san-pham"  -> "/phanbon#san-pham" (anchors only exist on the site's home page)
 *  - "/san-pham"  -> "/phanbon/san-pham" (old links from before the sites were split)
 *  - "/"          -> "/phanbon"
 */
export const resolveHref = (href: string) => {
  if (href.startsWith("#")) return `${PHANBON_BASE}${href}`;
  if (href === "/") return PHANBON_BASE;
  if (PHANBON_ROUTES.test(href)) return `${PHANBON_BASE}${href}`;
  return href;
};

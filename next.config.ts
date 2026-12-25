import { GOOGLE_TAG_CONNECT_HOSTS } from "./src/lib/analytics";
import type { NextConfig } from "next";
import { PUBLIC_IMAGE_HOSTS } from "./src/lib/image-hosts";
import { resolveApiOrigin } from "./src/lib/api-origin";
import { hostRouting } from "./src/lib/host-routing";
import { SITE_URL } from "./src/lib/site";

const IS_PROD = process.env.NODE_ENV === "production";
/** Backend origin: one variable (API_ORIGIN) for the server and, inlined below, for the browser. */
const API_ORIGIN = resolveApiOrigin(process.env.API_ORIGIN);
/** kimngoan.com ↔ admin.kimngoan.com routing as static CDN rules (no proxy function on every request). */
const HOSTS = hostRouting(SITE_URL, process.env.ADMIN_HOST);

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  {
    // Baseline CSP that cannot break rendering: no plugins, no <base> hijacking, forms only post to
    // this site, and only this site may frame the pages (clickjacking). A strict script-src needs
    // per-request nonces for Next.js inline scripts and is left as a follow-up.
    key: "Content-Security-Policy",
    // upgrade-insecure-requests only in production: on http://localhost it would break every asset.
    // connect-src (production): scripts may only talk to this site and the backend — even an injected
    // script could not send the admin's token anywhere else. vercel.live = Vercel preview toolbar.
    // Google Analytics hosts (lib/analytics.ts): without them every visit hit would be blocked in production.
    value: [
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'self'",
      ...(IS_PROD ? [`connect-src 'self'${API_ORIGIN ? ` ${API_ORIGIN}` : ""} https://vercel.live wss://ws-us3.pusher.com ${GOOGLE_TAG_CONNECT_HOSTS.join(" ")}`, "upgrade-insecure-requests"] : []),
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The browser calls the backend directly (admin + contact form). Public URL, not a secret.
  env: { NEXT_PUBLIC_API_ORIGIN: API_ORIGIN },
  // The build snapshot of the website content is read with fs at runtime (lib/common/server.ts): ship it with every route.
  outputFileTracingIncludes: { "/**": ["./snapshots/common.snapshot.json"] },
  experimental: {
    agentFeedback: true,
    // Links to dynamic pages (product lists, categories, news lists, search) prefetch only their loading skeleton
    // while visible; with this flag (+ `unstable_dynamicOnHover` on components/shared/link.tsx) hovering or touching
    // the link prefetches the WHOLE page, so the server round trip happens before the click.
    dynamicOnHover: true,
  },
  images: {
    // WebP only: AVIF encoding is several times slower than WebP (first resize of a photo), and WebP is
    // supported by every current browser and is still far smaller than the JPEG/PNG originals.
    formats: ["image/webp"],
    qualities: [75, 82],
    // Fewer widths = fewer variants to resize per photo (each one is warmed in advance – lib/media/warm.server.ts,
    // which lists the same widths from 128 up). 1920 covers full-width photos on 2× phones and desktops.
    deviceSizes: [640, 828, 1080, 1200, 1920],
    imageSizes: [32, 64, 128, 256, 384],
    // Every optimized source is a permanent link (public/ files, /media/… backend photos, /anh-noi-dung/…),
    // so variants can be kept long: a changed photo always has a new link.
    minimumCacheTTL: 60 * 60 * 24 * 30,
    // Least-recently-used variants are evicted above this size when self-hosted (default: 50 % of free disk).
    maximumDiskCacheSize: 1_000_000_000,
    // Backend photos: the PUBLIC bucket (permanent links) is optimized directly; the old private bucket goes
    // through the same-origin /media/… route instead (its presigned links change every few minutes).
    // Exact hosts only (src/lib/image-hosts.ts) – never a wildcard.
    remotePatterns: PUBLIC_IMAGE_HOSTS.map((hostname) => ({ protocol: "https" as const, hostname, pathname: "/**" })),
  },

  //block trang lốp xe và sắt thép khi deploy lên Vercel (chỉ cho phép truy cập trang phân bón)
  // async rewrites() {
  //   if (process.env.VERCEL === "1") {
  //     return {
  //       beforeFiles: [
  //         { source: "/satthep", destination: "/404" },
  //         { source: "/satthep/:path(.*)", destination: "/404" },
  //         { source: "/lopxe", destination: "/404" },
  //         { source: "/lopxe/:path(.*)", destination: "/404" },
  //       ],
  //     };
  //   }
  //   return { beforeFiles: [] };
  // },
  // Removed pages (constants/hidden-pages.ts REMOVED_PATH_PREFIXES): old links and search results land on the
  // closest section instead of a 404. Permanent (308) so search engines drop the old URLs.
  async rewrites() {
    return { beforeFiles: HOSTS.rewrites, afterFiles: [], fallback: [] };
  },
  async redirects() {
    return [
      ...HOSTS.redirects,
      { source: "/phanbon/gioi-thieu", destination: "/phanbon#gioi-thieu", permanent: true },
      { source: "/phanbon/gioi-thieu/:slug*", destination: "/phanbon#gioi-thieu", permanent: true },
    ];
  },
  async headers() {
    return [
      { source: "/:path(.*)", headers: securityHeaders },
      ...HOSTS.headers,
      {
        source: "/admin/:path(.*)",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "no-store" },
        ],
      },
      {
        // self-hosted fonts: versioned folder (be-vietnam-pro-v1) → never change under the same URL
        source: "/fonts/:path(.*)",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        // background videos: cached a week (file names are not hashed – rename the file when the edit changes)
        source: "/videos/:path(.*)",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }],
      },
      {
        // photos / logos / decorations in /public (not hashed): 1 day fresh, then served while refreshed for a week
        source: "/:path((?:brand|decor|garden|logo|photos)/.+|[^/]+\\.(?:jpg|jpeg|png|webp|avif|svg|ico))",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
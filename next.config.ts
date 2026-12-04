import type { NextConfig } from "next";
import { OPTIMIZED_IMAGE_HOSTS } from "./src/lib/image-hosts";
import { resolveApiOrigin } from "./src/lib/api-origin";

const IS_PROD = process.env.NODE_ENV === "production";
/** Backend origin: one variable (API_ORIGIN) for the server and, inlined below, for the browser. */
const API_ORIGIN = resolveApiOrigin(process.env.API_ORIGIN);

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
    value: [
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'self'",
      ...(IS_PROD ? [`connect-src 'self'${API_ORIGIN ? ` ${API_ORIGIN}` : ""} https://vercel.live wss://ws-us3.pusher.com`, "upgrade-insecure-requests"] : []),
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Pages that show backend images are rebuilt in the background (ISR, 420 s – lib/api/cache.ts). By default
  // Next.js / the CDN may serve such a page STALE for up to a year after it was built – but the image links inside
  // it are presigned and EXPIRE after 16 min (X-Amz-Expires=960). A visitor arriving after a quiet period then got
  // a page whose photos no longer load until they reload (tester report). Max 13 min keeps every served link valid.
  expireTime: 780,
  // The browser calls the backend directly (admin + contact form). Public URL, not a secret.
  env: { NEXT_PUBLIC_API_ORIGIN: API_ORIGIN },
  experimental: {
    agentFeedback: true,
  },
  images: {
    // WebP only: the first request of every new size/photo is resized on the fly, and AVIF encoding is several
    // times slower than WebP – it made product photos appear 2–3 s after a click (tester report). WebP is
    // supported by every current browser and is still far smaller than the JPEG/PNG originals.
    formats: ["image/webp"],
    qualities: [75, 82],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    // Presigned bucket URLs change their signature every ~15 min, and each new URL is a new cache entry.
    // Least-recently-used entries are evicted above this size (default would be 50 % of the free disk).
    maximumDiskCacheSize: 1_000_000_000,
    // Backend bucket (presigned product/news images). Same list as SmartImage – lib/image-hosts.ts.
    remotePatterns: OPTIMIZED_IMAGE_HOSTS.map((hostname) => ({ protocol: "https" as const, hostname, pathname: "/**" })),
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
  async headers() {
    return [
      { source: "/:path(.*)", headers: securityHeaders },
      {
        source: "/admin/:path(.*)",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "no-store" },
        ],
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
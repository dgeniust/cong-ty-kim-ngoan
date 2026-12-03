import type { NextConfig } from "next";
import { OPTIMIZED_IMAGE_HOSTS } from "./src/lib/image-hosts";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  {
    // Baseline CSP that cannot break rendering: no plugins, no <base> hijacking, forms only post to
    // this site, and only this site may frame the pages (clickjacking). A strict script-src needs
    // per-request nonces for Next.js inline scripts and is left as a follow-up.
    key: "Content-Security-Policy",
    // upgrade-insecure-requests only in production: on http://localhost it would break every asset.
    value: `object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'${process.env.NODE_ENV === "production" ? "; upgrade-insecure-requests" : ""}`,
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    agentFeedback: true,
  },
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [75, 90],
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
        source: "/uploads/:path(.*)",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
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
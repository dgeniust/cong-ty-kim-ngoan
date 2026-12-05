/**
 * Where backend photos (products, news covers) are stored. Update this file if the backend moves its images.
 *
 * - SIGNED hosts: private bucket, presigned links that expire after 16 min and change on every signing.
 *   The website never shows them: `lib/media/url.ts` rewrites them to the permanent `/media/…` route.
 * - PUBLIC hosts: permanent, unsigned links (Cloudflare R2 public bucket, since 05/12/2026). They are already
 *   stable, so `next/image` optimizes them directly (listed in `images.remotePatterns`, next.config.ts).
 *   Exact host names only – a wildcard such as `*.r2.dev` would let anyone use our optimizer for any bucket.
 */
const SIGNED_IMAGE_HOSTS = ["image-bucket-7w3c3fgfsstk.t3.storageapi.dev"] as const;
export const PUBLIC_IMAGE_HOSTS = ["pub-194426ef136748488d51d87ac1bc8869.r2.dev"] as const;

function httpsHost(src: string): string | null {
  try {
    const url = new URL(src);
    return url.protocol === "https:" ? url.hostname : null;
  } catch {
    return null;
  }
}

/** `true` when `src` is a presigned link of the private bucket (→ rewritten to `/media/…`). */
export function isBackendImage(src: string): boolean {
  const host = httpsHost(src);
  return !!host && (SIGNED_IMAGE_HOSTS as readonly string[]).includes(host);
}

/** `true` when `src` is a permanent public backend link that `next/image` may optimize directly. */
export function isPublicBackendImage(src: string): boolean {
  const host = httpsHost(src);
  return !!host && (PUBLIC_IMAGE_HOSTS as readonly string[]).includes(host);
}

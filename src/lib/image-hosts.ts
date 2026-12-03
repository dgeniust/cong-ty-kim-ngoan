/**
 * Remote image hosts that the Next.js image optimizer may fetch from.
 *
 * Shared by `next.config.ts` (`images.remotePatterns`) and `SmartImage`, so a host is either
 * optimized everywhere or nowhere. Add the backend bucket host here when it changes.
 */
export const OPTIMIZED_IMAGE_HOSTS = ["image-bucket-7w3c3fgfsstk.t3.storageapi.dev"] as const;

/** `true` when `src` is an https URL on one of {@link OPTIMIZED_IMAGE_HOSTS}. */
export function isOptimizedRemote(src: string): boolean {
  try {
    const url = new URL(src);
    return url.protocol === "https:" && (OPTIMIZED_IMAGE_HOSTS as readonly string[]).includes(url.hostname);
  } catch {
    return false;
  }
}

/**
 * Hosts of the backend image bucket (product photos, news covers).
 *
 * Bucket links are presigned and expire after 16 min, so the website never shows them to visitors:
 * `lib/media/url.ts` rewrites them to the stable same-origin path `/media/…` (served by
 * `app/media/[...path]/route.ts`). Add the new host here if the backend bucket changes.
 */
const BACKEND_IMAGE_HOSTS = ["image-bucket-7w3c3fgfsstk.t3.storageapi.dev"] as const;

/** `true` when `src` is an https URL on one of {@link BACKEND_IMAGE_HOSTS}. */
export function isBackendImage(src: string): boolean {
  try {
    const url = new URL(src);
    return url.protocol === "https:" && (BACKEND_IMAGE_HOSTS as readonly string[]).includes(url.hostname);
  } catch {
    return false;
  }
}

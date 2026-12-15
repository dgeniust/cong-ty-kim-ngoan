/**
 * Just-uploaded photos, shown from the admin's own memory instead of the network.
 *
 * Right after a save the backend answers with the photo's NEW link. Nobody has asked the image optimizer for it
 * yet, so the first thumbnail would wait for: download of the original from the bucket + resize. The admin
 * already has the exact bytes in the browser, so `<SmartImage>` shows those (a `blob:` link, instant) for the
 * rest of the session – the same picture, no waiting, no flash of the old photo after "Thay ảnh".
 *
 * Browser memory only (per tab, lost on reload – by then the optimizer has the photo, see warm.server.ts).
 */
const MAX_ENTRIES = 200;
const previews = new Map<string, string>();

/** Remember `file` as the picture behind `url` (a backend link returned by an upload). */
export function rememberLocalPreview(url: string | null | undefined, file: Blob | undefined): void {
  if (!url || !file || typeof window === "undefined") return;
  const old = previews.get(url);
  if (old) URL.revokeObjectURL(old);
  previews.set(url, URL.createObjectURL(file));
  // bounded: drop the oldest entries (Map keeps insertion order)
  while (previews.size > MAX_ENTRIES) {
    const [first, blob] = previews.entries().next().value as [string, string];
    URL.revokeObjectURL(blob);
    previews.delete(first);
  }
}

/** The local `blob:` copy of a just-uploaded backend photo, if this tab uploaded it. */
export const localPreview = (url: string | null | undefined): string | undefined => (url ? previews.get(url) : undefined);

"use client";

import { useState } from "react";
import Image, { type ImageProps } from "next/image";
import { BrandMark } from "./brand-mark";
import { isImageKeyRef } from "@/lib/image-common/keys";
import { useImageKeyResolver } from "./image-key-context";
import { MEDIA_PREFIX } from "@/lib/media/url";
import { isPublicBackendImage } from "@/lib/image-hosts";
import { localPreview } from "@/lib/media/local-preview";
import { cn } from "@/lib/utils";

/**
 * `next/image` wrapper used for every content image (products, news, uploads).
 *
 * Input: the usual `next/image` props, but `src` may be empty (`null`/`undefined`/`""`) because the
 * backend returns `images: []` / `thumbnail: null` for items without a picture.
 *
 * Output, by kind of `src`:
 *  - empty → a neutral placeholder with the company mark, so a missing photo looks intentional
 *    instead of like a broken box;
 *  - same-origin paths (`/…`): files in `public/`, backend photos as permanent `/media/…` links
 *    (lib/media/url.ts) and `/anh-noi-dung/…` → OPTIMIZED: resized to the displayed width and encoded to
 *    WebP once, then cached 30 days (the links never change, so the cache always hits);
 *  - permanent public backend links (Cloudflare R2, lib/image-hosts.ts) → OPTIMIZED the same way;
 *  - `blob:` previews (admin, not saved yet) and other absolute URLs (other sites, presigned links in the
 *    admin) → served as-is (`unoptimized`), since the optimizer only fetches allowed hosts;
 *  - a backend photo (`/media/…` or public bucket) whose optimized version fails → loaded once more as the original (unoptimized);
 *  - a backend photo THIS admin tab just uploaded → its local copy (lib/media/local-preview.ts), so the new
 *    picture shows at once instead of waiting for the optimizer's first resize;
 *  - while loading, the image box shows a soft moving shimmer (`.img-loading`, globals.css) instead of an empty
 *    box – the text never sits next to a blank hole; it is removed once the picture is decoded (transparent
 *    packshots then sit on their own background);
 *  - any image that still FAILS (bucket outage, deleted file) → the same placeholder instead of the
 *    browser's broken-image icon / alt text. Client component for that reason.
 */
export function SmartImage({ src: rawSrc, alt, onError, onLoad, className, unoptimized: forceUnoptimized, ...props }: Omit<ImageProps, "src"> & { src: string | null | undefined }) {
  // An Image Common KEY (Admin → Thư viện ảnh) is not a path: the website receives links already resolved on the
  // server; in the admin (forms, previews) the key is resolved in the browser. A key that cannot be resolved is
  // shown as "no picture" – next/image would throw on it.
  const keys = useImageKeyResolver();
  const resolved = isImageKeyRef(rawSrc) ? (keys?.resolve(rawSrc.trim()) ?? "") : rawSrc;
  const local = localPreview(resolved);
  const src = local ?? resolved;
  // which src has finished decoding (a new src – next gallery photo, replaced image – shows the shimmer again)
  const [loaded, setLoaded] = useState<string | null>(null);
  // remembers WHICH src failed and how often, so a new src (e.g. another gallery photo) is tried again
  const [failed, setFailed] = useState<{ src: string; times: number } | null>(null);
  const tries = failed && failed.src === src ? failed.times : 0;
  // backend photo (/media/…): if the optimized version fails (optimizer timeout on a cold photo, transient
  // error), load the original once straight from /media before giving up – the photo still shows.
  const canFallBack = !!src && (src.startsWith(`${MEDIA_PREFIX}/`) || isPublicBackendImage(src));
  if (!src || tries >= (canFallBack ? 2 : 1)) {
    return (
      <div className="grid size-full place-items-center content-center gap-2 bg-brand-100" aria-hidden={!!src}>
        <BrandMark variant="plain" className="h-auto w-1/4 max-w-24 opacity-25 grayscale" />
        {/* empty src = no picture set yet (product without images, or empty website content) */}
        {!src && <span className="text-caption text-brand-900/80">Chưa có ảnh</span>}
      </div>
    );
  }
  const absolute = /^[a-z][a-z0-9+.-]*:/i.test(src) || src.startsWith("//");
  const unoptimized = !!forceUnoptimized || tries > 0 || !!local || src.startsWith("blob:") || (absolute && !isPublicBackendImage(src));
  return (
    <Image
      key={tries}
      src={src}
      alt={alt}
      unoptimized={unoptimized}
      className={cn(loaded !== src && "img-loading", className)}
      onLoad={(e) => {
        setLoaded(src);
        onLoad?.(e);
      }}
      onError={(e) => {
        setFailed({ src, times: tries + 1 });
        onError?.(e);
      }}
      {...props}
    />
  );
}

"use client";

import { useState } from "react";
import Image, { type ImageProps } from "next/image";
import { BrandMark } from "./brand-mark";
import { MEDIA_PREFIX } from "@/lib/media/url";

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
 *  - `blob:` previews (admin, not saved yet) and absolute URLs (other sites, raw bucket links in the
 *    admin) → served as-is (`unoptimized`), since the optimizer only fetches same-origin files;
 *  - a `/media/…` photo whose optimized version fails → loaded once more as the original (unoptimized);
 *  - any image that still FAILS (bucket outage, deleted file) → the same placeholder instead of the
 *    browser's broken-image icon / alt text. Client component for that reason.
 */
export function SmartImage({ src, alt, onError, unoptimized: forceUnoptimized, ...props }: Omit<ImageProps, "src"> & { src: string | null | undefined }) {
  // remembers WHICH src failed and how often, so a new src (e.g. another gallery photo) is tried again
  const [failed, setFailed] = useState<{ src: string; times: number } | null>(null);
  const tries = failed && failed.src === src ? failed.times : 0;
  // backend photo (/media/…): if the optimized version fails (optimizer timeout on a cold photo, transient
  // error), load the original once straight from /media before giving up – the photo still shows.
  const canFallBack = !!src && src.startsWith(`${MEDIA_PREFIX}/`);
  if (!src || tries >= (canFallBack ? 2 : 1)) {
    return (
      <div className="grid size-full place-items-center bg-brand-100" aria-hidden>
        <BrandMark variant="plain" className="h-auto w-1/4 max-w-24 opacity-25 grayscale" />
      </div>
    );
  }
  const unoptimized = !!forceUnoptimized || tries > 0 || src.startsWith("blob:") || /^[a-z][a-z0-9+.-]*:/i.test(src) || src.startsWith("//");
  return (
    <Image
      key={tries}
      src={src}
      alt={alt}
      unoptimized={unoptimized}
      onError={(e) => {
        setFailed({ src, times: tries + 1 });
        onError?.(e);
      }}
      {...props}
    />
  );
}

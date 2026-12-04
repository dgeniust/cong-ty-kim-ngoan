"use client";

import { useState } from "react";
import Image, { type ImageProps } from "next/image";
import { useRouter } from "next/navigation";
import { isOptimizedRemote } from "@/lib/image-hosts";
import { BrandMark } from "./brand-mark";

/**
 * `next/image` wrapper used for every content image (products, news, uploads).
 *
 * Input: the usual `next/image` props, but `src` may be empty (`null`/`undefined`/`""`) because the
 * backend returns `images: []` / `thumbnail: null` for items without a picture.
 *
 * Output, by kind of `src`:
 *  - empty → a neutral placeholder with the company mark, so a missing photo looks intentional
 *    instead of like a broken box;
 *  - backend bucket URL (see `lib/image-hosts.ts`) → OPTIMIZED: the server resizes and re-encodes it
 *    to AVIF/WebP at the displayed size. Originals can be up to 5 MB, so this matters a lot. The
 *    presigned URL stays valid long enough because pages that embed it revalidate every 60 s;
 *  - files in `public/` (`/…`) → optimized as usual;
 *  - `blob:` previews (admin, not saved yet) and any other external URL →
 *    served as-is (`unoptimized`), since the optimizer only fetches from configured hosts.
 *  - any image that FAILS to load (expired presigned URL, bucket outage, deleted file) → the same
 *    placeholder instead of the browser's broken-image icon. Client component for that reason.
 *  - a BACKEND image that fails is most often an expired presigned link (the page stayed open, or was
 *    served from cache): the page data is refreshed once (`router.refresh()`, at most every 30 s per tab),
 *    which brings freshly signed links – the photo appears without the visitor reloading.
 */
let lastRefresh = 0;
export function SmartImage({ src, alt, onError, ...props }: Omit<ImageProps, "src"> & { src: string | null | undefined }) {
  // remembers WHICH src failed, so a new src (e.g. another gallery photo) is tried again
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const router = useRouter();
  if (!src || failedSrc === src) {
    return (
      <div className="grid size-full place-items-center bg-brand-100" aria-hidden>
        <BrandMark variant="plain" className="h-auto w-1/4 max-w-24 opacity-25 grayscale" />
      </div>
    );
  }
  // blob: = image picked in the admin, not saved yet (in-memory preview, never optimizable)
  const unoptimized = src.startsWith("blob:") || (/^https?:\/\//.test(src) && !isOptimizedRemote(src));
  return (
    <Image
      src={src}
      alt={alt}
      unoptimized={unoptimized}
      onError={(e) => {
        setFailedSrc(src);
        if (isOptimizedRemote(src) && Date.now() - lastRefresh > 30_000) {
          lastRefresh = Date.now();
          router.refresh();
        }
        onError?.(e);
      }}
      {...props}
    />
  );
}

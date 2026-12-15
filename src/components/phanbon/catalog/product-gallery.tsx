"use client";

/**
 * Product photo gallery (large photo + thumbnails).
 *
 * Why the large photo used to take 2–3 s after clicking a thumbnail (tester report, confirmed):
 *  - the thumbnails are requested at ~128–256 px, the large photo at ~1080–1920 px. Clicking a thumbnail
 *    asked the image optimizer for a size it had NEVER produced for that photo: it had to download the
 *    original from the bucket (up to 5 MB) and re-encode it before the first byte reached the browser.
 *    The API answer was long done – the wait was this resize, exactly as the tester suspected;
 *  - the old code also re-mounted the image (`key`) and faded it in from transparent, so even a cached
 *    image blinked.
 *
 * Now:
 *  - every large photo stays mounted in the same frame (stacked); only the active one is visible, the
 *    switch is an instant cross-fade with no re-mount;
 *  - the other large photos are requested in the background as soon as the first one has loaded
 *    (and immediately for a thumbnail the visitor hovers / focuses / touches), so by the time they click,
 *    the resized file is already in the browser – the switch is immediate;
 *  - until a large photo is ready, its (already loaded) thumbnail is shown blurred instead of an empty box.
 */
import { useEffect, useState } from "react";
import { ProductFlag } from "@/components/shared/product-flag";
import { SmartImage } from "@/components/shared/smart-image";
import { cn } from "@/lib/utils";

const MAIN_SIZES = "(min-width: 1024px) 50vw, 100vw";

/** Colours per site: the fertilizer site's brand tokens, or the tyre / steel theme tokens (v-*). */
const TONES = {
  brand: {
    frame: "rounded-lg bg-white ring-1 ring-brand-900/5",
    thumb: "rounded-2xl bg-surface focus-visible:ring-brand-500",
    active: "ring-2 ring-brand-700 ring-offset-2",
  },
  vertical: {
    frame: "rounded-[var(--v-radius-lg,1rem)] bg-white ring-1 ring-v-line",
    thumb: "rounded-[var(--v-radius,0.75rem)] bg-white ring-1 ring-v-line focus-visible:ring-v-accent",
    active: "ring-2 ring-v-accent ring-offset-2",
  },
} as const;

export function ProductGallery({
  images,
  alt,
  flag,
  tone = "brand",
}: {
  images: string[];
  alt: string;
  /** label badge, top-left of the main photo */
  flag?: string;
  /** colour set: "brand" (Phân bón) or "vertical" (Lốp xe / Sắt thép theme) */
  tone?: keyof typeof TONES;
}) {
  const T = TONES[tone];
  const [active, setActive] = useState(0);
  // which large photos are mounted (requested) and which have finished loading
  const [warm, setWarm] = useState<Set<number>>(() => new Set([0]));
  const [ready, setReady] = useState<Set<number>>(() => new Set());

  const warmUp = (i: number) => setWarm((w) => (w.has(i) ? w : new Set(w).add(i)));

  // once the first large photo is shown, fetch the others in the background (idle time)
  useEffect(() => {
    if (!ready.has(0) || warm.size >= images.length) return;
    const all = () => setWarm(new Set(images.map((_, i) => i)));
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(all, { timeout: 1500 });
      return () => w.cancelIdleCallback?.(id);
    }
    const t = window.setTimeout(all, 300);
    return () => window.clearTimeout(t);
  }, [ready, warm.size, images]);

  const select = (i: number) => {
    warmUp(i);
    setActive(i);
  };

  return (
    <div className="space-y-4 lg:sticky lg:top-28 lg:self-start">
      {/* white + object-contain: packshots are shown whole, like on the cards */}
      <div className={cn("relative aspect-square overflow-hidden", T.frame)}>
        {/* placeholder while the active large photo is not ready yet: its thumbnail, blurred (already cached) */}
        {active !== 0 && !ready.has(active) && (
          <SmartImage src={images[active]} alt="" aria-hidden fill sizes="120px" className="scale-105 object-cover blur-md" />
        )}
        {images.map((src, i) =>
          warm.has(i) || i === active ? (
            <SmartImage
              key={src + i}
              src={src}
              alt={images.length > 1 ? `${alt} – ảnh ${i + 1}` : alt}
              fill
              // the first photo is the page's main image (LCP); the others are background loads
              {...(i === 0 ? { preload: true } : { loading: "eager" as const, fetchPriority: i === active ? ("high" as const) : ("low" as const) })}
              sizes={MAIN_SIZES}
              aria-hidden={i !== active || undefined}
              onLoad={() => setReady((r) => (r.has(i) ? r : new Set(r).add(i)))}
              // photo 1 is visible straight away (server-rendered LCP); the others appear once loaded
              className={cn("object-contain p-4 transition-opacity duration-200", i === active && (i === 0 || ready.has(i)) ? "opacity-100" : "opacity-0")}
            />
          ) : null,
        )}
        <ProductFlag flag={flag} className="absolute left-4 top-4 z-10" />
      </div>
      {images.length > 1 && (
        <div className="grid grid-cols-4 gap-3" role="group" aria-label="Chọn ảnh sản phẩm">
          {images.map((src, i) => (
            <button
              key={src + i}
              type="button"
              onClick={() => select(i)}
              onPointerEnter={() => warmUp(i)}
              onFocus={() => warmUp(i)}
              onTouchStart={() => warmUp(i)}
              aria-label={`Xem ảnh ${i + 1}`}
              aria-pressed={i === active}
              className={cn(
                "relative aspect-square overflow-hidden outline-none transition focus-visible:ring-2 focus-visible:ring-offset-2",
                T.thumb,
                i === active ? T.active : "opacity-60 hover:opacity-100",
              )}
            >
              <SmartImage src={src} alt={`${alt} – ảnh ${i + 1}`} fill sizes="120px" className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

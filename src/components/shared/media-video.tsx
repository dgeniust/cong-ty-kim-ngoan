"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Pause, Play } from "lucide-react";
import type { MediaVideo as Video } from "@/constants/media";
import Image, { getImageProps } from "next/image";
import { cn } from "@/lib/utils";
import { pickVideoSources, PORTRAIT_QUERY, type VideoBox } from "@/lib/media/pick-video";

/* screen-size and motion preferences, read after hydration (null on the server) */
const media = (q: string) => ({
  subscribe: (cb: () => void) => {
    const mq = window.matchMedia(q);
    mq.addEventListener("change", cb);
    return () => mq.removeEventListener("change", cb);
  },
  get: () => window.matchMedia(q).matches,
});
const REDUCE = media("(prefers-reduced-motion: reduce)");
const PORTRAIT = media(PORTRAIT_QUERY);

/**
 * `true` when the visitor asked to save data or is on a very slow connection (Network Information
 * API: Chromium-based browsers; Safari/Firefox simply report `false`). Such visitors get the still
 * picture instead of a multi-megabyte background video; the play button still lets them start it.
 */
function prefersLightMedia(): boolean {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !!c && (c.saveData === true || c.effectiveType === "slow-2g" || c.effectiveType === "2g" || c.effectiveType === "3g");
}
const noopSubscribe = () => () => {};

/**
 * Muted, looping background-style video with a visible pause/play button (WCAG 2.2.2).
 *
 * How it loads (each point fixes a visible glitch):
 * - ONE file is set as `src` and loaded once – no <source> list + manual load(), which restarted clips that
 *   had already begun. A file that fails BEFORE anything was shown moves on to the next (720p → 360p, then a
 *   fallback clip).
 * - Once frames have played, the file is never swapped: an error mid-playback (network drop, CDN reset)
 *   reloads the SAME file and resumes where it stopped. Swapping used to restart the opening scene in 360p –
 *   the "same scene twice, the second time blurry" bug – or jump to the look-alike fallback clip.
 * - No UNRELATED still before playback: a stock poster that is not the clip's first frame made the opening
 *   look duplicated (sharp still, then the same scene softer) or "stuck on a picture". The video stays
 *   invisible until frames are actually playing, then fades in – over its own first frame when one is set.
 * - Below the fold, the file starts loading ~1 screen before the video scrolls into view (`rootMargin`), so it
 *   is ready when the visitor gets there instead of freezing; above the fold (`priority`) it loads at once,
 *   or – when a first frame covers the wait – right after the page's `load` event.
 * - Plays only while ≥ 25 % visible; pauses when scrolled away (saves data and CPU).
 * - The poster is used only when the video cannot play: prefers-reduced-motion or Save-Data / 2G-3G
 *   connections (until the button is pressed), or every file failed.
 * - `video.firstFrame` (optional, the clip's real first frame) is painted under the video until it plays,
 *   giving the page a fast LCP image without the "duplicated opening" a different poster would cause.
 */
export function MediaVideo({
  video,
  className,
  videoClassName,
  buttonClassName,
  priority,
  overlay,
  children,
}: {
  video: Video;
  className?: string;
  videoClassName?: string;
  buttonClassName?: string;
  /** Above the fold: start loading at once (hero). */
  priority?: boolean;
  /** Painted between the video and the pause button (e.g. a gradient for text legibility). */
  overlay?: React.ReactNode;
  /** Background mode: content laid over the video (the pause button stays on top of it). */
  children?: React.ReactNode;
}) {
  const bg = children !== undefined;
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  /** null = follow visibility/motion preference; true/false = the visitor pressed the button. */
  const [choice, setChoice] = useState<boolean | null>(null);
  const reduceMotion = useSyncExternalStore(REDUCE.subscribe, REDUCE.get, () => false);
  const lightMedia = useSyncExternalStore(noopSubscribe, prefersLightMedia, () => false);
  const reduce = reduceMotion || lightMedia;

  // Which file: measured from the box the video is DRAWN in × the device-pixel ratio (lib/media/pick-video.ts),
  // so phones get the portrait crop and Retina / scaled Windows screens the 1080p file – never an upscaled one.
  // The box is re-measured on resize, but the file only changes when the best pick changes, and once frames are
  // playing only when the box flips between portrait and landscape (phone rotated) – no reload on small resizes.
  const portraitScreen = useSyncExternalStore(PORTRAIT.subscribe, PORTRAIT.get, () => null);
  // background (screen-wide) videos follow the screen shape, like their still picture below; inline ones their box
  const portrait = bg ? (portraitScreen ?? undefined) : undefined;
  const [box, setBox] = useState<VideoBox | null>(null);
  const shownRef = useRef(false);
  useEffect(() => {
    // the VIDEO element's own box (a page may size it differently from its section, e.g. one screen tall on phones)
    const el = ref.current;
    if (!el) return;
    const tall = (b: VideoBox) => b.w / Math.max(b.h, 1) < 0.8;
    const measure = () => {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      const next: VideoBox = { w: r.width, h: r.height, dpr: window.devicePixelRatio || 1 };
      setBox((prev) => {
        if (!prev) return next;
        if (shownRef.current && tall(prev) === tall(next)) return prev;
        return pickVideoSources(video.sources, prev, { portrait })[0] === pickVideoSources(video.sources, next, { portrait })[0] ? prev : next;
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [video.sources, portrait]);
  const sources = useMemo(
    () => (box && (!bg || portraitScreen !== null) ? pickVideoSources(video.sources, box, { portrait }) : []),
    [box, video.sources, portrait, bg, portraitScreen],
  );

  // below the fold: wait until the video is about one screen away
  // Above the fold WITHOUT a first frame: load at once (the empty area is all the visitor sees).
  // Above the fold WITH a first frame: the identical still is already on screen, so wait for the page's
  // `load` event – the video (megabytes) then no longer competes with the LCP image and fonts.
  const [near, setNear] = useState(!!priority && !video.firstFrame);
  useEffect(() => {
    if (near || !priority) return;
    const start = () => setNear(true);
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => window.removeEventListener("load", start);
  }, [near, priority]);
  useEffect(() => {
    if (near || priority) return;
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "100% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [near, priority]);

  const [failed, setFailed] = useState<{ list: readonly string[]; n: number }>({ list: [], n: 0 });
  const tries = failed.list === sources ? failed.n : 0;
  const exhausted = sources.length > 0 && tries >= sources.length;
  const wantsMotion = choice ?? !reduce;
  /** true once frames are really playing – the video fades in then and stays visible */
  const [shown, setShown] = useState(false);
  useEffect(() => {
    shownRef.current = shown;
  }, [shown]);
  // keep the file once playback has started, so pausing never unloads it
  const src = near && (wantsMotion || shown) && !exhausted ? sources[tries] : undefined;
  const still = !shown && (exhausted || !wantsMotion);

  useEffect(() => {
    const el = ref.current;
    if (!el || !src) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && wantsMotion) el.play().catch(() => {});
        else el.pause();
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [wantsMotion, src]);

  // error handling: before the first frame → try the next file; after it → reload this file and resume
  const resumeAt = useRef(0);
  const retries = useRef(0);
  const reloading = useRef(false);
  const onError = () => {
    const el = ref.current;
    if (!el) return;
    if (!shown) {
      setFailed({ list: sources, n: tries + 1 });
      return;
    }
    if (retries.current >= 3) return; // keep the last frame rather than loop on a dead connection
    retries.current += 1;
    const at = resumeAt.current;
    reloading.current = true;
    el.addEventListener(
      "loadedmetadata",
      () => {
        el.currentTime = at;
        el.addEventListener("seeked", () => (reloading.current = false), { once: true });
        if (wantsMotion) el.play().catch(() => {});
      },
      { once: true },
    );
    el.load();
  };

  const toggle = () => {
    const el = ref.current;
    if (!el) return;
    if (el.paused) {
      setChoice(true);
      if (el.src) el.play().catch(() => {});
    } else {
      setChoice(false);
      el.pause();
    }
  };

  // no video yet (Admin → Nội dung website → Ảnh & video) → say so instead of an empty dark box;
  // background mode keeps its content (hero text) on the plain background
  if (video.sources.length === 0 && !video.poster && !video.firstFrame)
    return bg ? (
      <div className={cn("relative isolate", className)}>{children}</div>
    ) : (
      <div className={cn("relative grid place-items-center bg-black/5", className)}>
        <p role="note" className="text-small opacity-70">Chưa có video.</p>
      </div>
    );

  return (
    <div className={cn("relative", bg && "isolate", className)}>
      <video
        ref={ref}
        muted
        loop
        playsInline
        preload="auto"
        src={src}
        aria-label={video.label}
        onPlay={() => setPlaying(true)}
        onPlaying={() => setShown(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => {
          // a reload briefly reports 0 – keep the position we are resuming to
          if (!reloading.current) resumeAt.current = e.currentTarget.currentTime;
        }}
        onError={onError}
        className={cn(
          "size-full object-cover transition-opacity duration-700 ease-out motion-reduce:transition-none",
          shown ? "opacity-100" : "opacity-0",
          bg && "absolute inset-0 -z-10",
          // inline mode: positioned so it paints above the absolutely-positioned first frame
          !bg && video.firstFrame && "relative",
          videoClassName,
        )}
      />
      {/* the clip's own first frame: fast LCP while the video loads; the video fades in over the same picture */}
      {/* the same optimized, orientation-aware picture is also the still when the video does not play (slow or
          Save-Data connections, reduced motion, every file failed) – never the raw full-size poster */}
      {video.firstFrame && (
        <FirstFrame video={video} priority={!!priority} className={cn("pointer-events-none object-cover", bg && "-z-20", videoClassName)} />
      )}
      {/* still picture only when the video cannot play (reduced motion, or every file failed) */}
      {still && !video.firstFrame && (
        <div
          aria-hidden
          className={cn("pointer-events-none absolute inset-0 bg-cover bg-center", bg && "-z-10", videoClassName)}
          style={{ backgroundImage: `url("${video.poster}")` }}
        />
      )}
      {overlay && <div aria-hidden className={cn("pointer-events-none absolute inset-0", bg && "-z-10")}>{overlay}</div>}
      {children}
      {!exhausted && (
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? "Tạm dừng video" : "Phát video"}
          className={cn(
            "absolute bottom-4 right-4 z-10 grid size-11 place-items-center rounded-full bg-black/45 text-white transition-colors hover:bg-black/65", // no backdrop blur on the video
            buttonClassName,
          )}
        >
          {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
        </button>
      )}
    </div>
  );
}

/**
 * The clip's own first frame, painted under the video until it plays (fast LCP, no visible change when the video
 * fades in). With `firstFramePortrait`, phones (PORTRAIT_QUERY) get the 9:16 centre crop – the exact framing of
 * the portrait video file – instead of the full landscape frame: same sharpness, about a third of the bytes.
 * Art direction is done with <picture> (next/image `getImageProps`), so it works before any JavaScript runs.
 */
function FirstFrame({ video, priority, className }: { video: Video; priority: boolean; className: string }) {
  // Next 16: `priority` is deprecated; the docs recommend eager loading + high fetch priority for LCP images
  const load = priority ? ({ loading: "eager", fetchPriority: "high" } as const) : {};
  // landscape frame with object-cover in a tall box is as wide as height × 16/9, not 100vw – request that width
  // so the picture is not upscaled (an upscaled image also counts as a smaller LCP)
  const landscape = { src: video.firstFrame!, alt: "", fill: true, sizes: "(orientation: portrait) 178vh, 100vw", ...load };
  if (!video.firstFramePortrait) return <Image {...landscape} alt="" aria-hidden className={className} />;
  const land = getImageProps(landscape).props;
  // the 9:16 crop in a tall box is drawn at the box height × 9/16 wide (hero ≈ the screen height)
  const port = getImageProps({ src: video.firstFramePortrait, alt: "", fill: true, sizes: "57vh", ...load }).props;
  return (
    <picture>
      <source media={PORTRAIT_QUERY} srcSet={port.srcSet} sizes={port.sizes} />
      <img {...land} alt="" aria-hidden className={className} />
    </picture>
  );
}

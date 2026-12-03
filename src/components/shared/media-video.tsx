"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Pause, Play } from "lucide-react";
import type { MediaVideo as Video } from "@/constants/media";
import { cn } from "@/lib/utils";

/* screen-size and motion preferences, read after hydration (null on the server) */
const media = (q: string) => ({
  subscribe: (cb: () => void) => {
    const mq = window.matchMedia(q);
    mq.addEventListener("change", cb);
    return () => mq.removeEventListener("change", cb);
  },
  get: () => window.matchMedia(q).matches,
});
const SMALL = media("(max-width: 767px)");
const REDUCE = media("(prefers-reduced-motion: reduce)");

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
 * - No still image before playback: stock posters are not the clip's first frame, so showing one made the
 *   opening look duplicated (sharp still, then the same scene softer) or "stuck on a picture". The video is
 *   invisible (the container's background shows) until frames are actually playing, then fades in.
 * - Below the fold, the file starts loading ~1 screen before the video scrolls into view (`rootMargin`), so it
 *   is ready when the visitor gets there instead of freezing; above the fold (`priority`) it loads at once.
 * - Plays only while ≥ 25 % visible; pauses when scrolled away (saves data and CPU).
 * - The poster is used only when the video cannot play: prefers-reduced-motion (until the button is pressed)
 *   or every file failed.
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
  const small = useSyncExternalStore(SMALL.subscribe, SMALL.get, () => null);
  const reduce = useSyncExternalStore(REDUCE.subscribe, REDUCE.get, () => false);

  // file order: clips keep their given order; within a clip phones try 540p first (lighter), larger screens
  // the sharpest file. 360p is always last – it is only for when nothing else loads.
  const sources = useMemo(() => {
    if (small === null) return [];
    const res = (s: string) => Number(/-(\d{3,4})\.mp4$/.exec(s)?.[1] ?? 0);
    const rank = (r: number) => {
      const i = (small ? [540, 720, 360] : [720, 540, 360]).indexOf(r);
      return i < 0 ? 99 : i;
    };
    const clipOf = (s: string) => s.replace(/-\d{3,4}\.mp4$/, "");
    const clips = [...new Set(video.sources.map(clipOf))];
    return clips.flatMap((c) => video.sources.filter((s) => clipOf(s) === c).sort((a, b) => rank(res(a)) - rank(res(b))));
  }, [small, video.sources]);

  // below the fold: wait until the video is about one screen away
  const [near, setNear] = useState(!!priority);
  useEffect(() => {
    if (near) return;
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "100% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [near]);

  const [failed, setFailed] = useState<{ list: readonly string[]; n: number }>({ list: [], n: 0 });
  const tries = failed.list === sources ? failed.n : 0;
  const exhausted = sources.length > 0 && tries >= sources.length;
  const wantsMotion = choice ?? !reduce;
  /** true once frames are really playing – the video fades in then and stays visible */
  const [shown, setShown] = useState(false);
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
          videoClassName,
        )}
      />
      {/* still picture only when the video cannot play (reduced motion, or every file failed) */}
      {still && (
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
            "absolute bottom-4 right-4 z-10 grid size-11 place-items-center rounded-full bg-black/45 text-white backdrop-blur-sm transition-colors hover:bg-black/65",
            buttonClassName,
          )}
        >
          {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
        </button>
      )}
    </div>
  );
}

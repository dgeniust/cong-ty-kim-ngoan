"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Pause, Play } from "lucide-react";
import type { MediaVideo as Video } from "@/constants/media";
import { cn } from "@/lib/utils";

const SMALL = "(max-width: 767px)";
const subscribeSmall = (cb: () => void) => {
  const mq = window.matchMedia(SMALL);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
const isSmall = () => window.matchMedia(SMALL).matches;

/**
 * Muted, looping background-style video with a visible pause/play button (WCAG 2.2.2).
 * - Plays only while on screen (saves data and CPU), pauses when scrolled away.
 * - prefers-reduced-motion: never autoplays – the poster stays, the button can still start it.
 * - If every source fails to load, the poster simply remains.
 * - Larger screens get the 1080p files first (sharp on full-width heroes), phones the 720p ones (sharp on
 *   high-density phone screens, much lighter than 1080p); 360p is the last fallback. The <source>s are attached
 *   after mount, once the screen size is known (the poster covers that first moment).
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
  // null until hydrated (server render has no sources), then true on phones
  const small = useSyncExternalStore(subscribeSmall, isSmall, () => null);
  const sources = useMemo(() => {
    if (small === null) return [];
    // order files by fit for this screen; a missing file (e.g. no 1080p version) just falls through to the next <source>
    const res = (s: string) => Number(/-(\d{3,4})\.mp4$/.exec(s)?.[1] ?? 0);
    const rank = (r: number) => (small ? [720, 360, 1080] : [1080, 720, 360]).indexOf(r);
    // keep clips in their given order (first clip preferred), sort only the sizes of each clip
    const clipOf = (s: string) => s.replace(/-\d{3,4}\.mp4$/, "");
    const clips = [...new Set(video.sources.map(clipOf))];
    const sorted = clips.flatMap((c) =>
      video.sources.filter((s) => clipOf(s) === c).sort((a, b) => {
        const ra = rank(res(a)), rb = rank(res(b));
        return (ra < 0 ? 99 : ra) - (rb < 0 ? 99 : rb);
      }),
    );
    // phones never need the 1080p file
    return small ? sorted.filter((s) => res(s) !== 1080) : sorted;
  }, [small, video.sources]);

  useEffect(() => {
    if (sources.length) ref.current?.load();
  }, [sources]);

  useEffect(() => {
    const el = ref.current;
    if (!el || !sources.length) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const io = new IntersectionObserver(
      ([entry]) => {
        const want = choice ?? !reduce;
        if (entry.isIntersecting && want) el.play().catch(() => {});
        else el.pause();
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [choice, sources]);

  const toggle = () => {
    const el = ref.current;
    if (!el) return;
    if (el.paused) {
      setChoice(true);
      el.play().catch(() => {});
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
        preload={priority ? "auto" : "metadata"}
        poster={video.poster}
        aria-label={video.label}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        className={cn("size-full object-cover", bg && "absolute inset-0 -z-10", videoClassName)}
      >
        {sources.map((src) => (
          <source key={src} src={src} type="video/mp4" />
        ))}
      </video>
      {overlay && <div aria-hidden className={cn("pointer-events-none absolute inset-0", bg && "-z-10")}>{overlay}</div>}
      {children}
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
    </div>
  );
}

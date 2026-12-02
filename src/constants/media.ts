/**
 * Shared helpers for stock media on the sector home pages (see lopxe-media.ts, satthep-media.ts).
 * Unsplash (Unsplash License) and Mixkit (Mixkit Stock Video Free License) both allow commercial use
 * without attribution. Before go-live, prefer downloading the files into /public and pointing `src` at them.
 */
export type MediaImage = { src: string; alt: string; credit?: string };
export type MediaVideo = {
  /** Tried in order – the browser plays the first one it can load. */
  sources: readonly string[];
  /** Still shown only when the video cannot play (reduced motion, every file failed) – not before playback. */
  poster: string;
  /** Short description for screen readers. */
  label: string;
  credit?: string;
};

/** Unsplash CDN URL for a photo id (or an `uploads/…` path), resized to `w` px wide. */
export const unsplash = (id: string, w = 1600) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=80`;
/** Mixkit clip in 1080p, 720p and 360p (MediaVideo picks the order per screen; a missing size falls through). */
export const mixkit = (id: number) => [1080, 720, 360].map((q) => `https://assets.mixkit.co/videos/${id}/${id}-${q}.mp4`);

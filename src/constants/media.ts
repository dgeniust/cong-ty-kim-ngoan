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
/**
 * Mixkit clip: the CDN only serves 720p and 360p (`-1080.mp4` does not exist for these clips – checked
 * 2026-12-03 – the 1080p/4K files are behind Mixkit's download button). 360p is only a fallback for when 720p
 * cannot be loaded at all; MediaVideo never switches to it once the 720p clip has started playing.
 */
export const mixkit = (id: number) => [720, 360].map((q) => `https://assets.mixkit.co/videos/${id}/${id}-${q}.mp4`);

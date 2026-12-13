/**
 * Shared helpers for stock media on the sector home pages (see phanbon-, lopxe-, satthep-media.ts).
 *
 * LICENSING – check before go-live: Unsplash photos allow commercial use without attribution, but the
 * Mixkit clips used here are offered free only as 720p "for personal use" (Mixkit Restricted License,
 * checked 2026-12-03); commercial use and 1080p/4K require an Envato licence. Replace them with licensed
 * or commercially free footage (e.g. Pexels) and serve the files from /public.
 */
export type MediaImage = { src: string; alt: string; credit?: string };
export type MediaVideo = {
  /** Tried in order – the browser plays the first one it can load. */
  sources: readonly string[];
  /** Still shown only when the video cannot play (reduced motion, every file failed) – not before playback. */
  poster: string;
  /**
   * The clip's OWN first frame (`public/videos/first-frames/<id>.jpg`). Optional.
   * When set, it is painted under the video until the first frames play, then the video fades in over
   * the identical picture – no visible change, but the page gets a fast, optimized LCP image instead of
   * an empty area while the video downloads. It must be the real first frame of the first source:
   * any other picture would look like a duplicated opening.
   */
  firstFrame?: string;
  /**
   * Optional portrait version of `firstFrame`: the same frame, CENTRE-cropped to 9:16 (first frame of the
   * `-portrait-` file). Phones (screen narrower than 3:5) get it instead of the full landscape frame – same
   * sharpness, a third of the bytes. Leave empty when the clip has no portrait file.
   */
  firstFramePortrait?: string;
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

/**
 * Which file of a background video to play, so the picture is never upscaled more than necessary.
 *
 * File names carry the variant (convention for files in /public/videos):
 *   name-1080.mp4            landscape 16:9, 1080 px tall (1920×1080)
 *   name-720.mp4 / -540.mp4   smaller landscape copies
 *   name-portrait-1080.mp4    portrait 9:16 CENTRE crop of the same clip (608×1080 – the original pixels)
 * A name without a number (e.g. a remote clip) has an unknown size and is tried after the known ones.
 *
 * The video is shown with `object-fit: cover`, so the size that matters is the size the video is drawn at:
 *   landscape in a box w×h → drawn max(h, w·9/16) tall;   portrait → drawn max(h, w·16/9) tall,
 * times the screen's device-pixel ratio (Retina, Windows 125–150 % scaling, phones ×2–×3).
 * The smallest file at least that tall is picked; if none is, the largest one (never more pixels than the source has).
 * Portrait crop: in a box narrower than 9:16 both files are scaled to the box HEIGHT, so the 608×1080 crop is exactly
 * as sharp as the 1920×1080 file (it IS its middle) at half the bytes. It is used for boxes narrower than 3:5 –
 * full-bleed heroes decide by the SCREEN (`portrait` option, the CSS media query of the still picture) so the
 * still and the video always show the same framing. Sharpness itself comes from picking a file tall enough:
 * phones used to get a 540p file shown ~4× enlarged.
 */
export type VideoBox = { w: number; h: number; dpr: number };

type Variant = { src: string; height: number; portrait: boolean; clip: string };

const NAME = /-(portrait-)?(\d{3,4})\.mp4$/;

function parse(src: string): Variant {
  const m = NAME.exec(src);
  return { src, height: m ? Number(m[2]) : 0, portrait: !!m?.[1], clip: m ? src.slice(0, m.index) : src };
}

/** Box narrower than this (width / height) counts as portrait – same ratio as `PORTRAIT_QUERY`. */
const PORTRAIT_BELOW = 0.6;
/** CSS media query of the same rule, for screen-wide (background) videos and their still picture. */
export const PORTRAIT_QUERY = "(max-aspect-ratio: 3/5)";
/** Accept a file up to 3 % smaller than needed (invisible) rather than jumping to a much larger one. */
const SLACK = 0.97;

/** Device pixels of video height needed to fill `box` without upscaling. */
export function neededHeight(box: VideoBox, portrait: boolean): number {
  const drawn = portrait ? Math.max(box.h, (box.w * 16) / 9) : Math.max(box.h, (box.w * 9) / 16);
  return drawn * Math.min(box.dpr || 1, 3);
}

/**
 * Order in which to try the files: the best fit first, then larger ones, then smaller ones, then the other
 * orientation, then other clips (fallbacks) in their given order. Input order is kept for equal sizes.
 */
export function pickVideoSources(sources: readonly string[], box: VideoBox, opts: { portrait?: boolean } = {}): string[] {
  if (sources.length === 0) return [];
  const all = sources.map(parse);
  const main = all[0].clip;
  const own = all.filter((v) => v.clip === main);
  const others = all.filter((v) => v.clip !== main);

  const wantPortrait = (opts.portrait ?? box.w / Math.max(box.h, 1) < PORTRAIT_BELOW) && own.some((v) => v.portrait);
  const order = (list: Variant[], portrait: boolean) => {
    const known = list.filter((v) => v.height > 0).sort((a, b) => a.height - b.height);
    const unknown = list.filter((v) => v.height === 0);
    const need = neededHeight(box, portrait) * SLACK;
    const fit = known.findIndex((v) => v.height >= need);
    const best = fit === -1 ? known.length - 1 : fit;
    const larger = known.slice(best + 1);
    const smaller = known.slice(0, Math.max(best, 0)).reverse();
    return [...(known.length ? [known[best]] : []), ...larger, ...smaller, ...unknown];
  };
  const same = order(own.filter((v) => v.portrait === wantPortrait), wantPortrait);
  const other = order(own.filter((v) => v.portrait !== wantPortrait), !wantPortrait);
  // other clips: landscape copies only make sense as a last resort, largest-fit first as well
  const rest = [...new Set(others.map((v) => v.clip))].flatMap((c) => order(others.filter((v) => v.clip === c && !v.portrait), false));
  return [...same, ...other, ...rest].map((v) => v.src);
}

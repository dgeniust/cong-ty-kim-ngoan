import { cn } from "@/lib/utils";

/**
 * Overlay for a hero video that stops after one screen below lg (ONE_SCREEN_VIDEO_BELOW_LG): a short 4rem fade at
 * its lower edge into the section colour, then that plain colour – so the end of the video is not a hard line
 * through the content. Nothing on lg+ and nothing over the rest of the video.
 * `toClass` / `bgClass`: the section background, e.g. "to-brand-950" / "bg-brand-950".
 */
export function HeroVideoEdge({ toClass, bgClass }: { toClass: string; bgClass: string }) {
  return (
    <>
      <div className={cn("absolute inset-x-0 top-[calc(min(100%,100svh)-4rem)] h-16 bg-linear-to-b from-transparent lg:hidden", toClass)} />
      <div className={cn("absolute inset-x-0 top-[min(100%,100svh)] bottom-0 lg:hidden", bgClass)} />
    </>
  );
}

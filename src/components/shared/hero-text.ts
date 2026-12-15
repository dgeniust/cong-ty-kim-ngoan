/**
 * Full-width video heroes (Phân bón, Lốp xe, Sắt thép) have NO darkening or blurring layer over the video – it made
 * the clips look dark and dull. White text stays readable with a soft shadow on the letters only, inherited by every
 * text in the hero; elements with their own solid background (buttons, search box) switch it off with NO_SHADOW.
 */
export const HERO_TEXT_SHADOW = "[text-shadow:0_1px_2px_rgb(0_0_0/0.55),0_2px_14px_rgb(0_0_0/0.45)]";
/**
 * Stronger halo for clips with very bright areas right behind the text (Sắt thép: the white welding arc) –
 * still only around the letters, the video itself stays untouched.
 */
export const HERO_TEXT_SHADOW_STRONG = "[text-shadow:0_1px_3px_rgb(0_0_0/0.75),0_0_18px_rgb(0_0_0/0.6),0_0_36px_rgb(0_0_0/0.45)]";
export const NO_SHADOW = "[text-shadow:none]";

/**
 * Below lg a stacked hero is often taller than the screen; a video covering all of it is enlarged ×2–3 and looks
 * blurry. There it covers ONE screen at the top (never more than the section) – add to `videoClassName`.
 * HeroVideoEdge (overlay) fades that lower edge into the section colour.
 */
export const ONE_SCREEN_VIDEO_BELOW_LG = "max-lg:!bottom-auto max-lg:!h-[min(100%,100svh)]";

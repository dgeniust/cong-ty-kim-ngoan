import type { DetailTheme } from "./context";

/**
 * Class names per site theme for the shared product-detail blocks.
 * `pb` = fertilizer site (brand / ink / sun palette), `v` = tyre & steel sites (`--v-*` variables set by
 * `.theme-lopxe` / `.theme-satthep`). Blocks pick their colours from here, never hard-code a palette.
 */
export const DETAIL_THEME: Record<
  DetailTheme,
  {
    fg: string;
    mute: string;
    accent: string;
    card: string;
    raise: string;
    line: string;
    radius: string;
    /** Main call to action (quote request). */
    primary: string;
    /** Secondary action (hotline). */
    secondary: string;
    /** Low-emphasis action / link. */
    quiet: string;
    iconBox: string;
    band: string;
    /** Set explicitly: the global heading colour (dark) would otherwise win on the dark band. */
    bandTitle: string;
    bandMute: string;
    bandPrimary: string;
    bandSecondary: string;
  }
> = {
  pb: {
    fg: "text-brand-900",
    mute: "text-ink-muted",
    accent: "text-brand-700",
    card: "bg-white",
    raise: "bg-surface",
    line: "border-brand-900/10",
    radius: "rounded-2xl",
    primary: "bg-sun-300 text-brand-950 hover:bg-sun-200",
    secondary: "bg-brand-900 text-white hover:bg-brand-800",
    quiet: "text-brand-800 ring-1 ring-brand-900/15 hover:bg-brand-50",
    iconBox: "bg-brand-50 text-brand-700",
    band: "bg-brand-900 text-white",
    bandTitle: "!text-white",
    bandMute: "text-white/75",
    bandPrimary: "bg-sun-300 text-brand-950 hover:bg-sun-200",
    bandSecondary: "bg-white/10 text-white ring-1 ring-white/25 hover:bg-white/20",
  },
  v: {
    fg: "text-v-fg",
    mute: "text-v-mute",
    accent: "text-v-accent",
    card: "bg-v-card",
    raise: "bg-v-raise",
    line: "border-v-line",
    radius: "rounded-xl",
    primary: "bg-v-accent text-v-on-accent hover:bg-v-accent-hover",
    secondary: "bg-v-invert text-v-on-invert hover:opacity-90",
    quiet: "text-v-fg ring-1 ring-v-line hover:bg-v-raise",
    iconBox: "bg-v-tint text-v-on-tint",
    band: "bg-v-invert text-v-on-invert",
    bandTitle: "!text-v-on-invert",
    bandMute: "text-v-on-invert/75",
    bandPrimary: "bg-v-accent text-v-on-accent hover:bg-v-accent-hover",
    bandSecondary: "bg-white/10 text-v-on-invert ring-1 ring-white/25 hover:bg-white/20",
  },
};

/** Shared button shape (size and colour come from the theme). */
export const DETAIL_BUTTON =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-center text-body font-semibold leading-tight transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 [&_svg]:size-[18px] [&_svg]:shrink-0";

/** Zalo brand blue – the same in every theme so the button is recognisable. */
export const ZALO_BUTTON = "bg-[#0068ff] text-white hover:bg-[#0057d6]";

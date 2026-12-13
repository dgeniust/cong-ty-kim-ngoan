import localFont from "next/font/local";

/**
 * Self-hosted fonts via `next/font/local` (files come from the @fontsource packages, so builds
 * need no network access). Only the handwritten face is loaded here now. Fontsource ships each weight as two subset files: basic Latin and the
 * Vietnamese additions (ă, ơ, ư, ạ…). They are declared as two families with matching
 * `unicode-range`s and stacked in `--font-sans` (Vietnamese first: the Latin variable already ends with its metric-adjusted
 * fallback, which would otherwise catch Vietnamese glyphs), so the browser picks every glyph from the right
 * file and only downloads the subsets a page actually uses.
 *
 * next/font adds `<link rel="preload">` for these files and generates a size-adjusted local
 * fallback, which keeps layout shift low while the web font loads.
 */

// Font loader options must be inline literals (no shared constants).

// Be Vietnam Pro (the body/heading face) is declared in app/globals.css – see the note there.

/** Handwritten face for pull quotes on the fertilizer site only; not preloaded. */
export const dancingScript = localFont({
  src: [
    { path: "../../node_modules/@fontsource/dancing-script/files/dancing-script-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "../../node_modules/@fontsource/dancing-script/files/dancing-script-vietnamese-600-normal.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-dancing-script",
  display: "swap",
  preload: false,
  fallback: ["cursive"],
});

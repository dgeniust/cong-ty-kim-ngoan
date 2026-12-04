/**
 * Rich-text format shared by the editor, the sanitizer and the pages (safe for server AND browser bundles).
 *
 * Storage: rich text is stored as an HTML string (e.g. the backend's `long_description`). Older records and
 * other clients (Swagger, scripts) may still hold PLAIN text – "one line = one paragraph" – so every reader
 * goes through {@link toRichHtml}, which accepts both.
 *
 * The allowed vocabulary is deliberately small (what a product description needs): paragraphs, two heading
 * levels, bold / italic / underline / strike, lists, quotes, links, horizontal rules and tables.
 * Headings start at h3 because the pages already render the section title as h2.
 */

/** Heading levels the editor offers. Pasted h1/h2 are demoted to h3 by the sanitizer. */
export const RICH_HEADING_LEVELS = [3, 4] as const;

/** Tags kept by the sanitizer. Anything else is removed (its text content is kept). */
export const RICH_ALLOWED_TAGS = [
  "p", "br", "h3", "h4",
  "strong", "b", "em", "i", "u", "s",
  "a",
  "ul", "ol", "li",
  "blockquote", "hr",
  "table", "thead", "tbody", "tr", "th", "td",
] as const;

/**
 * "article" profile (news): everything above, plus what a flexible article needs –
 * section headings (h2), highlight, sub/superscript (K₂O, P₂O₅, m²), text alignment, images (by link) and
 * YouTube videos. Products keep the small "product" profile.
 */
export type RichProfile = "product" | "article";
export const ARTICLE_HEADING_LEVELS = [2, 3, 4] as const;
export const ARTICLE_EXTRA_TAGS = ["h2", "mark", "sub", "sup", "img", "iframe", "div"] as const;
/** Image widths offered in the editor (stored as `data-size`). */
export const IMAGE_SIZES = ["small", "medium", "full"] as const;
/** Only these hosts may be embedded as a video (iframe). */
export const VIDEO_EMBED = /^https:\/\/(www\.)?(youtube\.com|youtube-nocookie\.com)\/embed\/[\w-]{6,}(\?[\w=&-]*)?$/;
/** Image `src` accepted in articles: https links and files of this website (`/…`). */
export const IMAGE_SRC = /^(https:\/\/[^\s"'<>]+|\/(?!\/)[^\s"'<>]*)$/;
export const TEXT_ALIGNS = ["left", "center", "right", "justify"] as const;

/** Link schemes allowed in `href` (no `javascript:`, `data:`…). */
export const RICH_LINK_SCHEMES = ["http", "https", "mailto", "tel"] as const;

/** Upper bound for a stored rich-text value (characters of HTML). Plenty for a long product description. */
export const RICH_TEXT_MAX_LENGTH = 100_000;

const HTML_TAG = /<\/?(p|br|h[1-6]|ul|ol|li|strong|b|em|i|u|s|a|blockquote|hr|table|thead|tbody|tr|th|td|div|span|img|iframe|mark|sub|sup|figure)\b[^>]*>/i;

/** `true` when `value` already contains HTML markup (rather than legacy plain text). */
export function isRichHtml(value: string): boolean {
  return HTML_TAG.test(value);
}

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * Legacy plain text → HTML.
 * Input: text where every non-empty line is a paragraph (the previous admin format, also what other
 * clients typically send). Output: one escaped `<p>` per non-empty line, or `""` for blank input.
 */
export function plainTextToHtml(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => `<p>${escapeHtml(line)}</p>`)
    .join("");
}

/**
 * Any stored value (HTML or legacy plain text, possibly `null`) → HTML for the editor / renderer.
 * HTML is returned unchanged here – it is SANITIZED where it is rendered or saved (sanitize.server.ts).
 */
export function toRichHtml(value: string | null | undefined): string {
  const v = (value ?? "").trim();
  if (!v) return "";
  return isRichHtml(v) ? v : plainTextToHtml(v);
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", apos: "'", nbsp: " " };

/**
 * Rich text → readable plain text (meta descriptions, JSON-LD, search snippets, emptiness checks).
 * Block ends become spaces so words from neighbouring paragraphs/cells do not stick together.
 */
export function richTextToPlain(value: string | null | undefined): string {
  return toRichHtml(value)
    // drop non-content elements WITH their text (a pasted <script>/<style> must not leak into meta tags)
    .replace(/<(script|style|template|noscript|iframe|object)\b[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<\/(p|h[1-6]|li|blockquote|tr|th|td)>|<br\s*\/?>|<hr\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&(amp|lt|gt|quot|#39|apos|nbsp);/g, (_, e: string) => ENTITIES[e] ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

/** `true` when the value has no visible text (e.g. the editor's empty `<p></p>`). */
export function isRichTextEmpty(value: string | null | undefined): boolean {
  return richTextToPlain(value).length === 0 && !/<(hr|table|img|iframe)\b/i.test(value ?? "");
}

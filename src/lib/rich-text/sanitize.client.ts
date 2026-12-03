import DOMPurify from "dompurify";
import { RICH_ALLOWED_TAGS, RICH_LINK_SCHEMES, isRichTextEmpty, toRichHtml } from "./format";

/**
 * Browser-side twin of `sanitize.server.ts`, for previews rendered in the admin (no server round-trip).
 * Same allowlist (tags, `href` / `colspan` / `rowspan` only, http(s) / mailto / tel links), implemented
 * with DOMPurify because sanitize-html is a Node library. Public pages keep using the server sanitizer.
 *
 * Input: HTML or legacy plain text. Output: safe HTML, or `""` when there is no visible content.
 */
const SCHEMES = new RegExp(`^(?:${RICH_LINK_SCHEMES.join("|")}):`, "i");

export function sanitizeRichTextClient(value: string | null | undefined): string {
  if (typeof window === "undefined") return "";
  const clean = DOMPurify.sanitize(toRichHtml(value), {
    ALLOWED_TAGS: [...RICH_ALLOWED_TAGS],
    ALLOWED_ATTR: ["href", "colspan", "rowspan"],
    ALLOWED_URI_REGEXP: SCHEMES,
    KEEP_CONTENT: true,
  })
    .replace(/<h[12]>/gi, "<h3>")
    .replace(/<\/h[12]>/gi, "</h3>")
    .replace(/<p>(\s|&nbsp;|<br\s*\/?>)*<\/p>/gi, "")
    .trim();
  return isRichTextEmpty(clean) ? "" : clean;
}

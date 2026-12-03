import "server-only";
import sanitizeHtml from "sanitize-html";
import { RICH_ALLOWED_TAGS, RICH_LINK_SCHEMES, isRichTextEmpty, toRichHtml } from "./format";

/**
 * Server-side HTML sanitizer for rich text (XSS protection).
 *
 * Why: the backend stores `long_description` as an opaque string and does NOT sanitize it
 * (FRONTEND_API_INTEGRATION.md §1.6, §4 "GET /news/{slug}"), and other clients can write it. Every value is
 * therefore cleaned twice: before it is SAVED from the admin, and again before it is RENDERED.
 *
 * Policy (allowlist – everything else is dropped, text content is kept):
 *  - tags: see `RICH_ALLOWED_TAGS` (format.ts); `h1`/`h2` are demoted to `h3` (the page owns h1/h2);
 *  - attributes: only `href` on links and `colspan`/`rowspan` on table cells – no `style`, `class`, `id`
 *    or event handlers (`on*`), so pasted Word/web formatting cannot break the page design;
 *  - links: absolute http(s), mailto and tel only; external links open in a new tab with
 *    `rel="noopener noreferrer nofollow"`. A link with any other target (javascript:, data:, relative or
 *    protocol-relative URLs) is turned back into plain text – the words are kept, the link is not.
 */
const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [...RICH_ALLOWED_TAGS],
  allowedAttributes: { a: ["href", "target", "rel"], th: ["colspan", "rowspan"], td: ["colspan", "rowspan"] },
  allowedSchemes: [...RICH_LINK_SCHEMES],
  allowedSchemesAppliedToAttributes: ["href"],
  allowProtocolRelative: false,
  disallowedTagsMode: "discard",
  transformTags: {
    h1: "h3",
    h2: "h3",
    h5: "h4",
    h6: "h4",
    a: (tagName, input) => {
      const href = (input.href ?? "").trim();
      const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(href)?.[1]?.toLowerCase();
      // unsafe or missing target → plain text: `span` is not allowed, so it is unwrapped and the words stay
      if (!scheme || !(RICH_LINK_SCHEMES as readonly string[]).includes(scheme)) return { tagName: "span", attribs: {} };
      const attribs: sanitizeHtml.Attributes =
        scheme === "http" || scheme === "https" ? { href, target: "_blank", rel: "noopener noreferrer nofollow" } : { href };
      return { tagName, attribs };
    },
  },
};

/**
 * Clean a stored value for rendering or saving.
 *
 * Input: HTML or legacy plain text (or nothing). Output: safe HTML limited to the policy above, or `""` when
 * there is no visible content (so callers can hide an empty "Description" block).
 */
export function sanitizeRichText(value: string | null | undefined): string {
  const clean = sanitizeHtml(toRichHtml(value), OPTIONS)
    // empty paragraphs (the editor's trailing line, repeated Enter presses) add no content – drop them
    .replace(/<p>(\s|&nbsp;|<br\s*\/?>)*<\/p>/gi, "")
    .trim();
  return isRichTextEmpty(clean) ? "" : clean;
}

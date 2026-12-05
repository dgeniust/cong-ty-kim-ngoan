import "server-only";
import sanitizeHtml from "sanitize-html";
import { ARTICLE_EXTRA_TAGS, IMAGE_ATTRS, IMAGE_SIZES, IMAGE_SRC, RICH_ALLOWED_TAGS, RICH_LINK_SCHEMES, TEXT_ALIGNS, VIDEO_EMBED, isRichTextEmpty, toRichHtml, type RichProfile } from "./format";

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
 *
 * Both profiles allow `img` with an https://, same-site `/…` or `data:image/…;base64` (image stored as text) src,
 * `alt`, `title`, `data-size` (small/medium/full), numeric `width`/`height` and lazy loading.
 *
 * "article" profile (news) additionally allows: h2, mark, sub, sup; `text-align` (left/center/right/justify)
 * as the ONLY style on p/h2/h3/h4; YouTube embeds (`div[data-youtube-video] > iframe`, youtube(-nocookie)
 * .com/embed/… only, sandbox-free but no other host can be framed). Anything else is removed as above.
 */
/** img: validated src, size class, real pixel size (avoids layout shift), lazy loading. */
const cleanImage = (tagName: string, a: sanitizeHtml.Attributes): sanitizeHtml.Tag => {
  const src = (a.src ?? "").trim();
  if (!IMAGE_SRC.test(src)) return { tagName, attribs: {} }; // dropped by exclusiveFilter
  const size = (IMAGE_SIZES as readonly string[]).includes(a["data-size"] ?? "") ? a["data-size"] : "full";
  const px = (v: string | undefined) => (v && /^\d{1,5}$/.test(v) ? { v } : undefined);
  const width = px(a.width);
  const height = px(a.height);
  return {
    tagName,
    attribs: {
      src,
      alt: (a.alt ?? "").slice(0, 300),
      ...(a.title ? { title: a.title.slice(0, 300) } : {}),
      "data-size": size,
      ...(width && height ? { width: width.v, height: height.v } : {}),
      loading: "lazy",
      decoding: "async",
    },
  };
};

const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [...RICH_ALLOWED_TAGS, "img"],
  allowedAttributes: { a: ["href", "target", "rel"], th: ["colspan", "rowspan"], td: ["colspan", "rowspan"], img: [...IMAGE_ATTRS] },
  allowedSchemes: [...RICH_LINK_SCHEMES],
  allowedSchemesByTag: { img: ["https", "data"] },
  allowedSchemesAppliedToAttributes: ["href", "src"],
  // images whose source was rejected are removed entirely
  exclusiveFilter: (frame) => frame.tag === "img" && !frame.attribs.src,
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
      // unsafe or missing target → an <a> without href (plain, non-clickable text). Renaming it to a dropped tag
      // (span) made sanitize-html close a FOLLOWING valid link with </span>.
      if (!scheme || !(RICH_LINK_SCHEMES as readonly string[]).includes(scheme)) return { tagName, attribs: {} };
      const attribs: sanitizeHtml.Attributes =
        scheme === "http" || scheme === "https" ? { href, target: "_blank", rel: "noopener noreferrer nofollow" } : { href };
      return { tagName, attribs };
    },
    img: cleanImage,
  },
};

const ALIGN_STYLE = { "text-align": [new RegExp(`^(${TEXT_ALIGNS.join("|")})$`)] };

const ARTICLE_OPTIONS: sanitizeHtml.IOptions = {
  ...OPTIONS,
  allowedTags: [...RICH_ALLOWED_TAGS, ...ARTICLE_EXTRA_TAGS],
  allowedAttributes: {
    ...(OPTIONS.allowedAttributes as Record<string, string[]>),
    p: ["style"],
    h2: ["style"],
    h3: ["style"],
    h4: ["style"],
    img: [...IMAGE_ATTRS],
    div: ["data-youtube-video"],
    iframe: ["src", "allowfullscreen", "title", "loading", "referrerpolicy", "allow"],
  },
  allowedStyles: { p: ALIGN_STYLE, h2: ALIGN_STYLE, h3: ALIGN_STYLE, h4: ALIGN_STYLE },
  allowedSchemesByTag: { img: ["https", "data"], iframe: ["https"] },
  allowedSchemesAppliedToAttributes: ["href", "src"],
  allowedIframeHostnames: ["www.youtube.com", "youtube.com", "www.youtube-nocookie.com", "youtube-nocookie.com"],
  transformTags: {
    ...OPTIONS.transformTags,
    // the product transforms demote h2 → h3; articles keep h2 as section headings
    h1: "h2",
    h2: "h2",
    h5: "h4",
    h6: "h4",
    img: cleanImage,
    iframe: (tagName, a): sanitizeHtml.Tag => {
      const src = (a.src ?? "").trim();
      if (!VIDEO_EMBED.test(src)) return { tagName, attribs: {} }; // dropped by exclusiveFilter
      return { tagName, attribs: { src, title: a.title || "Video", loading: "lazy", allowfullscreen: "", referrerpolicy: "strict-origin-when-cross-origin", allow: "accelerometer; encrypted-media; gyroscope; picture-in-picture" } };
    },
    div: (tagName, a): sanitizeHtml.Tag => ("data-youtube-video" in a ? { tagName, attribs: { "data-youtube-video": "" } } : { tagName: "span", attribs: {} }),
  },
  // images / videos whose source was rejected above are removed entirely
  exclusiveFilter: (frame) => (frame.tag === "img" || frame.tag === "iframe") && !frame.attribs.src,
};

/**
 * Clean a stored value for rendering or saving.
 *
 * Input: HTML or legacy plain text (or nothing). Output: safe HTML limited to the policy above, or `""` when
 * there is no visible content (so callers can hide an empty "Description" block).
 */
export function sanitizeRichText(value: string | null | undefined, profile: RichProfile = "product"): string {
  const clean = sanitizeHtml(toRichHtml(value), profile === "article" ? ARTICLE_OPTIONS : OPTIONS)
    // empty paragraphs (the editor's trailing line, repeated Enter presses) add no content – drop them
    .replace(/<p>(\s|&nbsp;|<br\s*\/?>)*<\/p>/gi, "")
    .trim();
  return isRichTextEmpty(clean) ? "" : closeHeadingGaps(clean, profile === "article" ? 2 : 3);
}

/**
 * Headings must not skip levels (WCAG / Lighthouse "heading-order"): the page section title is one level
 * above `top`, so a text that only uses "Tiêu đề nhỏ" (h4) under the h2 "Mô tả" gets it as h3.
 * The levels actually used are renumbered consecutively from `top`, keeping their order (h2,h4 → h2,h3).
 */
function closeHeadingGaps(html: string, top: number): string {
  const used = [...new Set([...html.matchAll(/<h([2-6])\b/gi)].map((m) => Number(m[1])))].sort();
  const map = new Map(used.map((level, i) => [level, Math.min(top + i, 6)]));
  if (used.every((level) => map.get(level) === level)) return html;
  return html.replace(/<(\/?)h([2-6])\b/gi, (_, slash: string, level: string) => `<${slash}h${map.get(Number(level))}`);
}

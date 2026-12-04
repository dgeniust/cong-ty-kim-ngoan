import DOMPurify from "dompurify";
import { ARTICLE_EXTRA_TAGS, IMAGE_SIZES, IMAGE_SRC, RICH_ALLOWED_TAGS, RICH_LINK_SCHEMES, TEXT_ALIGNS, VIDEO_EMBED, isRichTextEmpty, toRichHtml, type RichProfile } from "./format";

/**
 * Browser-side twin of `sanitize.server.ts`, for previews rendered in the admin and for what the admin
 * sends to the backend. Same allowlists per profile ("product" / "article"), implemented with DOMPurify
 * because sanitize-html is a Node library. Public pages always use the server sanitizer.
 *
 * Input: HTML or legacy plain text. Output: safe HTML, or `""` when there is no visible content.
 */
const SCHEMES = new RegExp(`^(?:${RICH_LINK_SCHEMES.join("|")}):|^/(?!/)`, "i");
const ALIGN = new RegExp(`^text-align:\\s*(${TEXT_ALIGNS.join("|")});?$`, "i");

let hooked = false;
/** Article-only post-processing: validate img / iframe / style values the attribute allowlist cannot express. */
function hookArticle() {
  if (hooked) return;
  hooked = true;
  DOMPurify.addHook("uponSanitizeElement", (node, data) => {
    if (!(node instanceof Element)) return;
    if (data.tagName === "iframe" && !VIDEO_EMBED.test(node.getAttribute("src") ?? "")) node.remove();
    if (data.tagName === "img" && !IMAGE_SRC.test(node.getAttribute("src") ?? "")) node.remove();
  });
  DOMPurify.addHook("afterSanitizeAttributes", (node) => {
    if (!(node instanceof Element)) return;
    const style = node.getAttribute("style");
    if (style !== null && !ALIGN.test(style.trim())) node.removeAttribute("style");
    if (node.tagName === "IMG") {
      const size = node.getAttribute("data-size") ?? "";
      node.setAttribute("data-size", (IMAGE_SIZES as readonly string[]).includes(size) ? size : "full");
      node.setAttribute("loading", "lazy");
    }
    if (node.tagName === "IFRAME") node.setAttribute("allowfullscreen", "");
  });
}

export function sanitizeRichTextClient(value: string | null | undefined, profile: RichProfile = "product"): string {
  if (typeof window === "undefined") return "";
  const article = profile === "article";
  if (article) hookArticle();
  const clean = DOMPurify.sanitize(toRichHtml(value), {
    ALLOWED_TAGS: article ? [...RICH_ALLOWED_TAGS, ...ARTICLE_EXTRA_TAGS] : [...RICH_ALLOWED_TAGS],
    ALLOWED_ATTR: article ? ["href", "colspan", "rowspan", "style", "src", "alt", "title", "data-size", "data-youtube-video", "allowfullscreen", "loading"] : ["href", "colspan", "rowspan"],
    ALLOWED_URI_REGEXP: article ? /^(?:https:|http:|mailto:|tel:|\/(?!\/))/i : SCHEMES,
    ADD_TAGS: article ? ["iframe"] : [],
    KEEP_CONTENT: true,
  })
    .replace(article ? /<h1(\s[^>]*)?>/gi : /<h[12](\s[^>]*)?>/gi, article ? "<h2$1>" : "<h3$1>")
    .replace(article ? /<\/h1>/gi : /<\/h[12]>/gi, article ? "</h2>" : "</h3>")
    .replace(/<p>(\s|&nbsp;|<br\s*\/?>)*<\/p>/gi, "")
    .trim();
  return isRichTextEmpty(clean) ? "" : clean;
}

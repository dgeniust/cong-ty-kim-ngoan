import { sanitizeRichText } from "@/lib/rich-text/sanitize.server";
import { RichTextHtml } from "./rich-text-html";

/**
 * Renders stored rich text (HTML or legacy plain text) on a public page. Server Component.
 *
 * Input: `html` – the raw stored value (e.g. a product's `long_description`); `className` – extra classes
 * (colour, max width…). Output: the content sanitized on the server (lib/rich-text/sanitize.server.ts) and
 * styled by the shared `.rich-text` typography (globals.css), or nothing when there is no visible text.
 *
 * `dangerouslySetInnerHTML` is safe here ONLY because the value has just been sanitized with an allowlist;
 * never pass unsanitized HTML to it.
 */
export function RichTextContent({ html, className }: { html: string | null | undefined; className?: string }) {
  return <RichTextHtml safeHtml={sanitizeRichText(html)} className={className} />;
}

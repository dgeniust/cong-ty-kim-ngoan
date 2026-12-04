/**
 * Old block content (p / h2 / ul / quote / img – the first article editor) → article HTML.
 * Used to open news written before the rich editor existed, so nothing is lost when it is edited again.
 * Text is escaped; the result is still sanitized wherever it is saved or rendered.
 */
import type { ArticleBlock } from "@/types/phanbon";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function blocksToHtml(blocks: ArticleBlock[]): string {
  return blocks
    .map((b) => {
      switch (b.type) {
        case "p":
          return `<p>${esc(b.text)}</p>`;
        case "h2":
          return `<h2>${esc(b.text)}</h2>`;
        case "ul":
          return `<ul>${b.items.map((i) => `<li><p>${esc(i)}</p></li>`).join("")}</ul>`;
        case "quote":
          return `<blockquote><p>${esc(b.text)}</p></blockquote>`;
        case "img":
          return `<img src="${esc(b.src)}" alt="${esc(b.caption ?? "")}" data-size="full">${b.caption ? `<p style="text-align: center"><em>${esc(b.caption)}</em></p>` : ""}`;
      }
    })
    .join("");
}

/**
 * Lossless-enough bridge between the app's article blocks and the backend's plain-string `content`
 * (News.content has no defined format, FRONTEND_API_INTEGRATION.md §4). The admin keeps editing blocks;
 * they are stored in the backend as a small Markdown-like text and parsed back on read:
 *
 *   paragraph            → text, blocks separated by a blank line
 *   h2                   → "## Heading"
 *   ul                   → one "- item" per line
 *   quote                → "> text"
 *   img                  → "![caption](src)"
 *
 * Any other text (e.g. written directly in Swagger) becomes paragraphs, so nothing is lost or executed:
 * the result is rendered by React as text, never as HTML.
 */
import type { ArticleBlock } from "@/types/phanbon";

/**
 * Editor blocks → the plain-text `content` stored by the backend.
 * Format (Markdown-like): blocks separated by a blank line; `## ` = heading, lines starting with `- ` = list,
 * `> ` = quote; other block types are written as described in the switch below.
 * Input: the editor's blocks. Output: the content string. {@link decodeContent} is the inverse.
 */
export function encodeBlocks(blocks: ArticleBlock[]): string {
  return blocks
    .map((b) => {
      switch (b.type) {
        case "p":
          return b.text.trim();
        case "h2":
          return `## ${b.text.trim()}`;
        case "ul":
          return b.items.map((i) => `- ${i.trim()}`).join("\n");
        case "quote":
          return `> ${b.text.trim().replace(/\n+/g, " ")}`;
        case "img":
          return `![${(b.caption ?? "").replace(/[\[\]\n]/g, " ").trim()}](${b.src.trim()})`;
      }
    })
    .filter(Boolean)
    .join("\n\n");
}

const IMG = /^!\[([^\]]*)\]\((\S+)\)$/;

/**
 * Backend `content` string → editor/render blocks (inverse of {@link encodeBlocks}).
 * Also accepts text written by other clients: Windows line breaks are normalised and empty blocks dropped.
 */
export function decodeContent(content: string): ArticleBlock[] {
  return content
    .replace(/\r\n?/g, "\n")
    .split(/\n{2,}/)
    .map((raw) => raw.trim())
    .filter(Boolean)
    .map((block): ArticleBlock => {
      const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
      if (lines.length === 1 && block.startsWith("## ")) return { type: "h2", text: block.slice(3).trim() };
      if (lines.length === 1 && block.startsWith("> ")) return { type: "quote", text: block.slice(2).trim() };
      const img = lines.length === 1 ? IMG.exec(block) : null;
      if (img && (img[2].startsWith("/") || /^https?:\/\//.test(img[2]))) return { type: "img", src: img[2], caption: img[1] || undefined };
      if (lines.every((l) => /^[-•]\s+/.test(l))) return { type: "ul", items: lines.map((l) => l.replace(/^[-•]\s+/, "")) };
      return { type: "p", text: lines.join("\n") };
    });
}

/** First paragraph, trimmed to ~`max` chars – fallback excerpt when the backend has none. */
export function excerptFromBlocks(blocks: ArticleBlock[], max = 220): string {
  const text = blocks.find((b) => b.type === "p")?.text.replace(/\s+/g, " ").trim() ?? "";
  if (text.length <= max) return text;
  const cut = text.lastIndexOf(" ", max);
  return `${text.slice(0, cut > 0 ? cut : max)}…`;
}

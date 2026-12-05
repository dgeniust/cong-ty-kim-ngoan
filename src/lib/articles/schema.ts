import { z } from "zod";
import { ART_KINDS } from "@/lib/products/schema";
import { isRichTextEmpty, richTextToPlain, richTextTooLarge } from "@/lib/rich-text/format";

const text = z.string().trim();
const imagePath = text.refine((v) => v.startsWith("/") || /^https?:\/\//.test(v), "Ảnh phải là /đường-dẫn hoặc https://");
/** News covers may also be a `blob:` preview (picked in the admin, uploaded to the backend on save). */
const coverPath = text.refine((v) => v.startsWith("/") || /^https?:\/\//.test(v) || v.startsWith("blob:"), "Ảnh phải là /đường-dẫn hoặc https://");

export const ARTICLE_SITES = ["phanbon", "lopxe", "satthep"] as const;
export type ArticleSite = (typeof ARTICLE_SITES)[number];

/** Fertilizer has three article sections; tyres and steel only have news. */
export const ARTICLE_SECTIONS = ["tin-tuc", "dich-vu", "gioi-thieu"] as const;
export const SECTIONS_BY_SITE: Record<ArticleSite, readonly (typeof ARTICLE_SECTIONS)[number][]> = {
  phanbon: ARTICLE_SECTIONS,
  lopxe: ["tin-tuc"],
  satthep: ["tin-tuc"],
};

/** Content blocks – the same five kinds the article pages already render (types/phanbon.ts → ArticleBlock). */
export const articleBlockSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("p"), text: text.min(1, "Đoạn văn đang trống") }),
  z.object({ type: z.literal("h2"), text: text.min(1, "Tiêu đề phụ đang trống") }),
  z.object({ type: z.literal("ul"), items: z.array(text.min(1)).min(1, "Danh sách cần ít nhất 1 dòng") }),
  z.object({ type: z.literal("quote"), text: text.min(1, "Trích dẫn đang trống") }),
  z.object({ type: z.literal("img"), src: imagePath, caption: text.optional() }),
]);

/** One article of any sector site. `readingMinutes` is recomputed on the server at every save. */
export const articleSchema = z
  .object({
    site: z.enum(ARTICLE_SITES),
    section: z.enum(ARTICLE_SECTIONS),
    slug: text.min(1, "Vui lòng nhập đường dẫn").max(260, "Tối đa 260 ký tự").regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Chỉ gồm chữ thường không dấu, số và dấu gạch ngang"),
    title: text.min(5, "Tiêu đề tối thiểu 5 ký tự").max(240, "Tiêu đề tối đa 240 ký tự"),
    // TODO(BE): excerpt / date / author / tags / art are not stored for news ("tin-tuc") – optional there,
    // still required for the local sections (checked in superRefine below).
    excerpt: text.max(300, "Tóm tắt tối đa 300 ký tự").default(""),
    cover: coverPath.optional(),
    art: z.enum(ART_KINDS).optional(),
    date: text.default(""),
    author: text.default(""),
    readingMinutes: z.number().int().min(1).default(1),
    tags: z.array(text.min(1)).max(6, "Tối đa 6 thẻ").default([]),
    /** Block content – local sections (Giới thiệu, Dịch vụ). */
    content: z.array(articleBlockSchema).default([]),
    /** Rich-text HTML – news ("tin-tuc"), written with the article editor (sanitized "article" profile). */
    html: z
      .string()
      .superRefine((v, ctx) => {
        const tooLarge = richTextTooLarge(v);
        if (tooLarge) ctx.addIssue({ code: "custom", message: tooLarge });
      })
      .optional(),
    /** Draft: saved but not shown on the website. */
    draft: z.boolean().optional(),
  })
  .superRefine((a, ctx) => {
    if (!SECTIONS_BY_SITE[a.site].includes(a.section)) ctx.addIssue({ code: "custom", path: ["section"], message: "Chuyên mục không thuộc chuyên trang này" });
    if (a.section === "tin-tuc") {
      // backend article: only title/slug/body/cover/draft matter
      if (isRichTextEmpty(a.html) && a.content.length === 0) ctx.addIssue({ code: "custom", path: ["html"], message: "Bài viết cần có nội dung" });
      return;
    }
    if (a.content.length === 0) ctx.addIssue({ code: "custom", path: ["content"], message: "Bài viết cần ít nhất 1 khối nội dung" });
    // local sections are stored by the website, which keeps no files: their images are links only
    if (a.cover?.startsWith("blob:")) ctx.addIssue({ code: "custom", path: ["cover"], message: "Mục này chỉ nhận đường dẫn ảnh (https://… hoặc /images/…)" });
    // local sections (Giới thiệu, Dịch vụ) keep their original rules
    if (a.excerpt.length < 10) ctx.addIssue({ code: "custom", path: ["excerpt"], message: "Tóm tắt tối thiểu 10 ký tự" });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(a.date)) ctx.addIssue({ code: "custom", path: ["date"], message: "Ngày không hợp lệ" });
    if (!a.author) ctx.addIssue({ code: "custom", path: ["author"], message: "Bắt buộc" });
    if (a.site === "phanbon" && !a.cover) ctx.addIssue({ code: "custom", path: ["cover"], message: "Cần ảnh bìa" });
  });

export type StoredArticle = z.infer<typeof articleSchema>;

/** ~200 words per minute, never less than 1. `html` (news) is counted when given. */
export function readingMinutes(content: StoredArticle["content"], html?: string) {
  const text = html ? richTextToPlain(html) : content.map((b) => (b.type === "ul" ? b.items.join(" ") : b.type === "img" ? (b.caption ?? "") : b.text)).join(" ");
  const words = text
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

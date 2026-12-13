import type { ArticleSection } from "@/types/phanbon";

/** Names and descriptions of the fertilizer site's article sections (interface labels, not sample content). */
export const articleSections: Record<ArticleSection, { title: string; description: string }> = {
  "gioi-thieu": { title: "Giới thiệu", description: "Câu chuyện, sứ mệnh và đội ngũ Công ty TNHH Kim Ngoan." },
  "dich-vu": { title: "Dịch vụ", description: "Giải pháp và dịch vụ đồng hành cùng nhà nông trên từng mùa vụ." },
  "tin-tuc": { title: "Tin tức", description: "Kiến thức canh tác, kỹ thuật bón phân và tin tức nông nghiệp mới nhất." },
};

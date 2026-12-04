import type { Article, ArticleSection } from "@/types/phanbon";

export const articleSections: Record<ArticleSection, { title: string; description: string }> = {
  "gioi-thieu": { title: "Giới thiệu", description: "Câu chuyện, sứ mệnh và đội ngũ Công ty TNHH Kim Ngoan." },
  "dich-vu": { title: "Dịch vụ", description: "Giải pháp và dịch vụ đồng hành cùng nhà nông trên từng mùa vụ." },
  "tin-tuc": { title: "Tin tức", description: "Kiến thức canh tác, kỹ thuật bón phân và tin tức nông nghiệp mới nhất." },
};

/**
 * Company copy for the fertilizer "Giới thiệu" / "Dịch vụ" sections (the backend has no such resource) – seed of the
 * local article store. News ("Tin tức") is served by the backend only, so no sample news lives here.
 */
/**
 * ⚠ DEFAULT value. Editable in Admin → Bài viết → Phân bón (mục Giới thiệu / Dịch vụ; Tin tức nằm ở API news); the saved value is stored in the backend under the common
 * key "web.phanbon.articles" and REPLACES this one on the website (lib/common/registry.ts). Used only until something is
 * saved, or when the backend cannot be reached.
 */
export const articles: Article[] = [
  {
    slug: "tu-van-ky-thuat-tai-vuon",
    section: "dich-vu",
    title: "Tư vấn kỹ thuật tại vườn miễn phí",
    excerpt: "Kỹ thuật viên đến tận vườn khảo sát, đánh giá tình trạng cây và đất để đưa ra phác đồ dinh dưỡng phù hợp.",
    cover: "/tmp-img.jpg",
    date: "2026-08-20",
    author: "Kim Ngoan",
    readingMinutes: 3,
    tags: ["Tư vấn", "Dịch vụ"],
    content: [
      { type: "p", text: "Mỗi vườn có điều kiện đất, giống và tuổi cây khác nhau. Vì vậy, Kim Ngoan cung cấp dịch vụ tư vấn trực tiếp tại vườn." },
      { type: "h2", text: "Quy trình" },
      { type: "ul", items: ["Đăng ký qua hotline hoặc form liên hệ.", "Kỹ thuật viên hẹn lịch và đến khảo sát.", "Đưa ra phác đồ dinh dưỡng – phòng trừ sâu bệnh.", "Theo dõi và hỗ trợ trong suốt mùa vụ."] },
    ],
  },
  {
    slug: "giao-hang-tan-noi",
    section: "dich-vu",
    title: "Giao hàng tận nơi khu vực Đồng Nai – Bình Phước",
    excerpt: "Đặt hàng qua điện thoại, giao tận vườn nhanh chóng, đúng hẹn với chi phí hợp lý.",
    cover: "/tmp-img.jpg",
    date: "2026-07-12",
    author: "Kim Ngoan",
    readingMinutes: 2,
    tags: ["Giao hàng", "Dịch vụ"],
    content: [
      { type: "p", text: "Đội xe của Kim Ngoan hỗ trợ giao hàng tận nơi cho bà con trong khu vực, đặc biệt với các đơn hàng số lượng lớn." },
    ],
  },
  {
    slug: "cau-chuyen-kim-ngoan",
    section: "gioi-thieu",
    title: "Câu chuyện Kim Ngoan – Đồng hành cùng nhà nông",
    excerpt: "Từ một cửa hàng vật tư nhỏ, Kim Ngoan đã trở thành đại lý phân bón uy tín được bà con tin tưởng.",
    cover: "/tmp-img.jpg",
    date: "2026-06-01",
    author: "Kim Ngoan",
    readingMinutes: 4,
    tags: ["Về chúng tôi"],
    content: [
      { type: "p", text: "Kim Ngoan bắt đầu với mong muốn mang đến cho bà con nông dân những sản phẩm chất lượng, giá cả hợp lý và sự tư vấn tận tâm." },
      { type: "quote", text: "Chất lượng tạo nên niềm tin." },
      { type: "h2", text: "Sứ mệnh" },
      { type: "p", text: "Đồng hành cùng nhà nông vì một nền nông nghiệp bền vững, giúp mỗi mùa vụ đều bội thu." },
      { type: "h2", text: "Giá trị cốt lõi" },
      { type: "ul", items: ["Uy tín", "Tận tâm", "Chuyên nghiệp", "Bền vững"] },
    ],
  },
  {
    slug: "doi-ngu-ky-thuat",
    section: "gioi-thieu",
    title: "Đội ngũ kỹ thuật giàu kinh nghiệm",
    excerpt: "Đội ngũ kỹ sư nông nghiệp luôn sẵn sàng hỗ trợ bà con giải quyết các vấn đề trên đồng ruộng.",
    cover: "/tmp-img.jpg",
    date: "2026-05-10",
    author: "Kim Ngoan",
    readingMinutes: 2,
    tags: ["Về chúng tôi", "Đội ngũ"],
    content: [{ type: "p", text: "Các kỹ thuật viên của Kim Ngoan thường xuyên được đào tạo, cập nhật kiến thức canh tác mới." }],
  },
];

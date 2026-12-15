/**
 * Text of the fertilizer home page sections, as shown today. Admin → Nội dung trang phân bón edits it
 * ("web.phanbon.content" → `sections`); a field left EMPTY there keeps the text below (lib/content/sections.ts).
 */
export const PHANBON_SECTIONS = {
  /** words over the hero video */
  hero: {
    title: "Phân bón, thuốc BVTV",
    highlight: "đúng cho từng vườn",
    description:
      "Phân NPK, hữu cơ, vi sinh và thuốc bảo vệ thực vật cho cà phê, cao su, sầu riêng, tiêu, lúa, cây ăn trái và rau màu. Tư vấn đúng loại, giao tận vườn.",
    ctaLabel: "Xem tất cả sản phẩm",
    ctaHref: "/phanbon/san-pham",
  },
  /** 01 Theo cây trồng */
  crops: {
    title: "Chọn cây của vườn,",
    highlight: "xem phân hợp",
    lead: "Bấm vào cây đang trồng để xem ảnh vườn và ba sản phẩm thường dùng cho cây đó. Lựa chọn được ghi nhớ cho lần sau.",
  },
  /** 02 Bác sĩ cây trồng */
  doctor: {
    title: "Cây có dấu hiệu lạ? Xem nguyên nhân trong 2 bước",
    highlight: "",
    lead: "Chọn chỗ cây đang bị và dấu hiệu giống nhất để xem nguyên nhân thường gặp, cách xử lý và loại phân, thuốc phù hợp.",
  },
  /** 03 Sản phẩm */
  products: {
    title: "Đọc bao phân trước khi mua",
    highlight: "",
    lead: "Mỗi thẻ là nhãn bao thu gọn: tỉ lệ đạm – lân – kali, cây phù hợp và quy cách đóng bao.",
  },
  /** 07 Kiến thức canh tác */
  news: { title: "Kỹ thuật từ đội ngũ Kim Ngoan", highlight: "", lead: "" },
};

export type PhanbonSections = typeof PHANBON_SECTIONS;

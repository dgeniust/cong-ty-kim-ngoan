import type { CatalogContent } from "@/types/catalog";

// Categories and products of this site come from the backend only (lib/data/catalog.ts).
// The sample arrays that used to live here were removed (v1.1: no mock data for backend-backed entities).

/** Default home-page copy of this site (editable in the admin). */
/**
 * ⚠ DEFAULT value. Editable in Admin → Nội dung chuyên trang → Sắt thép; the saved value is stored in the backend under the common
 * key "web.satthep.content" and REPLACES this one on the website (lib/common/registry.ts). Used only until something is
 * saved, or when the backend cannot be reached.
 */
export const content: CatalogContent = {
  hero: {
    eyebrow: "Tôn – sắt thép xây dựng",
    title: "Sắt thép, tôn lợp cho",
    highlight: "nhà ở, nhà xưởng",
    description: "Thép xây dựng, thép hình, ống – hộp, tôn lợp và thép tấm. Gửi danh sách vật tư hoặc bản vẽ, Kim Ngoan tính khối lượng và báo giá theo thời điểm.",
    stats: [
      { value: "5", label: "Nhóm vật tư thép" },
      { value: "CO/CQ", label: "Chứng từ chất lượng theo lô" },
      { value: "7h – 17h", label: "Nhận báo giá tất cả các ngày" },
    ],
  },
  usps: [
    { title: "Hàng chính phẩm", description: "Thép, tôn lấy từ nhà máy và đại lý, có chứng từ chất lượng (CO/CQ) theo lô." },
    { title: "Báo giá theo thời điểm", description: "Giá thép đổi theo nhà máy. Chúng tôi báo giá khi nhận danh sách, ghi rõ quy cách và khối lượng." },
    { title: "Cân đủ, đúng quy cách", description: "Giao đúng mác thép, đường kính, độ dày đã báo. Khách được cân thử khi nhận hàng." },
    { title: "Giao tận công trình", description: "Xe giao hàng đến tận chân công trình trong khu vực Chơn Thành và lân cận." },
  ],
  services: [
    { title: "Tính khối lượng", description: "Hỗ trợ tính thép theo bản vẽ hoặc diện tích sàn để đặt đủ, hạn chế dư thừa." },
    { title: "Cắt theo kích thước", description: "Cắt thép, cán sóng tôn theo kích thước công trình khi khách cần." },
    { title: "Giao hàng", description: "Giao tận chân công trình, hẹn giờ theo tiến độ thi công." },
  ],
  about: {
    title: "Vật tư thép cho nhà ở, nhà xưởng",
    paragraphs: [
      "Kim Ngoan cung cấp tôn, sắt thép cho chủ nhà, thợ xây và các đơn vị thi công trong khu vực. Hàng lấy từ nhà máy và tổng kho, có chứng từ đi kèm.",
      "Khối lượng tính theo barem của nhà máy, giao đúng quy cách đã báo, để chủ nhà và thợ yên tâm về vật tư lẫn tiến độ.",
    ],
  },
  sections: {
    categories: { title: "Đủ chủng loại cho", highlight: "phần thô", after: ", kết cấu và mái" },
    genuine: { title: "Nhận biết thép", highlight: "chính phẩm", after: "khi nhận hàng", subtitle: "Bốn điểm kiểm tra tại công trình, không cần dụng cụ đặc biệt." },
    tool: { title: "Lập danh sách vật tư, biết trước khối lượng", subtitle: "Ước tính theo diện tích sàn, tính theo số cây hoặc chọn từ danh mục. Gọi hoặc gửi danh sách qua Zalo để nhận báo giá một lần." },
    commitments: { title: "Cân đủ, đúng quy cách,", highlight: "giao đúng hẹn" },
    news: { title: "Kiến thức chọn và dùng thép" },
  },
  cta: { title: "Cần báo giá thép?", description: "Gọi hotline báo quy cách và khối lượng, hoặc gửi ảnh bản vẽ qua Zalo để nhận báo giá ngay." },
  quote: {
    title: "Vật tư thép thường dùng",
    status: "Nhận báo giá 7:00 – 17:00 mỗi ngày",
    documents: "CO/CQ theo lô hàng",
    notes: ["Cắt, cán sóng theo kích thước", "Giao tận chân công trình"],
    prices: [],
  },
};

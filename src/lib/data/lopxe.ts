import type { CatalogContent } from "@/types/catalog";

// Categories and products of this site come from the backend only (lib/data/catalog.ts).
// The sample arrays that used to live here were removed (v1.1: no mock data for backend-backed entities).

/** Default home-page copy of this site (editable in the admin). */
/**
 * ⚠ DEFAULT value. Editable in Admin → Nội dung chuyên trang → Lốp xe; the saved value is stored in the backend under the common
 * key "web.lopxe.content" and REPLACES this one on the website (lib/common/registry.ts). Used only until something is
 * saved, or when the backend cannot be reached.
 */
export const content: CatalogContent = {
  hero: {
    eyebrow: "Lốp ô tô chính hãng",
    // the home hero shows these three as three lines (title / highlight / after)
    title: "Lốp chính hãng",
    highlight: "Bảo dưỡng lốp xe đúng cách",
    after: "Đảm bảo an toàn giao thông",
    description: "Chuyên cung cấp lốp xe ô tô, mâm xe và các dịch vụ chăm sóc, bảo dưỡng bánh xe chuyên nghiệp. Với sự tận tâm, chất lượng và uy tín, Kim Ngoan mang đến những giải pháp tối ưu, giúp mỗi chuyến đi luôn an toàn, êm ái và bền bỉ.",
    note: "Kim Ngoan – Vững vàng từng bánh xe, an tâm mọi hành trình.",
    stats: [
      { value: "4", label: "Nhóm lốp theo loại xe" },
      { value: "100%", label: "Lốp chính hãng, bảo hành theo hãng" },
      { value: "7h – 17h", label: "Nhận hỏi giá tất cả các ngày" },
    ],
  },
  usps: [
    { title: "Lốp chính hãng", description: "Lấy từ nhà phân phối chính thức, có tem và phiếu bảo hành của hãng." },
    { title: "Lốp mới sản xuất", description: "Xem được ngày sản xuất (mã DOT) trên hông lốp trước khi nhận hàng." },
    { title: "Tư vấn đúng cỡ", description: "Đối chiếu cỡ lốp theo đời xe, tải trọng và đường hay chạy trước khi báo giá." },
    { title: "Báo giá rõ ràng", description: "Báo giá trước khi chốt đơn, ghi rõ loại lốp và số lượng, không phát sinh thêm." },
  ],
  /** block 05 – the three quote steps (admin: "Các bước") */
  services: [
    { title: "Gửi cỡ lốp hoặc đời xe", description: "Gọi điện, nhắn Zalo hoặc điền form bên cạnh. Chụp ảnh hông lốp đang dùng là nhanh nhất." },
    { title: "Nhận tư vấn và báo giá", description: "Nhân viên gọi lại, gợi ý mức lốp phù hợp và báo giá tại thời điểm hỏi." },
    { title: "Chốt đơn, nhận lốp", description: "Đồng ý giá thì nhận lốp tại cửa hàng hoặc được giao tận nơi trong khu vực." },
  ],
  about: {
    title: "Bán đúng lốp, báo đúng giá",
    paragraphs: [
      "Kim Ngoan bán lốp ô tô cho xe gia đình, xe dịch vụ và xe tải trong khu vực Chơn Thành. Trước khi báo giá, chúng tôi hỏi rõ đời xe, tải trọng và đường hay chạy để chọn đúng cỡ, đúng loại.",
      "Lốp bán ra là lốp mới, có tem bảo hành của hãng. Anh/chị được xem ngày sản xuất trên hông lốp trước khi nhận hàng.",
    ],
  },
  sections: {
    finder: { title: "Tìm lốp theo", highlight: "đúng cỡ", after: "xe bạn", subtitle: "Chọn ba con số in trên hông lốp đang dùng (VD 205/55R16) để xem các loại lốp cùng cỡ." },
    safety: { title: "Lốp của bạn còn", highlight: "an toàn", after: "không?", subtitle: "Hai cách tự kiểm tra ngay tại xe: xem tuổi lốp qua mã DOT và đo độ sâu gai." },
    tiers: { title: "Chọn lốp theo", highlight: "cách dùng xe", subtitle: "Cùng một cỡ có nhiều mức giá. Xe chạy phố, chạy dịch vụ hay đi đường dài sẽ hợp với mức khác nhau. Chưa chắc thì cứ hỏi, chúng tôi tư vấn miễn phí." },
    categories: { title: "Lốp theo từng loại xe" },
    featured: { title: "Cỡ lốp", highlight: "được hỏi nhiều", subtitle: "Rê chuột để dừng, kéo ngang để xem nhanh." },
    process: { title: "Nhận báo giá lốp trong", highlight: "3 bước", subtitle: "Giá lốp thay đổi theo hãng và thời điểm, nên chúng tôi báo giá trực tiếp thay vì ghi sẵn trên web." },
    news: { title: "Kiến thức về lốp" },
  },
  cta: { title: "Chưa biết chọn lốp nào?", description: "Chụp ảnh hông lốp đang dùng gửi qua Zalo, hoặc gọi trực tiếp. Chúng tôi báo cỡ phù hợp và giá tại thời điểm hỏi." },
};

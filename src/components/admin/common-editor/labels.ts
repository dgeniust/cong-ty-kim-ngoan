/**
 * Vietnamese labels for the field names used in the website content (generic editor).
 * Unknown names fall back to a readable version of the key, so a new field is still editable.
 */
const LABELS: Record<string, string> = {
  // hub home
  hero: "Banner đầu trang", slides: "Các slide banner", primaryCta: "Nút chính", cta: "Nút / lời kêu gọi", stats: "Số liệu", about: "Giới thiệu",
  commitments: "Cam kết", products: "Khối sản phẩm", sectors: "Các ngành", news: "Khối tin tức", contact: "Khối liên hệ", story: "Câu chuyện",
  titleLines: "Slogan (2 dòng)", eyebrow: "Dòng nhỏ phía trên", title: "Tiêu đề", lead: "Đoạn mở đầu", text: "Nội dung", label: "Nhãn", href: "Đường dẫn",
  image: "Ảnh", alt: "Mô tả ảnh (cho người khiếm thị & SEO)", focus: "Điểm lấy nét ảnh (vd 60% 50%)", caption: "Chú thích ảnh", value: "Giá trị",
  quote: "Câu trích", quoteBy: "Người / nguồn trích", tab: "Tên tab", allLabel: "Chữ nút xem tất cả", featureTag: "Nhãn bài nổi bật",
  formTitle: "Tiêu đề form", mapHint: "Gợi ý bản đồ", directions: "Chữ nút chỉ đường",
  // nav
  links: "Liên kết", short: "Tên ngắn", note: "Ghi chú", spy: "Mục theo dõi (kỹ thuật)", kind: "Loại (kỹ thuật)",
  // media
  media: "Ảnh & video", copy: "Chữ đi kèm", heroVideo: "Video đầu trang", roadVideo: "Video gai lốp", fieldVideo: "Video bón phân", siteVideo: "Video công trình",
  sources: "Tệp video (thử lần lượt)", poster: "Ảnh chờ video", firstFrame: "Khung hình đầu video", credit: "Nguồn / bản quyền", gallery: "Bộ ảnh", categories: "Ảnh theo nhóm",
  finder: "Ảnh bên công cụ tìm cỡ lốp", promise: "Ảnh bên cam kết", src: "Ảnh", fieldCrops: "Dải ảnh cây trồng", crop: "Cây trồng", tip: "Mẹo",
  kicker: "Dòng nhỏ phía trên", highlight: "Phần chữ nổi bật", after: "Phần chữ sau", tips: "Các mẹo", tag: "Nhãn", road: "Khối gai lốp", field: "Khối bón phân", site: "Khối công trình",
  // page heads
  phanbon: "Phân bón", lopxe: "Lốp xe", satthep: "Sắt thép", "san-pham": "Trang Sản phẩm", "danh-muc": "Trang Danh mục", "tin-tuc": "Trang Tin tức",
  "dich-vu": "Trang Dịch vụ", "gioi-thieu": "Trang Giới thiệu", "lien-he": "Trang Liên hệ",
  // product detail
  ctaKicker: "Dòng nhỏ trên nút báo giá", ctaNote: "Ghi chú vì sao không ghi giá", quoteLabel: "Chữ nút báo giá sỉ", zaloLabel: "Chữ nút Zalo", trust: "Cam kết dịch vụ",
  faqTitle: "Tiêu đề FAQ", faq: "Câu hỏi thường gặp", q: "Câu hỏi", a: "Trả lời", band: "Dải kêu gọi cuối trang", moreTitle: "Tiêu đề hàng sản phẩm gợi ý",
  // plant doctor
  zones: "Vùng trên cây", symptoms: "Triệu chứng", hint: "Gợi ý", cause: "Nguyên nhân", why: "Giải thích", todo: "Cách xử lý",
  // tyre tiers / steel
  name: "Tên", tagline: "Mô tả ngắn", brands: "Thương hiệu", scores: "Điểm so sánh (1–5)", fits: "Phù hợp với", popular: "Đánh dấu phổ biến",
  perM2: "Hệ số kg thép / m² sàn", low: "Thấp", high: "Cao", split: "Tỷ lệ theo đường kính", share: "Tỷ lệ (0–1)", d: "Đường kính đại diện (mm)", barLength: "Chiều dài cây thép (m)",
  id: "Mã (kỹ thuật)", icon: "Biểu tượng (kỹ thuật)", zone: "Vùng (kỹ thuật)",
};

/** Label for a field; list items use their parent's label. */
export function labelOf(name: string, path: (string | number)[]): string {
  if (!name) {
    const last = [...path].reverse().find((p) => typeof p === "string");
    return typeof last === "string" ? (LABELS[last] ?? humanize(last)) : "";
  }
  return LABELS[name] ?? humanize(name);
}

const humanize = (k: string) => k.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[-_]/g, " ").replace(/^./, (c) => c.toUpperCase());

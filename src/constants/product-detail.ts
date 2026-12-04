import type { VerticalId } from "@/lib/verticals";

/**
 * Copy of the shared product-detail blocks (CTA, trust badges, FAQ, bottom CTA band), per sector.
 *
 * Edit the wording HERE – the components in `components/shared/product-detail/` only render it.
 * Placeholders filled at render time from the admin settings: `{area}` (service area), `{hours}`
 * (opening hours sentence), `{address}` (shop address of the sector), `{product}` (product name).
 *
 * Rule for this file: only promise what the business already states elsewhere on the site
 * (genuine goods with invoices, free technical advice, delivery in the service area, manufacturer
 * warranty / exchange policy, CO/CQ for steel…). No prices, delivery times or payment terms.
 *
 * ⚠ Editable in Admin → Nội dung website → "Trang chi tiết sản phẩm (CTA, cam kết, FAQ)". The saved value is stored in the backend under the
 * common key "web.product.detail" and REPLACES the values below on the website (lib/common/registry.ts). These values are
 * only used until something is saved, or when the backend cannot be reached.
 */

export type TrustIcon = "shield" | "invoice" | "advice" | "truck" | "warranty" | "cut" | "wholesale";

export type ProductDetailCopy = {
  /** Small label above the CTA buttons. */
  ctaKicker: string;
  /** Why prices are not shown – the reason to ask for a quote. */
  ctaNote: string;
  /** Label of the "wholesale / dealer quote" button. */
  quoteLabel: string;
  /** Label of the Zalo button. */
  zaloLabel: string;
  trust: { icon: TrustIcon; title: string; text: string }[];
  faqTitle: string;
  faq: { q: string; a: string }[];
  band: { title: string; text: string };
  /** Title of the "more products" row. */
  moreTitle: string;
};

export const PRODUCT_DETAIL_COPY: Record<VerticalId, ProductDetailCopy> = {
  phanbon: {
    ctaKicker: "Giá sỉ / lẻ theo mùa vụ",
    ctaNote: "Giá phân bón, thuốc BVTV thay đổi theo mùa vụ và số lượng nên không ghi sẵn. Gửi yêu cầu hoặc gọi để nhận báo giá đúng thời điểm.",
    quoteLabel: "Nhận báo giá sỉ / đại lý",
    zaloLabel: "Tư vấn kỹ thuật qua Zalo",
    trust: [
      { icon: "shield", title: "Hàng chính hãng 100%", text: "Có hoá đơn, chứng từ nguồn gốc rõ ràng" },
      { icon: "advice", title: "Tư vấn kỹ thuật nông nghiệp", text: "Kỹ thuật viên hướng dẫn liều lượng, cách dùng miễn phí" },
      { icon: "truck", title: "Giao tận vườn", text: "Trong khu vực {area}" },
      { icon: "wholesale", title: "Giá sỉ cho đại lý", text: "Ưu đãi theo số lượng và mùa vụ" },
    ],
    faqTitle: "Câu hỏi thường gặp",
    faq: [
      {
        q: "Sản phẩm có phải hàng chính hãng không?",
        a: "Có. Kim Ngoan chỉ bán hàng chính hãng, có hoá đơn và chứng từ nguồn gốc. Bà con cần hoá đơn cho đơn hàng thì báo khi đặt.",
      },
      {
        q: "Liều lượng trên trang có dùng được cho vườn của tôi không?",
        a: "Liều lượng trên trang chỉ để tham khảo. Mỗi vườn khác nhau về loại cây, tuổi cây và tình trạng bệnh – gọi hoặc gửi ảnh cây qua Zalo để kỹ thuật viên tư vấn liều dùng phù hợp, miễn phí.",
      },
      {
        q: "Mua số lượng lớn hoặc làm đại lý có giá sỉ không?",
        a: "Có. Giá sỉ tính theo số lượng và thời điểm mùa vụ. Bấm “Nhận báo giá sỉ / đại lý” hoặc gọi hotline, cho biết sản phẩm và số lượng cần để nhận báo giá.",
      },
      {
        q: "Cửa hàng có giao hàng tận nơi không?",
        a: "Có giao tận vườn trong khu vực {area}. Đơn hàng ở xa hơn, vui lòng liên hệ để được báo cách giao và chi phí.",
      },
      {
        q: "Tôi có thể đến mua trực tiếp ở đâu?",
        a: "Cửa hàng tại {address}, mở cửa {hours}.",
      },
      {
        q: "Hàng bị lỗi có được đổi không?",
        a: "Hàng lỗi do nhà sản xuất được đổi theo chính sách của hãng. Bà con giữ lại bao bì và hoá đơn để việc đổi hàng nhanh hơn.",
      },
    ],
    band: {
      title: "Cần số lượng lớn cho vụ mùa?",
      text: "Báo giá sỉ theo số lượng, tư vấn kỹ thuật miễn phí và giao tận vườn khu vực {area}.",
    },
    moreTitle: "Sản phẩm gợi ý thêm",
  },
  lopxe: {
    ctaKicker: "Giá theo cỡ lốp và số lượng",
    ctaNote: "Giá lốp thay đổi theo thời điểm, cỡ lốp và số lượng nên không ghi sẵn. Gọi hoặc nhắn Zalo để nhận báo giá – gara và đội xe có giá sỉ riêng.",
    quoteLabel: "Nhận báo giá sỉ / gara",
    zaloLabel: "Tư vấn chọn lốp qua Zalo",
    trust: [
      { icon: "shield", title: "Lốp chính hãng 100%", text: "Có hoá đơn, chứng từ đầy đủ" },
      { icon: "warranty", title: "Bảo hành theo hãng", text: "Theo chính sách bảo hành của nhà sản xuất" },
      { icon: "advice", title: "Tư vấn kỹ thuật", text: "Chọn đúng cỡ, đúng tải, đúng cách dùng xe" },
      { icon: "wholesale", title: "Giá sỉ cho gara, đội xe", text: "Ưu đãi theo số lượng" },
    ],
    faqTitle: "Câu hỏi thường gặp",
    faq: [
      {
        q: "Làm sao biết lốp này có vừa xe của tôi không?",
        a: "Xem dãy số in trên hông lốp đang dùng (ví dụ 205/55R16) và chọn lốp cùng cỡ. Không chắc thì chụp ảnh hông lốp gửi qua Zalo, nhân viên kiểm tra giúp.",
      },
      {
        q: "Lốp có chính hãng và có hoá đơn không?",
        a: "Có. Lốp chính hãng, có hoá đơn và chứng từ đầy đủ, bảo hành theo chính sách của hãng sản xuất.",
      },
      {
        q: "Gara, đội xe mua số lượng có giá sỉ không?",
        a: "Có. Bấm “Nhận báo giá sỉ / gara” hoặc gọi hotline, cho biết cỡ lốp và số lượng để nhận báo giá.",
      },
      {
        q: "Cửa hàng có dịch vụ chăm sóc, bảo dưỡng bánh xe không?",
        a: "Có. Gọi trước để được sắp lịch và tư vấn tình trạng lốp đang dùng.",
      },
      {
        q: "Cửa hàng ở đâu, mở cửa giờ nào?",
        a: "Cửa hàng tại {address}, mở cửa {hours}.",
      },
    ],
    band: {
      title: "Cần lốp cho cả đội xe?",
      text: "Báo giá theo cỡ và số lượng, tư vấn chọn lốp đúng tải trọng và cung đường.",
    },
    moreTitle: "Mẫu lốp gợi ý thêm",
  },
  satthep: {
    ctaKicker: "Giá theo nhà máy và khối lượng",
    ctaNote: "Giá thép thay đổi theo nhà máy và thời điểm nên không ghi sẵn. Gửi danh sách vật tư hoặc bản vẽ để nhận báo giá đúng khối lượng.",
    quoteLabel: "Nhận báo giá sỉ / công trình",
    zaloLabel: "Gửi bản vẽ qua Zalo",
    trust: [
      { icon: "shield", title: "Thép chính phẩm", text: "Có CO/CQ theo lô hàng" },
      { icon: "invoice", title: "Hoá đơn, chứng từ đầy đủ", text: "Xuất hoá đơn theo đơn hàng" },
      { icon: "cut", title: "Cắt, cán theo kích thước", text: "Theo quy cách công trình" },
      { icon: "truck", title: "Giao tận chân công trình", text: "Trong khu vực {area}" },
    ],
    faqTitle: "Câu hỏi thường gặp",
    faq: [
      {
        q: "Làm sao để nhận báo giá đúng khối lượng?",
        a: "Gửi danh sách vật tư hoặc bản vẽ qua Zalo, hoặc bấm “Nhận báo giá sỉ / công trình”. Kim Ngoan tính khối lượng và báo giá theo thời điểm.",
      },
      {
        q: "Thép có chứng từ chất lượng không?",
        a: "Có. Thép chính phẩm có CO/CQ theo lô hàng, kèm hoá đơn và chứng từ đầy đủ.",
      },
      {
        q: "Có cắt, cán theo kích thước không?",
        a: "Có cắt và cán sóng theo kích thước của công trình. Ghi rõ quy cách khi gửi yêu cầu.",
      },
      {
        q: "Có giao hàng tận công trình không?",
        a: "Có giao tận chân công trình trong khu vực {area}. Công trình ở xa hơn, vui lòng liên hệ để được báo cách giao.",
      },
      {
        q: "Cửa hàng ở đâu, mở cửa giờ nào?",
        a: "Cửa hàng tại {address}, mở cửa {hours}.",
      },
    ],
    band: {
      title: "Có danh sách vật tư cho công trình?",
      text: "Gửi bản vẽ hoặc danh sách – nhận báo giá theo khối lượng, giao tận chân công trình.",
    },
    moreTitle: "Sản phẩm gợi ý thêm",
  },
};

/** Query value that pre-fills the contact form with a wholesale-quote request. */
export const QUOTE_INTENT = "bao-gia-si";

/**
 * Text pre-filled in the contact form when it is opened from a product page.
 * Input: the product name (or nothing), the `nhu-cau` query value and the sector.
 * Output: "" without a product; a wholesale-quote request for `nhu-cau=bao-gia-si`; otherwise a
 * general request (fertilizer: advice, tyres/steel: a quote). Ends where the visitor continues typing.
 */
export function contactPrefill(productName: string | undefined, intent: string | undefined, sector: VerticalId): string {
  if (!productName) return "";
  if (intent === QUOTE_INTENT) return `Tôi muốn nhận báo giá sỉ / đại lý cho sản phẩm: ${productName}. Số lượng dự kiến: `;
  return sector === "phanbon" ? `Tôi cần tư vấn về sản phẩm: ${productName}.` : `Tôi cần báo giá: ${productName}. Số lượng: `;
}

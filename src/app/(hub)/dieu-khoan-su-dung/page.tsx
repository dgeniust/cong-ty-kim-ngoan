import type { Metadata } from "next";
import Link from "@/components/shared/link";
import { BadgeInfo, Copyright, Handshake, ShieldAlert } from "lucide-react";
import { ContactChannels } from "@/components/shared/legal/contact-channels";
import { LegalDocument, type LegalSection } from "@/components/shared/legal/legal-document";
import { BrandText } from "@/components/shared/brand-text";
import { PRIVACY_PATH, TERMS_PATH } from "@/constants/legal";
import { getSettings } from "@/lib/settings/server";
import { socialMeta } from "@/lib/seo";
import { siteNameFor } from "@/lib/site-name";

const TITLE = "Điều khoản sử dụng";
const DESCRIPTION =
  "Điều khoản sử dụng website Kim Ngoan: thông tin sản phẩm phân bón, lốp xe, tôn – sắt thép mang tính tham khảo; báo giá chính thức xác nhận qua liên hệ trực tiếp.";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: TITLE,
    description: DESCRIPTION,
    ...socialMeta({ title: TITLE, description: DESCRIPTION, path: TERMS_PATH, siteName: await siteNameFor("hub") }),
  };
}

/** Điều khoản sử dụng – website giới thiệu sản phẩm và tiếp nhận yêu cầu báo giá (no online ordering or payment). */
export default async function TermsPage() {
  const { COMPANY, VERTICAL_LIST } = await getSettings();
  const company = <strong className="uppercase"><BrandText text={COMPANY.legalName} /></strong>;

  const sections: LegalSection[] = [
    {
      id: "quy-dinh-chung",
      title: "Quy định chung và chấp thuận điều khoản",
      body: (
        <>
          <p>
            Website (trang chủ công ty và các chuyên trang {VERTICAL_LIST.map((v) => v.name).join(", ")}) do {company} sở hữu và vận hành, nhằm
            giới thiệu doanh nghiệp, sản phẩm và tiếp nhận yêu cầu tư vấn, báo giá.
          </p>
          <p>
            Điều khoản này áp dụng cho <strong>mọi cá nhân, tổ chức</strong> truy cập và sử dụng các tính năng trên website. Khi tiếp tục truy cập
            hoặc gửi biểu mẫu liên hệ, bạn được xem là đã đọc, hiểu và đồng ý với các điều khoản này cùng{" "}
            <Link href={PRIVACY_PATH}>Chính sách bảo mật thông tin cá nhân</Link>. Nếu không đồng ý, vui lòng ngừng sử dụng website.
          </p>
          <p>
            Website <strong>không có chức năng đặt hàng, giỏ hàng hay thanh toán trực tuyến</strong>. Mọi giao dịch mua bán được thực hiện trực
            tiếp giữa công ty và khách hàng, đối tác theo thoả thuận riêng.
          </p>
        </>
      ),
    },
    {
      id: "so-huu-tri-tue",
      title: "Quyền sở hữu trí tuệ",
      body: (
        <>
          <p>
            Toàn bộ nội dung trên website – bài viết, hình ảnh, video, thông số kỹ thuật sản phẩm (phân bón, thuốc bảo vệ thực vật, vỏ lốp xe,
            tôn – sắt thép), tên và logo <BrandText text="Kim Ngoan" />, bố cục và giao diện – thuộc quyền sở hữu của {company} hoặc của các đối
            tác, nhà sản xuất đã cấp phép sử dụng hợp pháp. Nhãn hiệu, tên sản phẩm của nhà sản xuất thuộc về chủ sở hữu tương ứng.
          </p>
          <p>
            Bạn được xem, chia sẻ đường dẫn và trích dẫn ngắn nội dung cho mục đích cá nhân, phi thương mại, có ghi rõ nguồn. Mọi hình thức sao
            chép, chỉnh sửa, phân phối, sử dụng cho mục đích thương mại khi chưa được công ty đồng ý bằng văn bản đều không được phép.
          </p>
        </>
      ),
    },
    {
      id: "thong-tin-san-pham-va-bao-gia",
      title: "Thông tin sản phẩm và báo giá",
      body: (
        <>
          <p>
            Thông tin, hình ảnh, thông số và hướng dẫn đăng trên website nhằm mục đích <strong>giới thiệu và tham khảo</strong>. Công ty luôn cố
            gắng cập nhật chính xác, tuy nhiên bao bì, mẫu mã, thông số có thể thay đổi theo nhà sản xuất; hình ảnh có thể khác thực tế về màu sắc
            do thiết bị hiển thị.
          </p>
          <p>
            <strong>Giá bán, tình trạng hàng, chiết khấu và điều kiện giao nhận</strong> chỉ có giá trị khi được công ty xác nhận cụ thể qua liên
            hệ trực tiếp (điện thoại, Zalo, email, báo giá bằng văn bản) với khách hàng, đối tác.
          </p>
          <p>
            Với phân bón và thuốc bảo vệ thực vật: hướng dẫn trên website là thông tin chung. Hãy đọc kỹ nhãn sản phẩm, tuân thủ liều lượng, thời
            gian cách ly và hỏi kỹ thuật viên trước khi sử dụng cho cây trồng cụ thể.
          </p>
        </>
      ),
    },
    {
      id: "trach-nhiem-nguoi-dung",
      title: "Trách nhiệm và nghĩa vụ của người sử dụng",
      body: (
        <>
          <p>Khi sử dụng website, bạn cam kết:</p>
          <ul>
            <li>cung cấp <strong>họ tên, số điện thoại chính xác</strong> của chính mình (hoặc người đã đồng ý cho bạn cung cấp) khi để lại lời nhắn;</li>
            <li>không gửi thông tin giả mạo, nội dung vi phạm pháp luật, xúc phạm danh dự, nhân phẩm của người khác;</li>
            <li>không spam biểu mẫu, không gửi tự động hàng loạt;</li>
            <li>
              không phát tán mã độc, không dò quét lỗ hổng, không tìm cách truy cập trái phép trang quản trị, máy chủ hay dữ liệu của công ty và
              người dùng khác;
            </li>
            <li>không sử dụng website vào bất kỳ mục đích trái pháp luật nào.</li>
          </ul>
          <p>
            Công ty có quyền chặn truy cập, từ chối tiếp nhận yêu cầu và cung cấp thông tin cho cơ quan chức năng đối với các hành vi vi phạm theo
            quy định của pháp luật.
          </p>
        </>
      ),
    },
    {
      id: "gioi-han-trach-nhiem",
      title: "Giới hạn trách nhiệm",
      body: (
        <ul>
          <li>
            Website có thể tạm gián đoạn để bảo trì, nâng cấp hoặc do sự cố kỹ thuật ngoài tầm kiểm soát. Công ty sẽ khắc phục trong thời gian sớm
            nhất.
          </li>
          <li>
            Công ty không chịu trách nhiệm với thiệt hại phát sinh từ việc sử dụng thông tin tham khảo trên website mà không có xác nhận, tư vấn
            trực tiếp của công ty.
          </li>
          <li>
            Liên kết tới website khác (Google Maps, YouTube, Facebook, Zalo…) chỉ để thuận tiện cho bạn; nội dung và chính sách của các website đó
            do bên thứ ba chịu trách nhiệm.
          </li>
          <li>Giới hạn này không loại trừ các quyền của người tiêu dùng mà pháp luật bảo vệ quyền lợi người tiêu dùng quy định.</li>
        </ul>
      ),
    },
    {
      id: "sua-doi-va-luat-ap-dung",
      title: "Điều khoản sửa đổi, luật áp dụng và liên hệ",
      body: (
        <>
          <p>
            Công ty có quyền cập nhật, điều chỉnh nội dung website và các điều khoản này để phù hợp với hoạt động kinh doanh và quy định pháp luật
            hiện hành. Bản cập nhật có hiệu lực từ ngày được đăng tại trang này; bạn nên xem lại định kỳ.
          </p>
          <p>
            Điều khoản này được điều chỉnh bởi pháp luật Việt Nam. Tranh chấp phát sinh (nếu có) được ưu tiên giải quyết bằng thương lượng, hoà
            giải; trường hợp không thành, các bên có quyền yêu cầu Toà án có thẩm quyền giải quyết.
          </p>
          <p>Mọi góp ý, phản ánh về website, vui lòng liên hệ:</p>
          <ContactChannels company={COMPANY} />
        </>
      ),
    },
  ];

  return (
    <LegalDocument
      path={TERMS_PATH}
      title={TITLE}
      company={COMPANY}
      intro={
        <p>
          Vui lòng đọc kỹ các điều khoản dưới đây trước khi sử dụng website của {company}. Website giới thiệu sản phẩm phân bón – thuốc bảo vệ thực
          vật, vỏ lốp xe và tôn – sắt thép, và tiếp nhận yêu cầu tư vấn, báo giá.
        </p>
      }
      highlights={[
        { icon: BadgeInfo, title: "Thông tin để tham khảo", text: "Hình ảnh, thông số giới thiệu sản phẩm; có thể thay đổi theo nhà sản xuất." },
        { icon: Handshake, title: "Báo giá xác nhận trực tiếp", text: "Giá và điều kiện giao nhận chỉ có giá trị khi công ty xác nhận với bạn." },
        { icon: Copyright, title: "Nội dung có bản quyền", text: "Không sao chép cho mục đích thương mại khi chưa được đồng ý bằng văn bản." },
        { icon: ShieldAlert, title: "Sử dụng đúng mục đích", text: "Không spam biểu mẫu, không phát tán mã độc, không truy cập trái phép." },
      ]}
      sections={sections}
    />
  );
}

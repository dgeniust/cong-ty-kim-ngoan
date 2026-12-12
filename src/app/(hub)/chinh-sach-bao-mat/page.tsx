import type { Metadata } from "next";
import Link from "@/components/shared/link";
import { BellOff, Clock3, Lock, UserCheck } from "lucide-react";
import { ContactChannels } from "@/components/shared/legal/contact-channels";
import { LegalDocument, type LegalSection } from "@/components/shared/legal/legal-document";
import { BrandText } from "@/components/shared/brand-text";
import { PRIVACY_PATH, RETENTION_MONTHS, TERMS_PATH } from "@/constants/legal";
import { getSettings } from "@/lib/settings/server";
import { socialMeta } from "@/lib/seo";
import { siteNameFor } from "@/lib/site-name";

const TITLE = "Chính sách bảo mật thông tin cá nhân";
const DESCRIPTION =
  "Kim Ngoan chỉ nhận họ tên, số điện thoại và lời nhắn bạn tự gửi để liên hệ tư vấn, báo giá; không chia sẻ cho bên thứ ba và tự động xoá sau 06 tháng.";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: TITLE,
    description: DESCRIPTION,
    ...socialMeta({ title: TITLE, description: DESCRIPTION, path: PRIVACY_PATH, siteName: await siteNameFor("hub") }),
  };
}

/**
 * Chính sách bảo mật thông tin cá nhân – required for the website notice to the Ministry of Industry and Trade.
 * The promises below are kept by the code: the forms send only these fields (validations/contact.schema.ts),
 * each message records the policy version agreed to, and Admin → Lời nhắn liên hệ deletes messages older than
 * RETENTION_MONTHS. Change the text and the code together.
 */
export default async function PrivacyPolicyPage() {
  const { COMPANY } = await getSettings();
  const company = <strong className="uppercase"><BrandText text={COMPANY.legalName} /></strong>;
  const months = String(RETENTION_MONTHS).padStart(2, "0");

  const sections: LegalSection[] = [
    {
      id: "muc-dich-va-pham-vi-thu-thap",
      title: "Mục đích và phạm vi thu thập thông tin",
      body: (
        <>
          <p>
            Website chỉ tiếp nhận thông tin cá nhân khi bạn <strong>chủ động điền và gửi</strong> biểu mẫu “Để lại lời nhắn”, “Nhận báo giá” hoặc
            “Gọi lại cho tôi”. Thông tin được tiếp nhận gồm:
          </p>
          <ul>
            <li><strong>Họ và tên</strong>;</li>
            <li><strong>Số điện thoại</strong>;</li>
            <li><strong>Nội dung lời nhắn</strong> (nếu có) và ngành hàng bạn quan tâm (phân bón – thuốc BVTV, lốp xe, tôn – sắt thép);</li>
            <li>Email – <strong>không bắt buộc</strong>, chỉ khi bạn tự điền ở trang Liên hệ;</li>
            <li>Đường dẫn trang bạn gửi biểu mẫu, để nhân viên biết bạn đang xem sản phẩm nào.</li>
          </ul>
          <p>
            Thông tin này thuộc nhóm dữ liệu cá nhân cơ bản. Website <strong>không</strong> yêu cầu số CCCD, tài khoản ngân hàng, thông tin sức khoẻ
            hay bất kỳ dữ liệu cá nhân nhạy cảm nào, và không có chức năng đặt hàng hay thanh toán trực tuyến.
          </p>
          <p>
            Để chống gửi tin rác, hệ thống máy chủ giới hạn số lần gửi biểu mẫu từ cùng một địa chỉ IP trong thời gian ngắn. Địa chỉ IP chỉ
            được dùng cho mục đích kỹ thuật này, không dùng để nhận diện hay theo dõi bạn.
          </p>
          <p className="callout">
            <strong>Cam kết không thu thập trái phép:</strong> {company} không dùng website để thu thập dữ liệu cá nhân hàng loạt, không theo dõi
            hành vi người dùng, không dùng cookie quảng cáo hay công cụ đo lường của bên thứ ba, và <strong>không mua bán, trao đổi</strong> thông
            tin người dùng dưới bất kỳ hình thức nào.
          </p>
          <p>
            Website có lưu một vài lựa chọn hiển thị ngay trên trình duyệt của bạn (ví dụ loại cây trồng bạn chọn ở trang phân bón). Các lựa
            chọn này nằm trên máy của bạn, không gửi về công ty và không chứa thông tin cá nhân.
          </p>
        </>
      ),
    },
    {
      id: "pham-vi-su-dung",
      title: "Phạm vi sử dụng thông tin",
      body: (
        <>
          <p>
            Thông tin bạn gửi <strong>chỉ được sử dụng duy nhất</strong> bởi bộ phận phụ trách của {company} để:
          </p>
          <ul>
            <li>gọi điện, nhắn tin hoặc gửi email liên hệ lại theo đúng yêu cầu của bạn;</li>
            <li>tư vấn kỹ thuật (cách dùng phân bón, thuốc bảo vệ thực vật, chọn lốp xe, chọn tôn – sắt thép…);</li>
            <li>gửi báo giá cho khách hàng, đối tác thực sự có nhu cầu.</li>
          </ul>
          <p>
            Công ty <strong>không</strong> dùng thông tin này để gửi quảng cáo hàng loạt, không chuyển cho đơn vị tiếp thị và không dùng cho bất
            kỳ mục đích nào khác ngoài phạm vi trên. Nếu cần sử dụng cho mục đích mới, công ty sẽ hỏi và chỉ thực hiện khi có sự đồng ý của bạn.
          </p>
          <p>
            <strong>Không chia sẻ cho bên thứ ba:</strong> công ty không chia sẻ, tiết lộ thông tin của bạn cho bất kỳ cá nhân, tổ chức nào khác,
            ngoại trừ trường hợp có <strong>yêu cầu bằng văn bản của cơ quan nhà nước có thẩm quyền</strong> theo quy định của pháp luật.
          </p>
        </>
      ),
    },
    {
      id: "thoi-gian-luu-tru",
      title: "Thời gian lưu trữ thông tin",
      body: (
        <>
          <p className="callout">
            Toàn bộ dữ liệu cá nhân nhận từ mục để lại lời nhắn / liên hệ (họ tên, số điện thoại, email, nội dung lời nhắn) được{" "}
            <strong>xoá hoàn toàn khỏi hệ thống lưu trữ sau {months} tháng</strong> kể từ thời điểm tiếp nhận.
          </p>
          <p>Thông tin có thể được xoá <strong>sớm hơn</strong> khi:</p>
          <ul>
            <li>công ty đã hoàn tất việc tư vấn, báo giá và không còn cần liên hệ lại; hoặc</li>
            <li>bạn yêu cầu xoá (xem mục “Quyền của chủ thể dữ liệu” bên dưới).</li>
          </ul>
          <p>
            Trường hợp bạn trở thành khách hàng và phát sinh hợp đồng, hoá đơn mua bán, các giấy tờ này được lưu theo thời hạn mà pháp luật về
            kế toán, thuế quy định – tách biệt với dữ liệu lời nhắn trên website.
          </p>
        </>
      ),
    },
    {
      id: "doi-tuong-tiep-can",
      title: "Những người hoặc tổ chức có thể được tiếp cận thông tin",
      body: (
        <>
          <ul>
            <li>
              <strong>Nhân sự được phân quyền</strong> của {company} (bộ phận bán hàng, tư vấn kỹ thuật phụ trách ngành hàng bạn quan tâm). Mỗi
              người truy cập trang quản trị bằng tài khoản riêng có mật khẩu.
            </li>
            <li><strong>Cơ quan nhà nước có thẩm quyền</strong>, khi có yêu cầu bằng văn bản theo quy định của pháp luật.</li>
          </ul>
          <p>
            Website và dữ liệu được đặt trên hạ tầng máy chủ, lưu trữ do công ty thuê. Các đơn vị cung cấp hạ tầng chỉ lưu trữ kỹ thuật, không
            được phép đọc, sử dụng hay chuyển giao dữ liệu của bạn.
          </p>
          <p>
            Một số trang có nhúng bản đồ Google Maps hoặc video YouTube. Khi bạn xem các nội dung này, Google có thể nhận một số thông tin kỹ
            thuật (như địa chỉ IP) theo chính sách riêng của họ; website không gửi họ tên, số điện thoại hay lời nhắn của bạn cho các dịch vụ đó.
          </p>
        </>
      ),
    },
    {
      id: "bao-mat",
      title: "Phương thức và công cụ bảo vệ thông tin",
      body: (
        <ul>
          <li>Toàn bộ dữ liệu giữa trình duyệt và máy chủ được truyền qua kết nối mã hoá HTTPS.</li>
          <li>Trang quản trị yêu cầu đăng nhập; phiên đăng nhập hết hạn tự động và không lưu mật khẩu trên trình duyệt.</li>
          <li>Hệ thống giới hạn số lần gửi biểu mẫu để chống spam và chống lạm dụng.</li>
          <li>Chỉ nhân sự có nhiệm vụ mới được cấp quyền xem lời nhắn; nhân sự nghỉ việc bị thu hồi quyền truy cập.</li>
          <li>
            Nếu xảy ra sự cố làm lộ, mất dữ liệu cá nhân, công ty sẽ khắc phục, thông báo cho cơ quan chức năng và người bị ảnh hưởng trong thời
            hạn pháp luật quy định.
          </li>
        </ul>
      ),
    },
    {
      id: "quyen-cua-chu-the",
      title: "Đơn vị thu thập và quyền của chủ thể dữ liệu",
      body: (
        <>
          <p>
            Đơn vị thu thập và quản lý thông tin là {company} (thông tin đầy đủ ở khung “Thông tin doanh nghiệp” cuối trang). Với dữ liệu của
            mình, bạn có quyền:
          </p>
          <ul>
            <li>được biết dữ liệu nào đang được lưu và được dùng vào việc gì;</li>
            <li>đồng ý, không đồng ý hoặc rút lại sự đồng ý cho phép xử lý dữ liệu;</li>
            <li>xem, yêu cầu cập nhật, đính chính khi thông tin chưa chính xác;</li>
            <li>yêu cầu <strong>xoá</strong> hoặc hạn chế xử lý dữ liệu của mình bất cứ lúc nào;</li>
            <li>khiếu nại, tố cáo, khởi kiện và yêu cầu bồi thường thiệt hại theo quy định của pháp luật.</li>
          </ul>
          <p>Để thực hiện các quyền trên, bạn liên hệ:</p>
          <ContactChannels company={COMPANY} />
          <p>
            Vui lòng cho biết họ tên và số điện thoại đã dùng khi gửi lời nhắn để công ty tìm đúng dữ liệu. Công ty xác nhận đã nhận yêu cầu
            trong <strong>02 ngày làm việc</strong> và thực hiện xong trong <strong>tối đa 10 ngày làm việc</strong> (hoặc sớm hơn nếu pháp luật
            quy định thời hạn ngắn hơn). Việc rút lại đồng ý không ảnh hưởng đến các lần liên hệ đã thực hiện trước đó.
          </p>
        </>
      ),
    },
    {
      id: "khieu-nai",
      title: "Cơ chế tiếp nhận và giải quyết khiếu nại",
      body: (
        <>
          <p>
            Nếu bạn phát hiện thông tin cá nhân của mình bị sử dụng sai mục đích hoặc vượt quá phạm vi đã cam kết, hãy phản ánh qua các kênh ở
            mục trên. Quy trình xử lý:
          </p>
          <ol>
            <li><strong>Tiếp nhận:</strong> ghi nhận nội dung phản ánh và xác nhận với bạn trong 02 ngày làm việc.</li>
            <li><strong>Xác minh:</strong> kiểm tra dữ liệu đang lưu, lịch sử liên hệ và người đã truy cập; có thể đề nghị bạn cung cấp thêm thông tin.</li>
            <li>
              <strong>Xử lý:</strong> chấm dứt ngay việc sử dụng sai mục đích, xoá dữ liệu nếu bạn yêu cầu, xử lý trách nhiệm cá nhân liên quan
              theo nội quy công ty.
            </li>
            <li><strong>Phản hồi kết quả</strong> bằng điện thoại hoặc văn bản trong tối đa 10 ngày làm việc kể từ khi tiếp nhận.</li>
          </ol>
          <p>
            Các bên ưu tiên giải quyết bằng thương lượng, hoà giải. Trường hợp không đạt được thoả thuận, bạn có quyền gửi khiếu nại đến cơ quan
            nhà nước có thẩm quyền hoặc khởi kiện tại Toà án theo quy định của pháp luật Việt Nam.
          </p>
        </>
      ),
    },
    {
      id: "thay-doi-chinh-sach",
      title: "Thay đổi chính sách",
      body: (
        <p>
          Chính sách này có thể được cập nhật khi pháp luật hoặc hoạt động của công ty thay đổi. Bản mới được đăng tại trang này kèm ngày hiệu
          lực; những thay đổi làm mở rộng mục đích sử dụng thông tin chỉ áp dụng khi bạn đồng ý. Khi sử dụng website, bạn cũng nên đọc{" "}
          <Link href={TERMS_PATH}>Điều khoản sử dụng</Link>.
        </p>
      ),
    },
  ];

  return (
    <LegalDocument
      path={PRIVACY_PATH}
      title={TITLE}
      company={COMPANY}
      intro={
        <p>
          Chính sách này giải thích {company} tiếp nhận, sử dụng, lưu trữ và bảo vệ thông tin cá nhân của khách hàng, đối tác khi truy cập website
          như thế nào. Bằng việc gửi biểu mẫu liên hệ và đánh dấu ô đồng ý, bạn xác nhận đã đọc và đồng ý với chính sách này.
        </p>
      }
      highlights={[
        { icon: UserCheck, title: "Chỉ dùng để liên hệ báo giá", text: "Họ tên, số điện thoại và lời nhắn chỉ dùng để gọi lại, tư vấn và gửi báo giá." },
        { icon: Lock, title: "Không chia sẻ bên thứ ba", text: "Không mua bán, trao đổi; chỉ cung cấp khi cơ quan nhà nước yêu cầu bằng văn bản." },
        { icon: Clock3, title: `Tự động xoá sau ${months} tháng`, text: "Hoặc sớm hơn khi đã hỗ trợ xong hay khi bạn yêu cầu xoá." },
        { icon: BellOff, title: "Không theo dõi, không quảng cáo", text: "Không cookie quảng cáo, không công cụ theo dõi hành vi của bên thứ ba." },
      ]}
      sections={sections}
    />
  );
}

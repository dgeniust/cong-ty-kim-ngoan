// CONTACT FORM PAUSED: the website no longer collects messages (customers call the hotline),
// so the inbox is hidden from the menu and this page only explains why. Old messages stay in the backend.
// To bring it back: `import { ContactInbox } from "@/components/admin/contact-inbox";` and `return <ContactInbox />;`
import { PhoneCall } from "lucide-react";

export const dynamic = "force-dynamic";

export default function ContactMessagesAdminPage() {
  return (
    <div className="mx-auto max-w-xl px-6 py-16 text-center">
      <PhoneCall className="mx-auto size-8 text-muted-foreground" aria-hidden />
      <h1 className="mt-4 text-xl font-semibold">Lời nhắn liên hệ đang tạm tắt</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Website đã bỏ các form để lại thông tin. Khách hàng gọi hotline hoặc nhắn Zalo để được nhân viên tư vấn trực
        tiếp. Số hotline sửa ở mục <b>Thông tin chung</b>.
      </p>
    </div>
  );
}

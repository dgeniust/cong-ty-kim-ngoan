import { MessageCircle, Phone } from "lucide-react";
import { telHref } from "@/lib/verticals";
import { cn } from "@/lib/utils";

/**
 * Shown where the "Gửi lời nhắn" forms used to be. Sending messages through the website is PAUSED (the feature is
 * restricted); visitors are pointed to the phone and Zalo instead. To bring the forms back, re-enable the commented
 * form at each call site (search "CONTACT FORM PAUSED").
 */
export function ContactPaused({ phone, zalo, className }: { phone: string; zalo: string; className?: string }) {
  return (
    <div role="note" className={cn("rounded-xl border border-current/15 p-5 sm:p-6", className)}>
      {/* <p className="font-semibold">Tạm ngưng nhận lời nhắn qua website</p> */}
      <p className="mt-1.5 text-small opacity-80">Liên hệ trực tiếp hoặc nhắn Zalo để được tư vấn chi tiết và nhận báo giá tốt nhất. Đội ngũ Kim Ngoan luôn sẵn sàng hỗ trợ bạn ngay!</p>
      <div className="mt-4 flex flex-wrap gap-2.5">
        {phone && (
          <a href={telHref(phone)} className="inline-flex h-11 items-center gap-2 rounded-lg bg-current/10 px-4 text-small font-semibold tabular-nums transition-colors hover:bg-current/15">
            <Phone className="size-4" aria-hidden /> {phone}
          </a>
        )}
        {zalo && (
          <a href={zalo} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#0068ff] px-4 text-small font-semibold text-white transition-colors hover:bg-[#0057d9]">
            <MessageCircle className="size-4" aria-hidden /> Nhắn Zalo
          </a>
        )}
      </div>
    </div>
  );
}

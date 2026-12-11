import { Clock, MapPin, MessageCircle, Navigation, Phone } from "lucide-react";
import { telHref } from "@/lib/verticals";
import { cn } from "@/lib/utils";
import type { ProductDetailContext } from "./context";
import { DETAIL_BUTTON, DETAIL_THEME } from "./theme";

/**
 * Contact details of THIS sector (fertilizer, tyres or steel): its hotline(s), Zalo, shop address,
 * opening hours, a directions link and the contact form for this product.
 * All values come from the admin settings, so a change there updates every product page.
 */
export function SectorContactCard({ ctx, id = "lien-he-title", className }: { ctx: ProductDetailContext; id?: string; className?: string }) {
  const t = DETAIL_THEME[ctx.theme];
  const row = "flex items-start gap-3";
  const icon = cn("mt-0.5 size-[18px] shrink-0", t.accent);
  return (
    <section aria-labelledby={id} className={cn(t.radius, t.card, "border p-6 sm:p-7", t.line, className)}>
      <p className={cn("text-caption font-semibold uppercase tracking-[0.08em]", t.accent)}>Liên hệ {ctx.sectorName}</p>
      <h2 id={id} className={cn("mt-2 text-h4 font-semibold leading-snug", t.fg)}>
        Hỏi giá, tư vấn sản phẩm này
      </h2>

      <ul className={cn("mt-5 space-y-4 text-body", t.mute)}>
        <li className={row}>
          <Phone className={icon} aria-hidden />
          <span className="min-w-0">
            <span className="block text-caption">Hotline</span>
            {ctx.phones.map((p) => (
              <a key={p} href={telHref(p)} className={cn("block font-semibold tabular-nums hover:underline", t.fg)}>
                {p}
              </a>
            ))}
          </span>
        </li>
        <li className={row}>
          <MessageCircle className={icon} aria-hidden />
          <span className="min-w-0">
            <span className="block text-caption">Zalo</span>
            <a href={ctx.zalo} target="_blank" rel="noopener noreferrer" className={cn("font-semibold hover:underline", t.fg)}>
              Nhắn tin qua Zalo
            </a>
          </span>
        </li>
        <li className={row}>
          <MapPin className={icon} aria-hidden />
          <span className="min-w-0">
            <span className="block text-caption">Cửa hàng</span>
            <span className={t.fg}>{ctx.address}</span>
          </span>
        </li>
        <li className={row}>
          <Clock className={icon} aria-hidden />
          <span className="min-w-0">
            <span className="block text-caption">Giờ mở cửa</span>
            <span className={t.fg}>{ctx.hours}</span>
          </span>
        </li>
      </ul>

      <div className="mt-6 grid gap-2.5">
        {/* CONTACT FORM PAUSED: was "Gửi yêu cầu tư vấn" → contact form */}
        <a href={ctx.contactHref} className={cn(DETAIL_BUTTON, t.primary)}>
          <Phone aria-hidden /> <span>Gọi tư vấn <span className="tabular-nums">{ctx.phones[0]}</span></span>
        </a>
        <a href={ctx.mapsHref} target="_blank" rel="noopener noreferrer" className={cn(DETAIL_BUTTON, t.quiet)}>
          <Navigation aria-hidden /> Chỉ đường đến cửa hàng
        </a>
      </div>
    </section>
  );
}

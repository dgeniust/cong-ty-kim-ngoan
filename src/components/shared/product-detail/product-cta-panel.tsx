import Link from "next/link";
import { FileText, MessageCircle, Phone } from "lucide-react";
import { telHref } from "@/lib/verticals";
import { cn } from "@/lib/utils";
import type { ProductDetailContext } from "./context";
import { DETAIL_BUTTON, DETAIL_THEME, ZALO_BUTTON } from "./theme";

/**
 * Purchase actions next to the product photo (all three sectors).
 *
 * Agricultural and construction supplies are sold at wholesale / retail prices that change with the
 * season and the quantity, so there is no "add to cart": the actions are, in order of priority,
 *  1. "Nhận báo giá sỉ / đại lý" → contact form pre-filled with a quote request for this product;
 *  2. "Tư vấn … qua Zalo" → the company Zalo;
 *  3. "Gọi …" → one button per hotline of this sector (tyres have two).
 * Input: the page's {@link ProductDetailContext}. Output: a card with the note and the buttons.
 */
export function ProductCtaPanel({ ctx, className }: { ctx: ProductDetailContext; className?: string }) {
  const t = DETAIL_THEME[ctx.theme];
  return (
    <div className={cn(t.radius, t.raise, "p-5 sm:p-6", className)}>
      <p className={cn("text-caption font-semibold uppercase tracking-[0.08em]", t.accent)}>{ctx.copy.ctaKicker}</p>
      <p className={cn("mt-2 text-small leading-relaxed", t.mute)}>{ctx.copy.ctaNote}</p>

      <div className="mt-5 grid gap-2.5">
        <Link href={ctx.quoteHref} className={cn(DETAIL_BUTTON, t.primary)}>
          <FileText aria-hidden /> {ctx.copy.quoteLabel}
        </Link>
        <a href={ctx.zalo} target="_blank" rel="noopener noreferrer" className={cn(DETAIL_BUTTON, ZALO_BUTTON)}>
          <MessageCircle aria-hidden /> {ctx.copy.zaloLabel}
        </a>
        <div className={cn("grid gap-2.5", ctx.phones.length > 1 && "sm:grid-cols-2")}>
          {ctx.phones.map((p) => (
            <a key={p} href={telHref(p)} className={cn(DETAIL_BUTTON, t.secondary)} aria-label={`Gọi hotline ${p}`}>
              <Phone aria-hidden /> <span>{ctx.phones.length > 1 ? "Gọi" : "Gọi hotline"} <span className="tabular-nums">{p}</span></span>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}

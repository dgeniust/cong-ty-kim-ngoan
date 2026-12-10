import Link from "next/link";
import { FileText, MessageCircle, Phone } from "lucide-react";
import { telHref } from "@/lib/verticals";
import { cn } from "@/lib/utils";
import type { ProductDetailContext } from "./context";
import { Container } from "@/components/shared/container";
import { DETAIL_BUTTON, DETAIL_THEME, ZALO_BUTTON } from "./theme";

/**
 * Full-width call-to-action band near the end of the product page, for visitors who scrolled through
 * the details: wholesale quote, Zalo and the sector's main hotline. Copy: `copy.band`.
 */
export function ProductCtaBand({ ctx }: { ctx: ProductDetailContext }) {
  const t = DETAIL_THEME[ctx.theme];
  const main = ctx.phones[0];
  return (
    <section aria-labelledby="cta-band-title" className={cn("py-12 md:py-16", t.band)}>
      <Container className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-12">
        <div className="min-w-0">
          {/* the contact buttons always show; the banner text only when entered in the admin */}
          <h2 id="cta-band-title" className={cn("text-h3 font-semibold text-balance", t.bandTitle)}>
            {ctx.copy.band.title || "Liên hệ Kim Ngoan"}
          </h2>
          {ctx.copy.band.text && <p className={cn("mt-3 max-w-2xl text-lead leading-relaxed", t.bandMute)}>{ctx.copy.band.text}</p>}
        </div>
        <div className="grid gap-2.5 sm:grid-cols-3 lg:flex lg:flex-wrap lg:justify-end">
          <Link href={ctx.quoteHref} className={cn(DETAIL_BUTTON, t.bandPrimary)}>
            <FileText aria-hidden /> {ctx.copy.quoteLabel}
          </Link>
          <a href={ctx.zalo} target="_blank" rel="noopener noreferrer" className={cn(DETAIL_BUTTON, ZALO_BUTTON)}>
            <MessageCircle aria-hidden /> Nhắn Zalo
          </a>
          {main && (
            <a href={telHref(main)} className={cn(DETAIL_BUTTON, t.bandSecondary)}>
              <Phone aria-hidden /> <span className="tabular-nums">{main}</span>
            </a>
          )}
        </div>
      </Container>
    </section>
  );
}

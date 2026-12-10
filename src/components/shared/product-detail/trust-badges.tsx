import { BadgeCheck, Handshake, Headset, ReceiptText, Scissors, ShieldCheck, Truck, type LucideIcon } from "lucide-react";
import type { TrustIcon } from "@/constants/product-detail";
import { cn } from "@/lib/utils";
import type { ProductDetailContext } from "./context";
import { DETAIL_THEME } from "./theme";

const ICONS: Record<TrustIcon, LucideIcon> = {
  shield: ShieldCheck,
  invoice: ReceiptText,
  advice: Headset,
  truck: Truck,
  warranty: BadgeCheck,
  cut: Scissors,
  wholesale: Handshake,
};

/**
 * Service commitments ("trust badges") of the sector: genuine goods with invoices, technical advice,
 * delivery, wholesale… Input: the page context. Output: a 2-column list (1 column on small phones).
 * The wording is entered in the admin (common key "web.product.detail"); nothing is shown while it is empty.
 */
export function TrustBadges({ ctx, className }: { ctx: ProductDetailContext; className?: string }) {
  const t = DETAIL_THEME[ctx.theme];
  if (ctx.copy.trust.length === 0) return null; // commitments not entered in the admin yet
  return (
    <ul aria-label="Cam kết của Kim Ngoan" className={cn("grid gap-x-5 gap-y-4 min-[420px]:grid-cols-2", className)}>
      {ctx.copy.trust.map(({ icon, title, text }) => {
        const Icon = ICONS[icon];
        return (
          <li key={title} className="flex items-start gap-3">
            <span className={cn("grid size-10 shrink-0 place-items-center rounded-lg", t.iconBox)}>
              <Icon className="size-5" strokeWidth={1.75} aria-hidden />
            </span>
            <span className="min-w-0">
              <span className={cn("block text-small font-semibold leading-snug", t.fg)}>{title}</span>
              <span className={cn("mt-0.5 block text-caption leading-snug", t.mute)}>{text}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

import { ChevronDown } from "lucide-react";
import { JsonLd } from "@/components/shared/json-ld";
import { cn } from "@/lib/utils";
import type { ProductDetailContext } from "./context";
import { DETAIL_THEME } from "./theme";

/**
 * Frequently asked questions of the sector, as an accordion. Server Component, no JavaScript:
 * native `<details>`/`<summary>` (keyboard and screen-reader friendly, works before hydration).
 * The first question starts open. A schema.org `FAQPage` block is emitted for search engines with
 * exactly the visible questions and answers.
 * Input: the page context and the heading id (for `aria-labelledby`).
 */
export function ProductFaq({ ctx, id = "hoi-dap-title", className }: { ctx: ProductDetailContext; id?: string; className?: string }) {
  const t = DETAIL_THEME[ctx.theme];
  const { faq, faqTitle } = ctx.copy;
  if (faq.length === 0) return null; // nothing entered in Admin → Nội dung website → Trang chi tiết sản phẩm
  return (
    <section aria-labelledby={id} className={className}>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
        }}
      />
      <h2 id={id} className={cn("text-h3 font-semibold", t.fg)}>
        {faqTitle}
      </h2>
      <div className={cn("mt-6 divide-y border-y", t.line, "[&>*]:border-inherit")}>
        {faq.map((f, i) => (
          <details key={f.q} open={i === 0} className="group">
            <summary
              className={cn(
                "flex cursor-pointer list-none items-start justify-between gap-4 py-4 text-left text-body font-semibold leading-snug [&::-webkit-details-marker]:hidden",
                t.fg,
              )}
            >
              <span>{f.q}</span>
              <ChevronDown className={cn("mt-0.5 size-5 shrink-0 transition-transform duration-200 group-open:rotate-180", t.mute)} aria-hidden />
            </summary>
            <p className={cn("pb-5 pr-9 text-body leading-relaxed", t.mute)}>{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

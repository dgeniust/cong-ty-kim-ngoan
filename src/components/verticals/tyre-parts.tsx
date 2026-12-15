import Link from "@/components/shared/link";
import { ArrowRight, ArrowUpRight, Check, Phone } from "lucide-react";
import type { CatalogProduct } from "@/types/catalog";
import type { TyreTier } from "@/constants/vertical-extras";
import { telHref } from "@/lib/verticals";
import { cn } from "@/lib/utils";
import { SmartImage } from "@/components/shared/smart-image";
import { ProductVisual } from "./product-visual";

const spec = (p: CatalogProduct, name: string) => p.specs.find((s) => s.name === name)?.value ?? "";
/** “91 (615 kg)” → { code: "91", detail: "615 kg" } */
const split = (v: string) => {
  const m = v.match(/^([^\s(]+)\s*\(([^)]+)\)/);
  return m ? { code: m[1], detail: m[2] } : { code: v, detail: "" };
};

/**
 * Tyre card of the "Lốp được hỏi nhiều" carousel: the product photo (whole tyre on white), then load + speed index
 * (e.g. 91V) and the 3 spec lines WHEN the product has them, name, short text. The card used to have no photo at
 * all and the spec block was empty for products without those specs – the carousel showed blank cards.
 */
export function TyreLabel({ product: p, href }: { product: CatalogProduct; href: string }) {
  const load = split(spec(p, "Chỉ số tải"));
  const speed = split(spec(p, "Chỉ số tốc độ"));
  const structure = spec(p, "Kết cấu");
  const rows = [
    ["Tải tối đa / lốp", load.detail],
    ["Tốc độ tối đa", speed.detail],
    ["Kết cấu", structure],
  ].filter(([, v]) => v);
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border-t-4 border-v-spark bg-v-raise ring-1 ring-v-line transition-shadow duration-300 hover:shadow-[0_12px_32px_-14px_rgb(0_0_0/0.28)]">
      <div className="relative aspect-[4/3] bg-white">
        {p.images?.[0] ? (
          <SmartImage src={p.images[0]} alt={p.name} fill sizes="290px" className="v-hover-zoom object-contain p-4" />
        ) : (
          <ProductVisual name={p.name} art={p.art} className="absolute inset-0" />
        )}
        {load.code && speed.code && (
          <span className="absolute right-3 top-3 rounded-full bg-v-pill px-2.5 py-0.5 text-caption font-semibold tabular-nums text-v-on-pill">
            {load.code}
            {speed.code}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        {rows.length > 0 && (
          <dl className="mb-4 space-y-1.5 border-b border-v-line pb-4 text-caption">
            {rows.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3">
                <dt className="text-v-mute">{k}</dt>
                <dd className="truncate text-right font-medium text-v-fg">{v}</dd>
              </div>
            ))}
          </dl>
        )}
        <h3 className="text-body font-semibold leading-snug text-v-fg">
          <Link href={href} className="after:absolute after:inset-0 after:rounded-2xl after:content-[''] group-hover:text-v-accent">
            {p.name}
          </Link>
        </h3>
        <p className="mt-1 line-clamp-2 text-small text-v-mute">{p.shortDescription}</p>
        <span aria-hidden className="mt-auto inline-flex items-center gap-1 pt-4 text-small font-semibold text-v-accent">
          Xem chi tiết <ArrowUpRight className="size-4 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </span>
      </div>
    </article>
  );
}

function Score({ label, value }: { label: string; value: number }) {
  return (
    <div className="grid grid-cols-[7.5rem_1fr] items-center gap-3 text-caption">
      <span className="text-v-mute">{label}</span>
      <span className="flex gap-1" role="img" aria-label={`${label}: ${value} trên 5`}>
        {[1, 2, 3, 4, 5].map((i) => (
          <span key={i} className={cn("h-2 flex-1 rounded-full", i <= value ? "bg-v-accent" : "bg-black/[0.08]")} />
        ))}
      </span>
    </div>
  );
}

/**
 * Three tyre tiers side by side (price anchoring); the middle tier is highlighted as "most chosen".
 * Products in each tier are picked by brand (constants/vertical-extras.ts).
 */
export function TyreTiers({ tiers, products, base, phone }: { tiers: TyreTier[]; products: CatalogProduct[]; base: string; phone: string }) {
  return (
    <ul className="grid gap-4 lg:grid-cols-3 lg:items-center">
      {tiers.map((t) => {
        const items = products.filter((p) => t.brands.includes(p.brand)).slice(0, 3);
        return (
          <li
            key={t.id}
            className={cn(
              "relative flex flex-col rounded-2xl p-6 sm:p-8",
              t.popular ? "v-band-accent shadow-[0_24px_50px_-24px_rgb(120_45_10/0.6)] lg:py-11" : "bg-v-raise text-v-fg ring-1 ring-v-line",
            )}
          >
            {t.popular && <span className="absolute -top-3 left-6 rounded-full bg-v-accent px-3 py-1 text-caption font-semibold text-v-on-accent sm:left-8">Nhiều người chọn</span>}
            <p className="text-caption font-medium text-v-mute">{t.brands.join(" · ")}</p>
            <h3 className="mt-1.5 text-h2 font-semibold !text-current">{t.name}</h3>
            <p className="mt-1.5 text-body text-v-mute">{t.tagline}</p>
            <div className={cn("mt-6 space-y-2.5 rounded-xl p-4", t.popular ? "theme-lopxe bg-v-bg" : "bg-black/[0.03]")}>
              {t.scores.map((s) => (
                <Score key={s.label} {...s} />
              ))}
            </div>
            <ul className="mt-6 space-y-2 text-small">
              {t.fits.map((f) => (
                <li key={f} className="flex items-start gap-2">
                  <Check className="mt-0.5 size-4 shrink-0 text-v-accent" strokeWidth={3} aria-hidden /> {f}
                </li>
              ))}
            </ul>
            {items.length > 0 && (
              <ul className="mt-6 border-t border-v-line pt-4 text-small">
                {items.map((p) => (
                  <li key={p.slug}>
                    <Link href={`${base}/san-pham/${p.slug}`} className="group flex min-h-9 items-center justify-between gap-3 hover:text-v-accent">
                      <span className="line-clamp-2 min-w-0">{p.name}</span>
                      <ArrowRight className="size-4 shrink-0 opacity-50 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <a
              href={telHref(phone)}
              className={cn(
                "mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-full text-body font-semibold transition-colors",
                t.popular ? "bg-v-accent text-v-on-accent hover:bg-v-accent-hover" : "border border-v-line hover:border-v-accent hover:text-v-accent",
              )}
            >
              <Phone className="size-4" aria-hidden /> Hỏi giá mức {t.name.toLowerCase()}
            </a>
          </li>
        );
      })}
    </ul>
  );
}

import Link from "@/components/shared/link";
import { ArrowRight } from "lucide-react";
import type { Product } from "@/types/phanbon";
import { cn } from "@/lib/utils";
import { SmartImage } from "@/components/shared/smart-image";
import { ProductFlag } from "@/components/shared/product-flag";

export type LabelProduct = Pick<Product, "slug" | "name" | "categorySlug" | "categoryName" | "shortDescription" | "images" | "ingredients" | "crops" | "packing" | "flag" | "featured" | "isNew">;

const NUTRIENT = [
  { key: "Đạm", short: "N", bar: "bg-brand-500" },
  { key: "Lân", short: "P", bar: "bg-sun-300" },
  { key: "Kali", short: "K", bar: "bg-brand-900" },
] as const;
const pct = (v: string) => {
  const m = v.match(/([\d.,]+)\s*%/);
  return m ? Number(m[1].replace(",", ".")) : null;
};

/** Reads the N-P-K formula from the ingredients (Đạm / Lân / Kali). Returns null for non-NPK products. */
export function npkOf(p: Pick<Product, "ingredients" | "name">) {
  const vals = NUTRIENT.map((n) => {
    const row = p.ingredients.find((i) => i.name.startsWith(n.key));
    return row ? pct(row.value) : null;
  });
  if (vals.some((v) => v === null)) return null;
  const extra = p.name.match(/\d+-\d+-\d+\s*(\+\s*[\p{L}\d]+)/u)?.[1]?.replace(/\s+/g, "");
  return { values: vals as number[], formula: vals.join("-"), extra };
}

/**
 * "Bag label" product card: green band with the category (and, once the backend stores ingredients,
 * the formula as printed on the bag), then the product photo, name and short description.
 * Input: the product. Output: a card whose whole surface links to the product page.
 * Without a photo (`images: []`) the shared branded placeholder is shown, so the card never looks empty.
 * The N–P–K bars / main ingredients are kept below as TODO(BE) until the backend has those fields.
 */
export function NpkLabel({ product: p, className }: { product: LabelProduct; className?: string }) {
  const category = p.categoryName;
  const isDrug = p.categorySlug.startsWith("thuoc") || p.categorySlug === "kich-thich-sinh-truong";
  /* TODO(BE): restore together with the commented-out formula band / N-P-K bars below
  const npk = npkOf(p);
  const max = npk ? Math.max(30, ...npk.values) : 1;
  // not NPK: use the main ingredient with a % as the "formula" (e.g. "60% K₂O", "≥ 55% hữu cơ")
  const main = !npk ? p.ingredients.find((i) => /%/.test(i.value)) : undefined;
  const mainTag = main ? (main.name.match(/\(([^)]+)\)/)?.[1]?.replace(/hh$/, "") ?? main.name.split(" ").slice(-2).join(" ").toLowerCase()) : "";
  */
  return (
    <article className={cn("group relative flex h-full flex-col overflow-hidden rounded-2xl bg-white ring-1 ring-brand-900/10 transition-shadow duration-300 hover:shadow-lift", className)}>
      <div className={cn("relative px-5 pb-4 pt-4", isDrug ? "bg-brand-100 text-brand-900" : "bg-brand-900 text-white")}>
        <p className={cn("flex items-center justify-between gap-3 text-caption", isDrug ? "text-brand-800" : "text-white/70")}>
          <span className="truncate">{category}</span>
        </p>
        {/* formula / main ingredient: derived from `ingredients` – not in the backend yet */}
        {/* TODO(BE): not in the backend yet
        <p className="mt-1.5 flex items-baseline gap-1.5 font-semibold tabular-nums leading-none tracking-[-0.03em]">
          {npk ? (
            <>
              <span className="whitespace-nowrap text-h3">{npk.formula}</span>
              {npk.extra && <span className="text-body text-sun-300">{npk.extra}</span>}
            </>
          ) : main && !isDrug ? (
            <>
              <span className="whitespace-nowrap text-h3">{main.value.replace(/\s+/g, " ")}</span>
              <span className="truncate text-body text-sun-300">{mainTag}</span>
            </>
          ) : (
            <span className="text-h4 line-clamp-1 leading-tight tracking-[-0.01em]">{isDrug ? "Thuốc BVTV" : category}</span>
          )}
        </p>
        */}
      </div>

      {/* product photo from the backend (first image), or the branded placeholder.
          object-contain + padding: packshots (bags, bottles) are shown whole – never cut at the top/bottom. */}
      <div className="relative aspect-[4/3] overflow-hidden bg-white">
        <SmartImage
          src={p.images[0]}
          alt={p.name}
          fill
          sizes="(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 90vw"
          className="object-contain p-3 transition-transform duration-700 ease-out group-hover:scale-[1.04]"
        />
        <ProductFlag flag={p.flag} className="absolute left-3 top-3" />
      </div>

      <div className="flex flex-1 flex-col p-5">
        {/* TODO(BE): not in the backend yet
        {npk ? (
          <dl className="space-y-2" aria-label={`Tỉ lệ dinh dưỡng ${npk.formula}`}>
            {NUTRIENT.map((n, i) => (
              <div key={n.short} className="grid grid-cols-[4.25rem_1fr_2.5rem] items-center gap-2.5 text-caption">
                <dt className="text-ink-muted">
                  <span className="font-semibold text-brand-900">{n.short}</span> {n.key.toLowerCase()}
                </dt>
                <dd className="h-2 overflow-hidden rounded-full bg-surface">
                  <span className={cn("block h-full rounded-full transition-[width] duration-700 ease-out", n.bar)} style={{ width: `${(npk.values[i] / max) * 100}%` }} />
                </dd>
                <dd className="text-right font-semibold tabular-nums text-brand-900">{npk.values[i]}%</dd>
              </div>
            ))}
          </dl>
        ) : (
          <dl className="space-y-1.5 text-caption">
            {p.ingredients.slice(0, 3).map((i) => (
              <div key={i.name} className="flex justify-between gap-3 border-b border-dashed border-brand-900/10 pb-1.5 last:border-0">
                <dt className="min-w-0 leading-snug text-ink-muted">{i.name}</dt>
                <dd className="shrink-0 font-semibold text-brand-900">{i.value}</dd>
              </div>
            ))}
          </dl>
        )}
        */}

        <div className="mb-4">
          <h3 className="text-body font-semibold leading-snug text-brand-900">
            <Link href={`/phanbon/san-pham/${p.slug}`} className="after:absolute after:inset-0 after:rounded-2xl after:content-[''] group-hover:text-brand-700">
              {p.name}
            </Link>
          </h3>
          {p.shortDescription && <p className="mt-1.5 line-clamp-2 text-small leading-relaxed text-ink-muted">{p.shortDescription}</p>}
        </div>
        {/* TODO(BE): <p className="mt-1.5 line-clamp-1 text-caption text-ink-muted">Hợp: {p.crops.join(" · ")}</p> */}
        <p className="mt-auto flex items-center justify-between gap-3 border-t border-brand-900/10 pt-3 text-caption">
          {/* TODO(BE): <span className="truncate text-ink-subtle">{p.packing.join(" / ")}</span> */}
          <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-brand-700">
            Chi tiết <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
          </span>
        </p>
      </div>
    </article>
  );
}

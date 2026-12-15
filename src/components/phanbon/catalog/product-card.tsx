import Link from "@/components/shared/link";
import { SmartImage } from "@/components/shared/smart-image";
import { ProductFlag } from "@/components/shared/product-flag";
import type { Product } from "@/types/phanbon";

/** Whole card is one link target (stretched link on the title) – bigger hit area, single tab stop. */
export function ProductCard({ product, headingLevel = "h3", priority = false }: { product: Product; headingLevel?: "h2" | "h3"; /** above-the-fold image → load early (LCP) */ priority?: boolean }) {
  const href = `/phanbon/san-pham/${product.slug}`;
  const Heading = headingLevel;
  const category = product.categoryName;
  return (
    <article className="group relative flex flex-col">
      {/* white + object-contain: packshots are shown whole (no cut top/bottom) */}
      <div className="relative aspect-square overflow-hidden rounded-2xl bg-white ring-1 ring-brand-900/5">
        <SmartImage
          src={product.images[0]}
          alt={product.name}
          fill
          loading={priority ? "eager" : undefined}
          fetchPriority={priority ? "high" : undefined}
          sizes="(min-width: 1280px) 18vw, (min-width: 768px) 30vw, 50vw"
          className="object-contain p-3 transition-transform duration-700 ease-out group-hover:scale-[1.04]"
        />
        <ProductFlag flag={product.flag} className="absolute left-3 top-3" />
      </div>
      <div className="flex flex-1 flex-col pt-4 sm:pt-5">
        {category && <p className="text-caption font-medium leading-snug text-brand-600">{category}</p>}
        <Heading className="mt-1.5 text-body font-semibold text-brand-900 sm:min-h-[2lh] sm:text-title">
          <Link
            href={href}
            className="after:absolute after:inset-0 after:rounded-2xl after:content-[''] group-hover:text-brand-700 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-brand-500 focus-visible:after:ring-offset-4"
          >
            {product.name}
          </Link>
        </Heading>

        {/* <p className="mt-2 line-clamp-2 text-small leading-relaxed text-ink-muted max-sm:hidden sm:min-h-[2lh]">{product.shortDescription}</p>
        <p className="mt-auto pt-2 text-caption text-ink-subtle sm:pt-3">{product.packing.join(" / ")}</p> */}

        {/* max 2 lines with "…" (full text on the detail page). Hidden on phones via max-sm:hidden – NOT "hidden sm:block":
            `block` overrides the -webkit-box display that line-clamp needs, and the whole text showed. */}
        <p className="mt-2 line-clamp-2 text-small leading-relaxed text-ink-muted max-sm:hidden">{product.shortDescription}</p>
        {/* TODO(BE): <p className="mt-auto pt-2 text-caption text-ink-subtle sm:pt-3">{product.packing.join(" / ")}</p> */}
      </div>
    </article>
  );
}

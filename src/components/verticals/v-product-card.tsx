import Link from "@/components/shared/link";
import { ArrowUpRight } from "lucide-react";
import type { CatalogProduct } from "@/types/catalog";
import { VERTICALS } from "@/lib/verticals";
import { ProductVisual } from "./product-visual";
import { ProductFlag } from "@/components/shared/product-flag";

/** Notion-style product card: card background, hairline border, 12px corners, image in an 8px frame; the whole card is one link. */
export function VProductCard({ product, headingLevel: Heading = "h3", priority = false }: { product: CatalogProduct; headingLevel?: "h2" | "h3"; /** above-the-fold card → image requested right away */ priority?: boolean }) {
  const href = `${VERTICALS[product.site].base}/san-pham/${product.slug}`;
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-xl bg-v-raise transition-shadow duration-300 hover:shadow-[0_12px_32px_-14px_rgb(0_0_0/0.28)]">
      <div className="relative m-1.5 mb-0">
        <ProductVisual name={product.name} art={product.art} image={product.images?.[0]} sizes="(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 50vw" eager={priority} className="aspect-square !rounded-lg" artClassName="v-hover-zoom" />
        <ProductFlag flag={product.flag} className="absolute left-2.5 top-2.5" />
      </div>
      <div className="flex flex-1 flex-col p-4">

        {/* <p className="truncate text-caption text-v-mute">{product.brand}</p>
        <Heading className="mt-0.5 text-body font-semibold leading-snug tracking-[-0.01em] text-v-fg sm:min-h-[2lh]"> */}

        {/* TODO(BE): <p className="text-caption text-v-mute">{product.brand}</p> */}
        <Heading className="mt-0.5 text-body font-semibold leading-snug tracking-[-0.01em] text-v-fg">

          <Link href={href} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:rounded-xl focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-v-accent">
            {product.name}
          </Link>
        </Heading>
        <p className="mt-1.5 line-clamp-2 text-small leading-relaxed text-v-mute max-sm:hidden sm:min-h-[2lh]">{product.shortDescription}</p>
        <div className="mt-auto flex items-center justify-between gap-2 pt-4">

          {/* <span className="min-w-0 rounded-md bg-v-chip px-1.5 py-1 text-[11px] font-medium leading-tight tabular-nums text-v-fg min-[375px]:px-2 min-[375px]:text-caption">{product.keySpec}</span> */}

          {/* TODO(BE): <span className="truncate rounded-md bg-v-chip px-2 py-1 text-caption font-medium tabular-nums text-v-fg">{product.keySpec}</span> */}

          <ArrowUpRight className="size-4 shrink-0 text-v-mute transition-[color,transform] duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-v-accent" aria-hidden />
        </div>
      </div>
    </article>
  );
}

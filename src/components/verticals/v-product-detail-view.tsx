import type { ProductDetailContext } from "@/components/shared/product-detail/context";
import { ProductCtaBand } from "@/components/shared/product-detail/product-cta-band";
import { ProductCtaPanel } from "@/components/shared/product-detail/product-cta-panel";
import { ProductFaq } from "@/components/shared/product-detail/product-faq";
import { SectorContactCard } from "@/components/shared/product-detail/sector-contact-card";
import { TrustBadges } from "@/components/shared/product-detail/trust-badges";
import { CollapsibleContent } from "@/components/shared/collapsible-content";
import { RichTextHtml } from "@/components/shared/rich-text/rich-text-html";
import { Container } from "@/components/shared/container";
import { Reveal } from "@/components/shared/reveal";
import { ProductGallery } from "@/components/phanbon/catalog/product-gallery";
import { ProductVisual } from "./product-visual";
import { VPageHead } from "./v-page-head";
import { VProductCard } from "./v-product-card";
import { ProductFlag } from "@/components/shared/product-flag";
import { VHeading } from "./v-section";
import type { Vertical } from "@/lib/verticals";
import type { CatalogProduct } from "@/types/catalog";

/**
 * Body of a tyre / steel product page – purely presentational, shared by the public page
 * (app/(verticals)/[site]/san-pham/[slug]) and the admin live preview (/admin/xem-truoc/san-pham), so the
 * preview is exactly the page customers will see.
 *
 * Input: `vertical` (sector settings), `product`, its `category`, `descriptionHtml` (long description
 * ALREADY sanitized, "" hides the block), `ctx` (contact data + sector copy) and `related` (suggestions).
 * The product JSON-LD is added by the page.
 */
export function VProductDetailView({
  vertical,
  product,
  category,
  descriptionHtml,
  ctx,
  related,
}: {
  vertical: Vertical;
  product: CatalogProduct;
  category?: { slug: string; name: string };
  descriptionHtml: string;
  ctx: ProductDetailContext;
  related: CatalogProduct[];
}) {
  return (
    <>
      <VPageHead
        vertical={vertical}
        crumbs={[
          { label: "Sản phẩm", href: `${vertical.base}/san-pham` },
          ...(category ? [{ label: category.name, href: `${vertical.base}/san-pham?nhom=${category.slug}` }] : []),
          { label: product.name },
        ]}
        title={product.name}
      />

      <Container className="grid gap-10 py-12 md:py-16 lg:grid-cols-2 lg:gap-16">
        {/* every photo of the product (large photo + thumbnails, others pre-loaded), like the fertilizer page –
            only the first one used to be shown. No photo → the product drawing. */}
        {product.images?.length ? (
          <div className="animate-rise lg:sticky lg:top-28 lg:self-start">
            <ProductGallery images={product.images} alt={product.name} flag={product.flag} tone="vertical" />
          </div>
        ) : (
          <div className="relative lg:sticky lg:top-28 lg:self-start">
            <ProductVisual name={product.name} art={product.art} preload sizes="(min-width: 1024px) 50vw, 100vw" className="animate-rise aspect-square" />
            <ProductFlag flag={product.flag} className="absolute left-4 top-4" />
          </div>
        )}

        {/* SHORT part: identity, key spec, short description, highlights, quote box */}
        <div>
          {/* brand, SKU, key spec, highlights, specs: not in the backend yet */}
          <p className="text-small text-v-mute">
            {/* TODO(BE): {product.brand} <span className="text-v-mark">/</span> {product.sku} */}
          </p>
          {/* TODO(BE): <p className="mt-3"><span className="inline-block rounded-full bg-v-pill px-4 py-1 text-h2 font-semibold tabular-nums text-v-on-pill">{product.keySpec}</span></p> */}
          <p className="mt-5 text-title leading-relaxed text-v-mute">{product.shortDescription}</p>

          {/* TODO(BE): not in the backend yet
          <ul className="mt-8 space-y-3">
            {product.highlights.map((h) => (
              <li key={h} className="flex gap-3 text-lead text-v-fg">
                <span className="mt-1 grid size-5 shrink-0 place-items-center rounded-full bg-v-accent text-v-on-accent"><Check className="size-3.5" strokeWidth={3} aria-hidden /></span>
                {h}
              </li>
            ))}
          </ul>
          */}

          <ProductCtaPanel ctx={ctx} className="mt-9" />
          <TrustBadges ctx={ctx} className="mt-8" />
        </div>
      </Container>

      {/* Details: long description (backend `long_description`, only when present) and the FAQ on the left,
          this sector's contact card on the right (sticky on desktop). */}
      <section aria-label="Chi tiết và hỏi đáp" className="border-t border-v-line py-14 md:py-20">
        <Container className="grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:gap-16">
          <div className="min-w-0 space-y-14">
            {descriptionHtml && (
              <div data-preview-anchor="description">
                <h2 id="chi-tiet-title" className="text-h2 v-display text-v-fg">Chi tiết sản phẩm</h2>
                {/* rich text written in the admin editor – already sanitized by the caller */}
                {/* long text: collapsed with "Xem thêm" – the visitor decides whether to read it all */}
                <CollapsibleContent className="mt-6" moreLabel="Xem thêm chi tiết" lessLabel="Thu gọn" buttonClassName="text-v-fg">
                  <RichTextHtml safeHtml={descriptionHtml} className="max-w-[68ch] text-v-mute [&_h3]:text-v-fg [&_h4]:text-v-fg [&_strong]:text-v-fg [&_th]:text-v-fg" />
                </CollapsibleContent>
            {/* TODO(BE): not in the backend yet (rendered when product.specs.length > 0)
                <h3 className="text-h4 font-semibold text-v-fg">Thông số kỹ thuật</h3>
                <dl className="mt-4 overflow-hidden rounded-xl bg-v-raise">
                  {product.specs.map((s, i) => (
                    <div key={s.name} className={`grid grid-cols-[42%_1fr] gap-4 px-4 py-3.5 text-body ${i > 0 ? "border-t border-v-line" : ""}`}>
                      <dt className="text-v-mute">{s.name}</dt>
                      <dd className="font-semibold text-v-fg">{s.value}</dd>
                    </div>
                  ))}
                </dl>
            */}
              </div>
            )}
            <ProductFaq ctx={ctx} />
          </div>
          <SectorContactCard ctx={ctx} className="lg:sticky lg:top-28 lg:self-start" />
        </Container>
      </section>

      <ProductCtaBand ctx={ctx} />

      {related.length > 0 && (
        <section aria-labelledby="lien-quan-title" className="border-t border-v-line bg-v-sunk py-16 md:py-24">
          <Container>
            <VHeading id="lien-quan-title" title={ctx.copy.moreTitle} href={`${vertical.base}/san-pham`} />
            <div className="grid grid-cols-2 gap-x-3 gap-y-10 md:gap-x-5 lg:grid-cols-4">
              {related.map((p, i) => (
                <Reveal key={p.slug} delay={i * 70}><VProductCard product={p} /></Reveal>
              ))}
            </div>
          </Container>
        </section>
      )}
    </>
  );
}

import { realImage } from "@/lib/og";
import { fitTitle, metaDescription, socialMeta } from "@/lib/seo";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductVisual } from "@/components/verticals/product-visual";
import { VPageHead } from "@/components/verticals/v-page-head";
import { VProductCard } from "@/components/verticals/v-product-card";
import { VHeading } from "@/components/verticals/v-section";
import { JsonLd } from "@/components/shared/json-ld";
import { Reveal } from "@/components/shared/reveal";
import { getCategories, getCategory, getProduct, getProducts } from "@/lib/data/catalog";
import { absoluteUrl } from "@/lib/site";
import { resolveSite } from "@/lib/site-params";
import { CATALOG_SITES, isCatalogSite } from "@/lib/verticals";
import { getSettings } from "@/lib/settings/server";
import { Container } from "@/components/shared/container";
import { siteNameFor } from "@/lib/site-name";
import { prerenderParams } from "@/lib/api/prerender";
import { isRichTextEmpty, richTextToPlain } from "@/lib/rich-text/format";
import { RichTextContent } from "@/components/shared/rich-text/rich-text-content";
import { buildProductDetailContext } from "@/components/shared/product-detail/context";
import { ProductCtaPanel } from "@/components/shared/product-detail/product-cta-panel";
import { TrustBadges } from "@/components/shared/product-detail/trust-badges";
import { ProductFaq } from "@/components/shared/product-detail/product-faq";
import { SectorContactCard } from "@/components/shared/product-detail/sector-contact-card";
import { ProductCtaBand } from "@/components/shared/product-detail/product-cta-band";
import { pickSuggestions } from "@/lib/product-suggestions";

type Params = Promise<{ site: string; slug: string }>;

/** Products / articles added from the admin after the build still resolve. */
export const dynamicParams = true;

export function generateStaticParams() {
  return prerenderParams("catalog product pages", async () => {
    const all = await Promise.all(CATALOG_SITES.map(async (site) => (await getProducts(site)).map((p) => ({ site, slug: p.slug }))));
    return all.flat();
  });
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { VERTICALS, COMPANY } = await getSettings();
  const { site, slug } = await params;
  if (!isCatalogSite(site)) return {};
  const p = await getProduct(site, slug);
  if (!p) return {};
  const v = VERTICALS[site];
  const url = `${v.base}/san-pham/${p.slug}`;
  const title = p.name; // TODO(BE): `${p.name} – ${p.keySpec}` once the backend has the key spec
  const description = metaDescription([p.shortDescription, `${p.name} chính hãng tại Kim Ngoan – ${COMPANY.area}` /* TODO(BE): brand + keySpec */, site === "lopxe" ? "Tư vấn đúng cỡ, gọi hoặc nhắn Zalo để nhận báo giá" : "Gửi quy cách, khối lượng để nhận báo giá, giao tận công trình"]);
  return {
    title: fitTitle(p.name, `${v.name} Kim Ngoan`),
    description,
    ...socialMeta({ title, description, path: url, siteName: await siteNameFor(site), image: realImage(p.images?.[0]) ? p.images?.[0] : undefined }),
  };
}

export default async function ProductDetail({ params }: { params: Params }) {
  const settings = await getSettings();
  const { site: rawSite, slug } = await params;
  const { site, vertical } = await resolveSite(rawSite);
  const product = await getProduct(site, slug);
  if (!product) notFound();
  const category = await getCategory(site, product.categorySlug);
  const [allProducts, categories] = await Promise.all([getProducts(site), getCategories(site)]);
  const related = pickSuggestions(allProducts, product, (slug) => categories.find((c) => c.slug === slug)?.parent);
  const ctx = buildProductDetailContext(settings, site, product);
  const url = `${vertical.base}/san-pham/${product.slug}`;

  const structured = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: richTextToPlain(product.description) || product.shortDescription,
    sku: product.sku || undefined, // TODO(BE)
    brand: product.brand ? { "@type": "Brand", name: product.brand } : undefined, // TODO(BE)
    category: category?.name,
    url: absoluteUrl(url),
    ...(product.images?.length ? { image: product.images.map((i) => absoluteUrl(i)) } : {}),
    additionalProperty: product.specs.map((s) => ({ "@type": "PropertyValue", name: s.name, value: s.value })),
  };

  return (
    <>
      <JsonLd data={structured} />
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
        <div className="lg:sticky lg:top-28 lg:self-start">
          <ProductVisual name={product.name} art={product.art} image={product.images?.[0]} preload sizes="(min-width: 1024px) 50vw, 100vw" className="animate-rise aspect-square" />
        </div>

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
            {!isRichTextEmpty(product.description) && (
              <div>
                <h2 id="chi-tiet-title" className="text-h2 v-display text-v-fg">Chi tiết sản phẩm</h2>
                {/* rich text written in the admin editor, sanitized on the server before rendering */}
                <RichTextContent html={product.description} className="mt-6 max-w-[68ch] text-v-mute [&_h3]:text-v-fg [&_h4]:text-v-fg [&_strong]:text-v-fg [&_th]:text-v-fg" />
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

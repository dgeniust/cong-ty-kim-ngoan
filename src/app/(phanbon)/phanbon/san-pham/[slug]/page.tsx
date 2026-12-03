import { realImage } from "@/lib/og";
import { telHref } from "@/lib/verticals";
import { fitTitle, metaDescription, socialMeta } from "@/lib/seo";
import { getSettings } from "@/lib/settings/server";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageCircle, Phone, ShieldCheck, Sprout, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/shared/container";
import { JsonLd } from "@/components/shared/json-ld";
import { MoreLink } from "@/components/shared/more-link";
import { SectionHeading } from "@/components/phanbon/section-heading";
import { Breadcrumbs, type Crumb } from "@/components/phanbon/catalog/breadcrumbs";
import { ProductCard } from "@/components/phanbon/catalog/product-card";
import { ProductGallery } from "@/components/phanbon/catalog/product-gallery";
import { getContent } from "@/lib/content/store";
import { getFertilizerCategories } from "@/lib/categories/server";
import { getFertilizerProduct as getProduct, getFertilizerProducts } from "@/lib/products/server";
import { absoluteUrl } from "@/lib/site";
import { siteNameFor } from "@/lib/site-name";
import { prerenderParams } from "@/lib/api/prerender";
import { isRichTextEmpty, richTextToPlain } from "@/lib/rich-text/format";
import { RichTextContent } from "@/components/shared/rich-text/rich-text-content";

type Params = Promise<{ slug: string }>;

/** Products / articles added from the admin after the build still resolve. */
export const dynamicParams = true;

export function generateStaticParams() {
  return prerenderParams("fertilizer product pages", async () => {
    return (await getFertilizerProducts()).map((p) => ({ slug: p.slug }));
  });
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const p = await getProduct((await params).slug);
  if (!p) return {};
  const { COMPANY } = await getSettings();
  const url = `/phanbon/san-pham/${p.slug}`;
  const description = metaDescription([p.shortDescription, `${p.categoryName ?? "Sản phẩm"} chính hãng tại Kim Ngoan – ${COMPANY.area}`, "Tư vấn kỹ thuật miễn phí, giao tận vườn"]);
  return {
    title: fitTitle(p.name, "Kim Ngoan"),
    description,
    ...socialMeta({ title: p.name, description, path: url, siteName: await siteNameFor("phanbon"), image: realImage(p.images[0]) ? p.images[0] : undefined }),
  };
}

const TRUST = [
  { icon: ShieldCheck, label: "Hàng chính hãng, có nguồn gốc rõ ràng" },
  { icon: Truck, label: "Giao tận vườn khu vực {area}" },
  { icon: Sprout, label: "Kỹ thuật viên tư vấn miễn phí" },
];

const SECTIONS = [
  { id: "mo-ta", label: "Mô tả" },
  // TODO(BE): sections below are commented out until the backend stores ingredients / uses / usage
  // { id: "thanh-phan", label: "Thành phần" },
  // { id: "cong-dung", label: "Công dụng" },
  // { id: "huong-dan", label: "Hướng dẫn sử dụng" },
];

/* TODO(BE): restore together with the commented-out spec list that uses it
function Spec({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[120px_minmax(0,1fr)] items-start gap-4 py-3.5 sm:grid-cols-[140px_minmax(0,1fr)]">
      <dt className="text-body text-ink-muted">{label}</dt>
      <dd className="text-body font-medium text-brand-900">{children}</dd>
    </div>
  );
}
*/

function DetailBlock({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-28">
      <h2 id={`${id}-title`} className="text-h3 font-bold text-brand-900">
        {title}
      </h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}

export default async function ProductDetailPage({ params }: { params: Params }) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) notFound();
  const [{ site }, { COMPANY }] = await Promise.all([getContent(), getSettings()]);

  const categories = await getFertilizerCategories();
  const getCategory = (slug: string) => categories.find((c) => c.slug === slug);
  const category = getCategory(product.categorySlug);
  const parent = category?.parent ? getCategory(category.parent) : undefined;
  const crumbs: Crumb[] = [{ label: "Sản phẩm", href: "/phanbon/san-pham" }];
  if (parent) crumbs.push({ label: parent.name, href: `/phanbon/danh-muc/${parent.slug}` });
  if (category) crumbs.push({ label: category.name, href: `/phanbon/danh-muc/${category.slug}` });
  crumbs.push({ label: product.name });

  const related = (await getFertilizerProducts())
    .filter((p) => p.slug !== product.slug)
    .sort((a, b) => Number(b.categorySlug === product.categorySlug) - Number(a.categorySlug === product.categorySlug))
    .filter((p) => getCategory(p.categorySlug)?.parent === category?.parent)
    .slice(0, 4);

  const structured = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    sku: product.sku || undefined, // TODO(BE)
    description: richTextToPlain(product.description) || product.shortDescription,
    image: product.images.map((src) => absoluteUrl(src)),
    category: category?.name,
    brand: { "@type": "Brand", name: `${site.companyPrefix} ${site.companyName}`.trim() },
    countryOfOrigin: product.origin || undefined, // TODO(BE)
    url: absoluteUrl(`/phanbon/san-pham/${product.slug}`),
  };

  return (
    <>
      <JsonLd data={structured} />
      <div className="bg-paper">
        <Container className="pt-8">
          <Breadcrumbs items={crumbs} />
        </Container>

        <Container className="grid grid-cols-[minmax(0,1fr)] gap-10 pb-16 pt-8 md:pb-24 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-16">
          <ProductGallery images={product.images} alt={product.name} />

          <div className="lg:pt-2">
            <div className="flex flex-wrap items-center gap-2">
              {category && (
                <Link href={`/phanbon/danh-muc/${category.slug}`} className="text-small font-medium text-brand-600 hover:text-brand-800">
                  {category.name}
                </Link>
              )}
              {/* TODO(BE): {product.isNew && <Badge variant="sun">Mới</Badge>} */}
              {/* TODO(BE): {product.featured && <Badge>Bán chạy</Badge>} */}
            </div>
            <h1 className="text-h1 display mt-3 text-balance max-sm:text-h2">{product.name}</h1>
            <p className="mt-4 text-title leading-relaxed text-ink-muted">{product.shortDescription}</p>

            {/* TODO(BE): SKU, packing, origin, crops are not in the backend yet
            <dl className="mt-8 rounded-2xl bg-white px-5 py-2 sm:px-6">
                <Spec label="Mã sản phẩm">
                  <span className="tabular-nums">{product.sku}</span>
                </Spec>
                <Spec label="Quy cách">{product.packing.join(", ")}</Spec>
                <Spec label="Xuất xứ">{product.origin}</Spec>
                <Spec label="Phù hợp cho">{product.crops.join(", ")}</Spec>
            </dl>
            */}

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Button asChild variant="sun" size="lg" className="max-[374px]:px-4 max-[374px]:text-body sm:flex-auto">
                <a href={telHref(site.phone)}>
                  <Phone /> Gọi đặt hàng <span className="tabular-nums">{site.phone}</span>
                </a>
              </Button>
              <Button asChild size="lg" className="sm:flex-auto">
                <Link href={`/phanbon/lien-he?san-pham=${product.slug}`}>
                  <MessageCircle /> Nhận tư vấn
                </Link>
              </Button>
            </div>

            <ul className="mt-8 space-y-3">
              {TRUST.map(({ icon: Icon, label: rawLabel }) => ({ Icon, label: rawLabel.replace("{area}", COMPANY.area) })).map(({ Icon, label }) => (
                <li key={label} className="flex items-center gap-3 text-body text-ink-muted">
                  <Icon className="size-5 shrink-0 text-brand-600" strokeWidth={1.75} aria-hidden />
                  {label}
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </div>

      {/* All detail content is rendered in the HTML (not hidden in tabs) so it's crawlable and scannable.
          The card/top of the page use `short_description`; this block is the backend `long_description`
          and is only shown when the product has one. */}
      {!isRichTextEmpty(product.description) && (
      <div className="bg-surface py-16 md:py-24">
        <Container className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-16">
          <nav aria-label="Nội dung sản phẩm" className="hidden lg:block">
            <ul className="sticky top-28 space-y-1">
              {SECTIONS.map((s) => (
                <li key={s.id}>
                  <a
                    href={`#${s.id}`}
                    className="block rounded-xl px-4 py-2.5 text-body text-ink-muted transition-colors hover:bg-white hover:text-brand-900"
                  >
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="max-w-3xl space-y-14 rounded-3xl bg-white p-6 shadow-soft md:p-10">
            <DetailBlock id="mo-ta" title="Mô tả sản phẩm">
              {/* rich text written in the admin editor, sanitized on the server before rendering */}
              <RichTextContent html={product.description} className="max-w-[68ch] text-ink" />
            </DetailBlock>

            {/* ingredients, uses, usage: not in the backend yet */}
            {/* TODO(BE): not in the backend yet
            <DetailBlock id="thanh-phan" title="Thành phần">
              <div className="overflow-hidden rounded-2xl">
                <Table>
                  <TableHeader className="bg-brand-50">
                    <TableRow>
                      <TableHead scope="col">Thành phần</TableHead>
                      <TableHead scope="col" className="text-right">
                        Hàm lượng
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {product.ingredients.map((r) => (
                      <TableRow key={r.name} className="odd:bg-white even:bg-surface">
                        <TableCell className="text-body">{r.name}</TableCell>
                        <TableCell className="text-right text-body font-semibold tabular-nums text-brand-800">{r.value}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </DetailBlock>

            <DetailBlock id="cong-dung" title="Công dụng">
              <ul className="space-y-3.5">
                {product.uses.map((u, i) => (
                  <li key={i} className="flex gap-3 text-body leading-relaxed text-ink">
                    <Check className="mt-1 size-[18px] shrink-0 text-brand-500" strokeWidth={2.5} aria-hidden />
                    {u}
                  </li>
                ))}
              </ul>
            </DetailBlock>

            <DetailBlock id="huong-dan" title="Hướng dẫn sử dụng">
              <ul className="space-y-3.5">
                {product.usage.map((u, i) => (
                  <li key={i} className="flex gap-3 text-body leading-relaxed text-ink">
                    <span className="mt-[11px] size-1.5 shrink-0 rounded-full bg-sun-500" aria-hidden />
                    {u}
                  </li>
                ))}
              </ul>
            </DetailBlock>
            */}
          </div>
        </Container>
      </div>
      )}

      {related.length > 0 && (
        <section aria-labelledby="lien-quan-title" className="py-20 md:py-28">
          <Container>
            <SectionHeading
              id="lien-quan-title"
              title="Sản phẩm cùng nhóm"
              action={category?.parent ? <MoreLink href={`/phanbon/danh-muc/${category.parent}`}>Xem cả nhóm</MoreLink> : undefined}
            />
            <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 sm:gap-y-12 lg:grid-cols-4">
              {related.map((p) => (
                <ProductCard key={p.slug} product={p} />
              ))}
            </div>
          </Container>
        </section>
      )}
    </>
  );
}

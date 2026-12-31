import { realImage } from "@/lib/og";
import { fitTitle, metaDescription, socialMeta } from "@/lib/seo";
import { getSettings } from "@/lib/settings/server";
import { getWebContent } from "@/lib/common/server";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/shared/json-ld";
import type { Crumb } from "@/components/phanbon/catalog/breadcrumbs";
import { getContent } from "@/lib/content/store";
import { getFertilizerCategories } from "@/lib/categories/server";
import { getFertilizerProduct as getProduct, getFertilizerProducts, getFertilizerSuggestionPool } from "@/lib/products/server";
import { absoluteUrl } from "@/lib/site";
import { siteNameFor } from "@/lib/site-name";
import { prerenderParams } from "@/lib/api/prerender";
import { richTextToPlain } from "@/lib/rich-text/format";
import { externalizeInlineImages } from "@/lib/rich-text/inline-images.server";
import { sanitizeRichText } from "@/lib/rich-text/sanitize.server";
import { PbProductDetailView } from "@/components/phanbon/catalog/pb-product-detail-view";
import { buildProductDetailContext } from "@/components/shared/product-detail/context";
import { pickSuggestions } from "@/lib/product-suggestions";

type Params = Promise<{ slug: string }>;

/** Products / articles added from the admin after the build still resolve. */
export const dynamicParams = true;

export function generateStaticParams() {
  return prerenderParams("fertilizer product pages", async () => {
    return (await getFertilizerProducts()).map((p) => ({ slug: p.slug }));
  });
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  // all reads at once (each backend call is ~0.4–0.7 s; in sequence they added up to 2–3 s on a fresh render)
  const { slug } = await params;
  const [p, { COMPANY }, siteName] = await Promise.all([getProduct(slug), getSettings(), siteNameFor("phanbon")]);
  if (!p) return {};
  const url = `/phanbon/san-pham/${p.slug}`;
  const description = metaDescription([p.shortDescription, `${p.categoryName ?? "Sản phẩm"} chính hãng tại Kim Ngoan – ${COMPANY.area}`, "Tư vấn kỹ thuật miễn phí, giao tận vườn"]);
  return {
    title: fitTitle(p.name, "Kim Ngoan"),
    description,
    ...socialMeta({ title: p.name, description, path: url, siteName, image: realImage(p.images[0]) ? p.images[0] : undefined }),
  };
}

export default async function ProductDetailPage({ params }: { params: Params }) {
  const { slug } = await params;
  // Every read starts at once: product, company content/settings, categories, the product list (suggestions) and
  // the detail copy. In sequence these were 5 backend round trips (~0.4–0.7 s each) = 2–3 s whenever the page had
  // to be rendered fresh (first visit of a new product, after an admin save). In parallel: the slowest one.
  // Suggestions: 2 small reads once the product's category is known (no longer the site's whole product list).
  const productP = getProduct(slug);
  const [product, { site }, settings, categories, allProducts, detailCopy] = await Promise.all([
    productP,
    getContent(),
    getSettings(),
    getFertilizerCategories(),
    productP.then((p) => (p ? getFertilizerSuggestionPool(p.categorySlug) : [])),
    getWebContent("web.product.detail"),
  ]);
  if (!product) notFound();

  const getCategory = (slug: string) => categories.find((c) => c.slug === slug);
  const category = getCategory(product.categorySlug);
  const parent = category?.parent ? getCategory(category.parent) : undefined;
  const crumbs: Crumb[] = [{ label: "Sản phẩm", href: "/phanbon/san-pham" }];
  if (parent) crumbs.push({ label: parent.name, href: `/phanbon/danh-muc/${parent.slug}` });
  if (category) crumbs.push({ label: category.name, href: `/phanbon/danh-muc/${category.slug}` });
  crumbs.push({ label: product.name });

  const related = pickSuggestions(allProducts, product, (slug) => getCategory(slug)?.parent);
  const ctx = buildProductDetailContext(settings, "phanbon", product, detailCopy);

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
      <PbProductDetailView
        product={product}
        category={category}
        crumbs={crumbs}
        descriptionHtml={externalizeInlineImages(sanitizeRichText(product.description), { kind: "san-pham", slug: product.slug })}
        ctx={ctx}
        related={related}
      />
    </>
  );
}

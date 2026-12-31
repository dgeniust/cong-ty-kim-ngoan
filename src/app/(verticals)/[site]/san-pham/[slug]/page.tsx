import { realImage } from "@/lib/og";
import { fitTitle, metaDescription, socialMeta } from "@/lib/seo";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/shared/json-ld";
import { getCategories, getProduct, getProducts } from "@/lib/data/catalog";
import { getCatalogSuggestionPool } from "@/lib/products/server";
import { absoluteUrl } from "@/lib/site";
import { resolveSite } from "@/lib/site-params";
import { CATALOG_SITES, isCatalogSite } from "@/lib/verticals";
import { getSettings } from "@/lib/settings/server";
import { getWebContent } from "@/lib/common/server";
import { siteNameFor } from "@/lib/site-name";
import { prerenderParams } from "@/lib/api/prerender";
import { richTextToPlain } from "@/lib/rich-text/format";
import { externalizeInlineImages } from "@/lib/rich-text/inline-images.server";
import { sanitizeRichText } from "@/lib/rich-text/sanitize.server";
import { VProductDetailView } from "@/components/verticals/v-product-detail-view";
import { buildProductDetailContext } from "@/components/shared/product-detail/context";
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
  const { site, slug } = await params;
  if (!isCatalogSite(site)) return {};
  // all reads at once (sequential backend calls added up to seconds on a fresh render)
  const [{ VERTICALS, COMPANY }, p, siteName] = await Promise.all([getSettings(), getProduct(site, slug), siteNameFor(site)]);
  if (!p) return {};
  const v = VERTICALS[site];
  const url = `${v.base}/san-pham/${p.slug}`;
  const title = p.name; // TODO(BE): `${p.name} – ${p.keySpec}` once the backend has the key spec
  const description = metaDescription([p.shortDescription, `${p.name} chính hãng tại Kim Ngoan – ${COMPANY.area}` /* TODO(BE): brand + keySpec */, site === "lopxe" ? "Tư vấn đúng cỡ, gọi hoặc nhắn Zalo để nhận báo giá" : "Gửi quy cách, khối lượng để nhận báo giá, giao tận công trình"]);
  return {
    title: fitTitle(p.name, `${v.name} Kim Ngoan`),
    description,
    ...socialMeta({ title, description, path: url, siteName, image: realImage(p.images?.[0]) ? p.images?.[0] : undefined }),
  };
}

export default async function ProductDetail({ params }: { params: Params }) {
  const { site: rawSite, slug } = await params;
  const { site, vertical } = await resolveSite(rawSite);
  // every read at once – in sequence they were ~5 backend round trips (2–3 s) on a fresh render
  // Suggestions: 2 small reads once the product's category is known (no longer the site's whole product list).
  const productP = getProduct(site, slug);
  const [settings, product, allProducts, categories, detailCopy] = await Promise.all([
    getSettings(),
    productP,
    productP.then((p) => (p ? getCatalogSuggestionPool(site, p.categorySlug) : [])),
    getCategories(site),
    getWebContent("web.product.detail"),
  ]);
  if (!product) notFound();
  const category = categories.find((c) => c.slug === product.categorySlug);
  const related = pickSuggestions(allProducts, product, (slug) => categories.find((c) => c.slug === slug)?.parent);
  const ctx = buildProductDetailContext(settings, site, product, detailCopy);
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
      <VProductDetailView
        vertical={vertical}
        product={product}
        category={category}
        descriptionHtml={externalizeInlineImages(sanitizeRichText(product.description), { kind: "san-pham", slug: product.slug })}
        ctx={ctx}
        related={related}
      />
    </>
  );
}

import { PRODUCT_DETAIL_COPY, QUOTE_INTENT, type ProductDetailCopy } from "@/constants/product-detail";
import { formatOpeningHours } from "@/lib/format";
import { sectorAddress, sectorPhones, type VerticalId } from "@/lib/verticals";
import type { Settings } from "@/lib/settings/server";

/**
 * Everything the product-detail blocks need, resolved once per page.
 *
 * Input: the admin settings, the sector and the product (name + slug).
 * Output: contact data of THAT sector (its phone numbers, address, Zalo, hours) plus the sector's copy
 * with every `{placeholder}` filled in, so the blocks themselves stay purely presentational.
 */
export type DetailTheme = "pb" | "v";

export type ProductDetailContext = {
  sector: VerticalId;
  theme: DetailTheme;
  sectorName: string;
  productName: string;
  phones: string[];
  zalo: string;
  address: string;
  hours: string;
  /** Contact page pre-filled with this product. */
  contactHref: string;
  /** Contact page pre-filled with a wholesale-quote request for this product. */
  quoteHref: string;
  mapsHref: string;
  copy: ProductDetailCopy;
};

/**
 * `copies` = the product-page copy of the three sectors: common key "web.product.detail" (Admin → Nội dung website)
 * on the website; defaults to constants/product-detail.ts.
 */
export function buildProductDetailContext(settings: Settings, sector: VerticalId, product: { name: string; slug: string }, copies: Record<VerticalId, ProductDetailCopy> = PRODUCT_DETAIL_COPY): ProductDetailContext {
  const { COMPANY, VERTICALS } = settings;
  const vertical = VERTICALS[sector];
  const address = sectorAddress(vertical, COMPANY.address);
  const hours = formatOpeningHours(COMPANY.openingHours) || COMPANY.openingHours;
  const fill = (s: string) =>
    s.replaceAll("{area}", COMPANY.area).replaceAll("{hours}", hours).replaceAll("{address}", address).replaceAll("{product}", product.name);
  const raw = copies[sector] ?? PRODUCT_DETAIL_COPY[sector];
  const copy: ProductDetailCopy = {
    ...raw,
    ctaNote: fill(raw.ctaNote),
    trust: raw.trust.map((t) => ({ ...t, title: fill(t.title), text: fill(t.text) })),
    faq: raw.faq.map((f) => ({ q: fill(f.q), a: fill(f.a) })),
    band: { title: fill(raw.band.title), text: fill(raw.band.text) },
  };
  const contactBase = `${vertical.base}/lien-he?san-pham=${encodeURIComponent(product.slug)}`;
  return {
    sector,
    theme: sector === "phanbon" ? "pb" : "v",
    sectorName: vertical.name,
    productName: product.name,
    phones: sectorPhones(vertical),
    zalo: COMPANY.zalo,
    address,
    hours,
    contactHref: contactBase,
    quoteHref: `${contactBase}&nhu-cau=${QUOTE_INTENT}`,
    mapsHref: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(COMPANY.mapQuery || address)}`,
    copy,
  };
}

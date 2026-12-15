import { PRODUCT_DETAIL_COPY, type ProductDetailCopy } from "@/constants/product-detail";
import { formatOpeningHours } from "@/lib/format";
import { sectorAddress, sectorPhones, telHref, type VerticalId, zaloOf } from "@/lib/verticals";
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
  /** "Gọi tư vấn" – tel: link of the sector's main hotline (contact form paused). */
  contactHref: string;
  /** "Nhận báo giá sỉ" – tel: link of the sector's main hotline (contact form paused). */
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
  // CONTACT FORM PAUSED: the quote/consult buttons used to open the contact form pre-filled with this product
  // (`${vertical.base}/lien-he?san-pham=<slug>&nhu-cau=…`). Website messages are stopped – they CALL the hotline now.
  const phones = sectorPhones(vertical);
  const call = telHref(phones[0] ?? vertical.phone);
  return {
    sector,
    theme: sector === "phanbon" ? "pb" : "v",
    sectorName: vertical.name,
    productName: product.name,
    phones,
    zalo: zaloOf(vertical, COMPANY),
    address,
    hours,
    contactHref: call,
    quoteHref: call,
    mapsHref: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(COMPANY.mapQuery || address)}`,
    copy,
  };
}

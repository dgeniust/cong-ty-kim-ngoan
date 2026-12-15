/**
 * Company + three sector sites config (kimngoan.com/phanbon | /lopxe | /satthep).
 * Defaults for every contact detail live here — replace phone numbers/address with real ones before go-live.
 */
export type VerticalId = "phanbon" | "lopxe" | "satthep";

/** Type guard for values coming from forms / URLs. */
export const isVerticalId = (v: unknown): v is VerticalId => v === "phanbon" || v === "lopxe" || v === "satthep";

export type Vertical = {
  id: VerticalId;
  /** Root URL of the sector site */
  base: `/${VerticalId}`;
  name: string;
  /** Short label for tabs/buttons */
  short: string;
  tagline: string;
  description: string;
  /** "Liên hệ về …" line on the hub */
  contactLabel: string;
  phone: string;
  /** Optional second line for the same sector (e.g. tyres have two sales numbers) */
  phone2?: string;
  /** Optional shop address of this sector (falls back to the company address) */
  address?: string;
  /** Zalo link of this sector (Admin → Thông tin chung → Chuyên trang). Empty → the hub's Zalo (company.zalo). */
  zalo?: string;
  seoTitle: string;
  seoDescription: string;
  themeColor: string;
};

/**
 * ⚠ DEFAULT value. Editable in Admin → Thông tin chung (công ty, hotline, địa chỉ, slogan, SEO); the saved value is stored in the backend under the common
 * key "web.settings" and REPLACES this one on the website (lib/common/registry.ts). Used only until something is
 * saved, or when the backend cannot be reached.
 */
export const COMPANY = {
  prefix: "CÔNG TY TNHH",
  name: "KIM NGOAN",
  legalName: "Công ty TNHH Kim Ngoan",
  slogan: "Mùa thuận, đường êm, nhà vững.",
  // TODO(client): replace with real details
  hotline: "02713668112",
  email: "kimngoanpb@gmail.com",
  address: "Tổ 3, Ấp 2, Quốc Lộ 13, Xã Thành Tâm, Huyện Chơn Thành, Tỉnh Bình Phước",
  /** Service area – used in "delivered across …" copy and SEO descriptions */
  area: "Chơn Thành – Bình Phước",
  zalo: "https://zalo.me/02713668112",
  // mock link (Facebook home page) – removed until the real page is entered in Admin → Thông tin chung
  // facebook: "https://facebook.com",
  facebook: "",
  /** Google Maps embed query – use the exact address / coordinates. */
  mapQuery: "Tổ 3, Ấp 2, Quốc Lộ 13, Xã Thành Tâm, Huyện Chơn Thành, Tỉnh Bình Phước, Việt Nam",
  openingHours: "Mo-Su 07:00-17:00",
  founded: "1995", // the fertilizer business started in 1995
  /** Mã số thuế (MST) – shown in the footer and on the legal pages. TODO(client): enter in Admin → Thông tin chung. */
  taxId: "",
  /**
   * Link "Đã thông báo Bộ Công Thương" (online.gov.vn) – the badge appears in every footer once it is set
   * (components/shared/legal/moit-badge.tsx). Paste the link the Ministry gives after the notice is confirmed.
   */
  moitUrl: "",
};

/**
 * ⚠ DEFAULT value. Editable in Admin → Thông tin chung (tên, slogan/tagline, hotline, SEO từng chuyên trang); the saved value is stored in the backend under the common
 * key "web.settings" and REPLACES this one on the website (lib/common/registry.ts). Used only until something is
 * saved, or when the backend cannot be reached.
 */
export const VERTICALS: Record<VerticalId, Vertical> = {
  phanbon: {
    id: "phanbon",
    base: "/phanbon",
    name: "Phân bón & thuốc BVTV",
    short: "Phân bón & Thuốc BVTV",
    tagline: "Vì mùa màng bội thu",
    description: "Phân bón hữu cơ, vô cơ, NPK, vi sinh và thuốc bảo vệ thực vật chính hãng cho cà phê, cao su, sầu riêng, tiêu, lúa.",
    contactLabel: "Liên hệ về phân bón & thuốc BVTV",
    phone: "02713668112",
    seoTitle: "Phân bón & thuốc BVTV Kim Ngoan – Đại lý tại Chơn Thành",
    seoDescription: "Đại lý phân bón NPK, hữu cơ, vi sinh và thuốc bảo vệ thực vật chính hãng tại Chơn Thành – Bình Phước. Tư vấn kỹ thuật miễn phí, giao tận vườn.",
    themeColor: "#1d3a25",
  },
  lopxe: {
    id: "lopxe",
    base: "/lopxe",
    name: "Lốp xe ô tô",
    short: "Lốp xe",
    tagline: "Bám đường. Bền bỉ. Chính hãng.",
    description: "Lốp xe du lịch, SUV – bán tải, xe tải, container và xe khách chính hãng. Tư vấn đúng cỡ, báo giá qua điện thoại và Zalo.",
    contactLabel: "Liên hệ về lốp xe ô tô",
    phone: "0333.882.139",
    phone2: "0347.404.914",
    address: "Khu phố 5, Chơn Thành, Bình Phước",
    seoTitle: "Lốp xe ô tô chính hãng Kim Ngoan – Chơn Thành, Bình Phước",
    seoDescription: "Lốp xe ô tô chính hãng tại Chơn Thành: lốp xe du lịch, SUV, bán tải, xe tải, container. Bảo dưỡng lốp đúng cách, tư vấn đúng cỡ, gọi hoặc nhắn Zalo để nhận báo giá.",
    themeColor: "#ffffff",
  },
  satthep: {
    id: "satthep",
    base: "/satthep",
    name: "Tôn – sắt thép",
    short: "Sắt thép",
    tagline: "Vững từ lõi thép.",
    description: "Thép xây dựng, thép hình, thép ống – hộp, tôn lợp và thép tấm cho công trình dân dụng, nhà xưởng.",
    contactLabel: "Liên hệ về tôn – sắt thép",
    phone: "0944.179.979",
    seoTitle: "Tôn, sắt thép Kim Ngoan – Thép xây dựng, tôn lợp Chơn Thành",
    seoDescription: "Thép xây dựng, thép hình, ống hộp, tôn lợp chính phẩm tại Chơn Thành. Gửi danh sách vật tư để nhận báo giá, giao tận công trình.",
    themeColor: "#08090a",
  },
};

/** The two catalog sites share the dynamic route `app/(verticals)/[site]`. */
export const CATALOG_SITES = ["lopxe", "satthep"] as const;
export type CatalogSite = (typeof CATALOG_SITES)[number];
export const isCatalogSite = (s: string): s is CatalogSite => (CATALOG_SITES as readonly string[]).includes(s);

/** Sector identity dot (shared Tailwind classes). */
export const SECTOR_DOT: Record<VerticalId, string> = {
  phanbon: "bg-sector-phanbon",
  lopxe: "bg-sector-lopxe",
  satthep: "bg-sector-satthep",
};

/** `tel:` link for a phone number as typed (spaces, dots and dashes removed). */
export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

/** Shop address of a sector, or the company address. */
export const sectorAddress = (v: Pick<Vertical, "address">, companyAddress: string) => v.address || companyAddress;

/** Every number of a sector (main line first). */
export const sectorPhones = (v: Pick<Vertical, "phone" | "phone2">) => [v.phone, v.phone2].filter((p): p is string => !!p);

/**
 * Zalo link of a page: the sector's own link (lopxe / satthep / phanbon), else the hub's link (company.zalo).
 * The hub ("Trang tổng") uses company.zalo directly.
 */
export function zaloOf(vertical: Pick<Vertical, "zalo"> | undefined, company: { zalo: string }): string {
  return vertical?.zalo?.trim() || company.zalo;
}

/**
 * Registry of EVERY editable content group of the website, stored as key/value in the backend
 * (`/api/v1/common`). One key = one group (a JSON object or array).
 *
 *   key                         what                                             admin screen
 *   web.settings                company + 3 sector sites: name, slogan, hotline, …  Thông tin chung
 *   web.phanbon.content         fertilizer site: logo, menu, banner, blocks          Nội dung Phân bón
 *   web.lopxe.content           tyre site home copy                                  Nội dung chuyên trang
 *   web.satthep.content         steel site home copy                                 Nội dung chuyên trang
 *   web.{site}.articles         "Giới thiệu" / "Dịch vụ" articles (news = news API)   Bài viết
 *   web.hub.home                landing hub: hero slides & slogans, stats, about…    Nội dung website
 *   web.hub.nav                 landing hub menu                                     Nội dung website
 *   web.pages.heads             title-band photos of inner pages (banners)           Nội dung website
 *   web.{site}.media            sector home photos, videos and their copy            Nội dung website
 *   web.product.detail          product page CTA, trust badges, FAQ                  Nội dung website
 *   web.phanbon.plant-doctor    plant doctor symptoms                                Nội dung website
 *   web.lopxe.tyre-tiers        tyre tiers comparison                                Nội dung website
 *   web.satthep.calculator      steel quantity estimate factors                      Nội dung website
 *
 * Reading (server, public pages): lib/common/server.ts → `getWebContent(key)` = saved value merged over
 * the default and validated; the DEFAULT (in src/constants, lib/content, lib/data, lib/verticals) is used
 * until the key is saved, or when the backend cannot be reached.
 * Writing (admin, browser, access token): lib/common/client.ts → POST/PUT/DELETE /api/v1/admin/common.
 * Values are public (GET /api/v1/common is open): never store anything secret here.
 */
import { z, type ZodType } from "zod";
import { HUB_HOME_DEFAULT } from "@/constants/hub-home";
import { HUB_NAV } from "@/constants/hub-nav";
import { PAGE_HEADS_DEFAULT } from "@/constants/page-heads";
import { PRODUCT_DETAIL_COPY, type ProductDetailCopy } from "@/constants/product-detail";
import { PLANT_DOCTOR_DEFAULT } from "@/constants/plant-doctor";
import { STEEL_CALC_DEFAULT, TYRE_TIERS } from "@/constants/vertical-extras";
import { LOPXE_MEDIA_DEFAULT } from "@/constants/lopxe-media";
import { SATTHEP_MEDIA_DEFAULT } from "@/constants/satthep-media";
import { PHANBON_MEDIA_DEFAULT } from "@/constants/phanbon-media";
import { articleSchema, type StoredArticle } from "@/lib/articles/schema";
import { catalogContentSchema } from "@/lib/catalog-content/schema";
import { defaultContent } from "@/lib/content/default-content";
import { siteContentSchema } from "@/lib/content/schema";
import { content as lopxeContent } from "@/lib/data/lopxe";
import { content as satthepContent } from "@/lib/data/satthep";
import { articles as phanbonSeed } from "@/lib/mock/articles";
import { defaultSettings } from "@/lib/settings/defaults";
import { settingsSchema } from "@/lib/settings/schema";
import type { CatalogContent } from "@/types/catalog";
import { emptyLike, schemaFromDefault } from "./shape";
import { SHOW_SAMPLE_CONTENT } from "@/constants/sample-content";

type Def<V> = {
  /** Name shown in the admin. */
  label: string;
  /** Admin group heading. */
  group: "Thông tin chung" | "Trang chủ (hub)" | "Phân bón" | "Lốp xe" | "Sắt thép" | "Dùng chung";
  /** What the admin changes here (one sentence). */
  description: string;
  default: V;
  /** Hand-written schema; otherwise derived from the default (lib/common/shape.ts). */
  schema?: ZodType;
  /** Dedicated admin screen; groups without one use the generic editor (Admin → Nội dung website). */
  editor?: string;
  /**
   * Configuration groups that mix real settings with sample wording: what the fallback keeps while sample content is
   * off (constants/sample-content.ts). Not set = the whole default is kept.
   */
  withoutSample?: (d: V) => V;
};

const def = <V,>(d: Def<V>) => d;

/** Product-page copy of one sector without the sample commitments, FAQ and banner (labels kept). */
const withoutClaims = (c: ProductDetailCopy): ProductDetailCopy => ({ ...c, trust: [], faq: [], band: { title: "", text: "" } });

/** Local articles (non-news sections) of the fertilizer site, as stored. */
const PHANBON_ARTICLES: StoredArticle[] = phanbonSeed.filter((a) => a.section !== "tin-tuc").map((a) => ({ ...a, site: "phanbon" as const }));
const articlesSchema = z.array(articleSchema).max(200);

export const WEB_CONTENT = {
  "web.settings": def({ label: "Thông tin công ty & chuyên trang", group: "Thông tin chung", description: "Tên công ty, slogan, hotline, địa chỉ, giờ mở cửa, mạng xã hội, SEO của 3 chuyên trang.", default: defaultSettings, schema: settingsSchema, editor: "/admin/thong-tin-chung" }),
  "web.hub.home": def({ label: "Trang chủ", group: "Trang chủ (hub)", description: "Banner (ảnh, slogan, nút) từng ngành, số liệu, giới thiệu, cam kết, khối sản phẩm, khối báo giá, tiêu đề tin tức và liên hệ.", default: HUB_HOME_DEFAULT }),
  "web.hub.nav": def({ label: "Menu trang chủ", group: "Trang chủ (hub)", description: "Các mục menu, ảnh và liên kết trong menu thả xuống, liên kết nhanh ở chân trang. Liên kết danh mục của từng ngành trong menu \"Sản phẩm\" lấy tự động từ Admin → Danh mục.", default: HUB_NAV }),
  "web.phanbon.content": def({ label: "Nội dung trang Phân bón", group: "Phân bón", description: "Logo, menu, banner, các khối nội dung trang chủ Phân bón, chân trang.", default: defaultContent, schema: siteContentSchema, editor: "/admin/noi-dung-phanbon" }),
  "web.phanbon.media": def({ label: "Ảnh & video trang Phân bón", group: "Phân bón", description: "Video nền đầu trang, video và mẹo 'Bón đúng cách', dải ảnh cây trồng.", default: PHANBON_MEDIA_DEFAULT }),
  "web.phanbon.plant-doctor": def({ label: "Bác sĩ cây trồng", group: "Phân bón", description: "Vùng trên cây, triệu chứng, nguyên nhân và cách xử lý.", default: PLANT_DOCTOR_DEFAULT }),
  "web.phanbon.articles": def({ label: "Bài Giới thiệu / Dịch vụ (Phân bón)", group: "Phân bón", description: "Bài viết lưu trên trang (Tin tức nằm ở API news).", default: PHANBON_ARTICLES, schema: articlesSchema, editor: "/admin/bai-viet/phanbon" }),
  "web.lopxe.content": def({ label: "Nội dung trang Lốp xe", group: "Lốp xe", description: "Banner, các khối nội dung và lời kêu gọi trên trang chủ Lốp xe.", default: lopxeContent as CatalogContent, schema: catalogContentSchema, editor: "/admin/noi-dung/lopxe" }),
  "web.lopxe.media": def({ label: "Ảnh & video trang Lốp xe", group: "Lốp xe", description: "Video đầu trang, video gai lốp, ảnh cửa hàng, ảnh theo nhóm xe và chữ đi kèm.", default: LOPXE_MEDIA_DEFAULT }),
  "web.lopxe.tyre-tiers": def({ label: "Phân hạng lốp", group: "Lốp xe", description: "3 hạng lốp: tên, mô tả, thương hiệu, điểm so sánh, phù hợp với ai.", default: TYRE_TIERS }),
  "web.lopxe.articles": def({ label: "Bài viết riêng (Lốp xe)", group: "Lốp xe", description: "Bài viết lưu trên trang (Tin tức nằm ở API news).", default: [] as StoredArticle[], schema: articlesSchema, editor: "/admin/bai-viet/lopxe" }),
  "web.satthep.content": def({ label: "Nội dung trang Sắt thép", group: "Sắt thép", description: "Banner, các khối nội dung và lời kêu gọi trên trang chủ Sắt thép.", default: satthepContent as CatalogContent, schema: catalogContentSchema, editor: "/admin/noi-dung/satthep" }),
  "web.satthep.media": def({ label: "Ảnh & video trang Sắt thép", group: "Sắt thép", description: "Video đầu trang, ảnh kho bãi, ảnh theo nhóm hàng và chữ đi kèm.", default: SATTHEP_MEDIA_DEFAULT }),
  "web.satthep.calculator": def({ label: "Ước tính khối lượng thép", group: "Sắt thép", description: "Hệ số kg thép/m² sàn, tỷ lệ theo nhóm đường kính, chiều dài cây thép.", default: STEEL_CALC_DEFAULT }),
  "web.satthep.articles": def({ label: "Bài viết riêng (Sắt thép)", group: "Sắt thép", description: "Bài viết lưu trên trang (Tin tức nằm ở API news).", default: [] as StoredArticle[], schema: articlesSchema, editor: "/admin/bai-viet/satthep" }),
  "web.pages.heads": def({ label: "Ảnh đầu trang con (banner)", group: "Dùng chung", description: "Ảnh nền dải tiêu đề của trang Sản phẩm, Tin tức, Liên hệ… ở 3 chuyên trang.", default: PAGE_HEADS_DEFAULT }),
  "web.product.detail": def({
    label: "Trang chi tiết sản phẩm",
    group: "Dùng chung",
    description: "Chữ ở khối báo giá, cam kết dịch vụ, câu hỏi thường gặp, dải kêu gọi cuối trang – theo từng ngành.",
    default: PRODUCT_DETAIL_COPY,
    // button labels are UI; the service commitments, FAQ answers and banner were written as samples (not confirmed by
    // the company) → dropped until entered in the admin. Empty blocks are hidden on the product page.
    withoutSample: (d) => ({ phanbon: withoutClaims(d.phanbon), lopxe: withoutClaims(d.lopxe), satthep: withoutClaims(d.satthep) }),
  }),
};

export type WebContentKey = keyof typeof WEB_CONTENT;
export type WebContentValue<K extends WebContentKey> = (typeof WEB_CONTENT)[K]["default"];
export const WEB_CONTENT_KEYS = Object.keys(WEB_CONTENT) as WebContentKey[];

const schemas = new Map<WebContentKey, ZodType>();
/** Schema of a key (hand-written, or derived once from its default). */
export function schemaOf(key: WebContentKey): ZodType {
  let s = schemas.get(key);
  if (!s) {
    const d = WEB_CONTENT[key] as Def<unknown>;
    s = d.schema ?? schemaFromDefault(d.default);
    schemas.set(key, s);
  }
  return s;
}

export const isWebContentKey = (k: string): k is WebContentKey => k in WEB_CONTENT;

/**
 * Groups whose default is SAMPLE content (demo texts, stock photos/videos, sample articles and menu links).
 * Not listed = configuration that keeps its default: "web.settings" (real company identity, phones, address, sector
 * names/paths), "web.satthep.calculator" (kg/m² engineering factors), and "web.product.detail" (button labels only:
 * its sample commitments/FAQ are removed by `withoutSample`).
 */
export const SAMPLE_CONTENT_KEYS: readonly WebContentKey[] = [
  "web.hub.home",
  "web.hub.nav",
  "web.phanbon.content",
  "web.phanbon.media",
  "web.phanbon.plant-doctor",
  "web.phanbon.articles",
  "web.lopxe.content",
  "web.lopxe.media",
  "web.lopxe.tyre-tiers",
  "web.lopxe.articles",
  "web.satthep.content",
  "web.satthep.media",
  "web.satthep.articles",
  "web.pages.heads",
];

/**
 * What a group falls back to when nothing valid is saved (never saved, invalid, backend unreachable) and what
 * saved values are merged over: the default, or – for sample groups while SHOW_SAMPLE_CONTENT is off – an EMPTY
 * value of the same shape, so no demo content reaches the website.
 */
export function fallbackOf<K extends WebContentKey>(key: K): WebContentValue<K> {
  const entry = WEB_CONTENT[key] as Def<WebContentValue<K>>;
  if (SHOW_SAMPLE_CONTENT) return entry.default;
  if (SAMPLE_CONTENT_KEYS.includes(key)) return emptyLike(entry.default);
  return entry.withoutSample ? entry.withoutSample(entry.default) : entry.default;
}

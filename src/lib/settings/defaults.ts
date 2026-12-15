import { COMPANY as DEFAULT_COMPANY, VERTICALS as DEFAULT_VERTICALS, type VerticalId } from "@/lib/verticals";
import type { SiteSettings } from "./schema";

/**
 * DEFAULT company & sector-site info (name, phones, address, slogan/tagline, SEO…).
 * Editable in Admin → Thông tin chung; the saved value is stored in the backend under the common key
 * "web.settings" and REPLACES these values on the website (lib/common/registry.ts).
 */
export const SETTINGS_SITE_IDS: VerticalId[] = ["phanbon", "lopxe", "satthep"];

export const defaultSettings: SiteSettings = {
  company: { ...DEFAULT_COMPANY },
  verticals: Object.fromEntries(
    SETTINGS_SITE_IDS.map((id) => {
      const { name, short, tagline, description, contactLabel, phone, phone2 = "", address = "", zalo = "", seoTitle, seoDescription } = DEFAULT_VERTICALS[id];
      return [id, { name, short, tagline, description, contactLabel, phone, phone2, address, zalo, seoTitle, seoDescription }];
    }),
  ) as SiteSettings["verticals"],
};

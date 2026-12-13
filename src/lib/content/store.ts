import "server-only";
import { cache } from "react";
import { getSettings } from "@/lib/settings/server";
import { getWebContent } from "@/lib/common/server";
import type { SiteContent } from "./schema";
import { isHiddenHref } from "@/constants/hidden-pages";

/**
 * Fertilizer-site content (logo, menu, banner, page blocks, footer).
 * Stored in the backend key/value store under "web.phanbon.content" (Admin → Nội dung Phân bón);
 * Nothing comes from the code: an unsaved group is empty (lib/content/default-content.ts is only the form shape).
 */
export const getRawContent = cache(async (): Promise<SiteContent> => getWebContent("web.phanbon.content"));

/**
 * Fertilizer-site content for the website: company info, contact and SEO always come from the
 * shared settings (single source of truth) – content.json only keeps the logo, menu and content blocks.
 */
export const getContent = cache(async (): Promise<SiteContent> => {
  const [raw, { COMPANY, VERTICALS }] = await Promise.all([getRawContent(), getSettings()]);
  const v = VERTICALS.phanbon;
  return {
    ...raw,
    // temporarily hidden pages (constants/hidden-pages.ts) are dropped from the menu and footer
    nav: raw.nav.filter((l) => !isHiddenHref(l.href)),
    footer: { ...raw.footer, links: raw.footer.links.filter((l) => !isHiddenHref(l.href)) },
    site: {
      ...raw.site,
      companyPrefix: COMPANY.prefix,
      companyName: COMPANY.name,
      slogan: v.tagline,
      phone: v.phone,
      email: COMPANY.email,
      address: COMPANY.address,
      facebook: COMPANY.facebook,
      seoTitle: v.seoTitle,
      seoDescription: v.seoDescription,
    },
  };
});

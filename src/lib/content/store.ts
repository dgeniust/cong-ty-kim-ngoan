import "server-only";
import { cache } from "react";
import { getSettings } from "@/lib/settings/server";
import { promises as fs } from "fs";
import path from "path";
import { DATA_DIR } from "@/lib/store/json-file";
import { defaultContent } from "./default-content";
import { siteContentSchema, type SiteContent } from "./schema";
import { isHiddenHref } from "@/constants/hidden-pages";
import { logger } from "@/lib/logger";

const log = logger("Nội dung");

/**
 * File-based content store (data/content.json).
 * Swap this module for a DB implementation (Prisma, Supabase…) when deploying
 * to a serverless host with a read-only filesystem — the rest of the app only
 * depends on getContent / saveContent.
 */
const CONTENT_FILE = path.join(DATA_DIR, "content.json");

/** Raw record behind the fertilizer content editor (admin). */
export async function getRawContent(): Promise<SiteContent> {
  try {
    const raw = await fs.readFile(CONTENT_FILE, "utf8");
    const parsed = siteContentSchema.safeParse(JSON.parse(raw));
    if (parsed.success) return parsed.data;
    log.warn("Nội dung trang phân bón (content.json) không hợp lệ – đang dùng nội dung mặc định", parsed.error.issues);
  } catch {
    // file missing -> defaults
  }
  return defaultContent;
}

/**
 * Write the fertilizer-site content atomically: write a temporary file, then rename it over the real
 * one, so a crash mid-write can never leave a half-written JSON file.
 */
export async function saveContent(content: SiteContent): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${CONTENT_FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(content, null, 2), "utf8");
  await fs.rename(tmp, CONTENT_FILE);
}

/** Delete the saved content so the defaults are used again. */
export async function resetContent(): Promise<void> {
  await fs.rm(CONTENT_FILE, { force: true });
}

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

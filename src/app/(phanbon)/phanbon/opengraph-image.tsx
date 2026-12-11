import { OG_SIZE, OG_THEMES, SECTOR_OG_CONTENT_TYPE, SECTOR_OG_PHOTO, ogSectorImage } from "@/lib/og";
import { SITE_HOST } from "@/lib/site";
import { getSettings } from "@/lib/settings/server";

export const alt = "Phân bón & thuốc BVTV – Công ty TNHH Kim Ngoan";
export const size = OG_SIZE;
export const contentType = SECTOR_OG_CONTENT_TYPE;

/** Share card of /phanbon: the fertilizer site's own hero photo + name, tagline, phone. */
export default async function Image() {
  const { COMPANY, VERTICALS } = await getSettings();
  const v = VERTICALS.phanbon;
  return ogSectorImage({ photo: SECTOR_OG_PHOTO.phanbon, eyebrow: v.name, title: v.tagline, subtitle: v.description, footer: `${SITE_HOST}${v.base}  ·  ${v.phone}  ·  ${COMPANY.area}`, theme: OG_THEMES.phanbon });
}

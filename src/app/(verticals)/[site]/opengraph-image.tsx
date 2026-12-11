import { OG_SIZE, OG_THEMES, ogImage } from "@/lib/og";
import { SITE_HOST } from "@/lib/site";
import { getSettings } from "@/lib/settings/server";
import { CATALOG_SITES, isCatalogSite } from "@/lib/verticals";

/** Share image of /lopxe and /satthep: one card per sector (name, tagline, its phone and address). */
export const contentType = "image/png";

export function generateStaticParams() {
  return CATALOG_SITES.map((site) => ({ site }));
}

/** Alt text per sector (a static `alt` export would be the same for both sites). */
export async function generateImageMetadata({ params }: { params: Promise<{ site: string }> | { site: string } }) {
  const { site } = await params;
  const { VERTICALS, COMPANY } = await getSettings();
  const v = VERTICALS[isCatalogSite(site) ? site : "lopxe"];
  return [{ id: "chia-se", alt: `${v.name} – ${COMPANY.legalName}`, size: OG_SIZE, contentType }];
}

export default async function Image({ params }: { params: Promise<{ site: string }> }) {
  const { site } = await params;
  const { COMPANY, VERTICALS } = await getSettings();
  const id = isCatalogSite(site) ? site : "lopxe";
  const v = VERTICALS[id];
  return ogImage({ eyebrow: v.name, title: v.tagline, subtitle: v.description, footer: `${SITE_HOST}${v.base}  ·  ${v.phone}  ·  ${COMPANY.area}`, theme: OG_THEMES[id] });
}

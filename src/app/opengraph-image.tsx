import { OG_SIZE, ogCompanyImage } from "@/lib/og";
import { SITE_HOST } from "@/lib/site";
import { getSettings } from "@/lib/settings/server";

export const alt = "Công ty TNHH Kim Ngoan – Phân bón, lốp xe ô tô, tôn sắt thép";
export const size = OG_SIZE;
export const contentType = "image/png";

/** Share card of the company landing page: the company logo, name, slogan and its three sectors. */
const SECTOR_DOT = { phanbon: "#2f7a3d", lopxe: "#b9531c", satthep: "#3d5a80" } as const;

export default async function Image() {
  const { COMPANY, VERTICAL_LIST } = await getSettings();
  return ogCompanyImage({
    name: COMPANY.name || "KIM NGOAN",
    slogan: COMPANY.slogan || "Một địa chỉ tin cậy cho nhà nông, nhà xe và công trình",
    sectors: VERTICAL_LIST.map((v) => ({ label: v.short, color: SECTOR_DOT[v.id] })),
    footer: `${SITE_HOST}  ·  ${COMPANY.hotline}  ·  ${COMPANY.area}`,
  });
}

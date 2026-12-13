import "server-only";
import { cache } from "react";
import { getWebContent } from "@/lib/common/server";
import { VERTICALS as SITE_FRAME, type Vertical, type VerticalId } from "@/lib/verticals";
import { SETTINGS_SITE_IDS as IDS } from "./defaults";
import type { SiteSettings } from "./schema";

/**
 * Company & sector-site settings as saved by the admin (Admin → Thông tin chung).
 * Stored in the backend key/value store under "web.settings" (lib/common/registry.ts) – the ONLY source of the
 * company and contact details; nothing is filled in from the code (an unsaved field stays empty).
 */
export const getRawSettings = cache(async (): Promise<SiteSettings> => getWebContent("web.settings"));

/**
 * Shared settings merged with the fixed parts – used by every server component:
 *   const { COMPANY, VERTICALS, VERTICAL_LIST } = await getSettings();
 */
export const getSettings = cache(async () => {
  const s = await getRawSettings();
  // from the code only the site frame: id, URL path and theme colour (routing/design, not content)
  const VERTICALS = Object.fromEntries(
    IDS.map((id) => [id, { id, base: SITE_FRAME[id].base, themeColor: SITE_FRAME[id].themeColor, ...s.verticals[id] }]),
  ) as Record<VerticalId, Vertical>;
  return {
    COMPANY: s.company,
    VERTICALS,
    VERTICAL_LIST: IDS.map((id) => VERTICALS[id]),
  };
});

export type Settings = Awaited<ReturnType<typeof getSettings>>;

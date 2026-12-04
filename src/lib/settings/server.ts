import "server-only";
import { cache } from "react";
import { getWebContent } from "@/lib/common/server";
import { COMPANY as DEFAULT_COMPANY, VERTICALS as DEFAULT_VERTICALS, type Vertical, type VerticalId } from "@/lib/verticals";
import { defaultSettings, SETTINGS_SITE_IDS as IDS } from "./defaults";
import type { SiteSettings } from "./schema";

export { defaultSettings };

/**
 * Company & sector-site settings as saved by the admin (Admin → Thông tin chung).
 * Stored in the backend key/value store under "web.settings" (lib/common/registry.ts); the defaults in
 * lib/verticals.ts are used until it is saved.
 */
export const getRawSettings = cache(async (): Promise<SiteSettings> => getWebContent("web.settings"));

/**
 * Shared settings merged with the fixed parts – used by every server component:
 *   const { COMPANY, VERTICALS, VERTICAL_LIST } = await getSettings();
 */
export const getSettings = cache(async () => {
  const s = await getRawSettings();
  const VERTICALS = Object.fromEntries(IDS.map((id) => [id, { ...DEFAULT_VERTICALS[id], ...s.verticals[id] }])) as Record<VerticalId, Vertical>;
  return {
    COMPANY: { ...DEFAULT_COMPANY, ...s.company },
    VERTICALS,
    VERTICAL_LIST: IDS.map((id) => VERTICALS[id]),
  };
});

export type Settings = Awaited<ReturnType<typeof getSettings>>;

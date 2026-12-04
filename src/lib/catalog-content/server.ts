import "server-only";
import { cache } from "react";
import { getWebContent } from "@/lib/common/server";
import type { CatalogContent } from "@/types/catalog";
import type { CatalogSite } from "@/lib/verticals";

/**
 * Tyre / steel home-page copy. Stored in the backend key/value store under "web.lopxe.content" /
 * "web.satthep.content" (Admin → Nội dung chuyên trang); lib/data/{lopxe,satthep}.ts are the defaults.
 * New default blocks still appear after a save (the saved value is merged over the default).
 */
export const getCatalogContent = cache(async (site: CatalogSite): Promise<CatalogContent> =>
  (await getWebContent(site === "lopxe" ? "web.lopxe.content" : "web.satthep.content")) as CatalogContent,
);

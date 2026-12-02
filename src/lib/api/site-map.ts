/**
 * Mapping between this app's sector sites and the backend `site_type` (FRONTEND_API_INTEGRATION.md §1.3).
 *   1 = Phân bón → /phanbon · 2 = Sắt thép → /satthep · 3 = Lốp xe → /lopxe
 */
import type { SiteType } from "@/types/api";
import type { VerticalId } from "@/lib/verticals";

export const SITE_TYPE_OF: Record<VerticalId, SiteType> = { phanbon: 1, satthep: 2, lopxe: 3 };
export const SITE_OF_TYPE: Record<SiteType, VerticalId> = { 1: "phanbon", 2: "satthep", 3: "lopxe" };

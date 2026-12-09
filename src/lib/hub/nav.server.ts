import "server-only";
import { cache } from "react";
import type { NavItem, NavLink, NavSector } from "@/constants/hub-nav";
import { getWebContent } from "@/lib/common/server";
import { getCategories } from "@/lib/data/catalog";
import { getFertilizerCategories } from "@/lib/categories/server";
import { fertilizerCategoryGroups } from "@/lib/products/category-groups";

/** Max category links per sector in the "Sản phẩm" dropdown. */
const MAX_LINKS = 5;

/** Backend categories of each sector → dropdown links (top-level first, then sub-categories). */
async function sectorLinks(id: NavSector["id"]): Promise<NavLink[]> {
  if (id === "phanbon") {
    const groups = fertilizerCategoryGroups(await getFertilizerCategories());
    return groups.flatMap((g) => [{ label: g.title, href: g.href }, ...g.items.map((i) => ({ label: i.name, href: i.href }))]).slice(0, MAX_LINKS);
  }
  const cats = await getCategories(id);
  const top = cats.filter((c) => !c.parent || !cats.some((p) => p.slug === c.parent));
  return [...top, ...cats.filter((c) => !top.includes(c))].slice(0, MAX_LINKS).map((c) => ({ label: c.name, href: `/${id}/san-pham?nhom=${c.slug}` }));
}

/**
 * Hub menu (common key "web.hub.nav", Admin → Nội dung website) with the product links of each sector taken from
 * the BACKEND categories (`GET /api/v1/categories?site_type=…`) instead of the hand-written ones, so the menu never
 * links to a category that does not exist. A sector whose categories cannot be loaded keeps no product links
 * (its own link still leads to the sector home page).
 */
export const getHubNav = cache(async (): Promise<NavItem[]> => {
  const nav = await getWebContent("web.hub.nav");
  return Promise.all(
    nav.map(async (item) =>
      item.kind !== "sectors"
        ? item
        : { ...item, sectors: await Promise.all(item.sectors.map(async (s) => ({ ...s, links: await sectorLinks(s.id).catch(() => []) }))) },
    ),
  );
});

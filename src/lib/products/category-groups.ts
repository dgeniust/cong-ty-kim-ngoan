import type { Category } from "@/types/phanbon";

/** A product group as the fertilizer pages show it: a top-level category with its sub-categories. */
export type CategoryGroup = { title: string; href: string; items: { name: string; href: string }[] };

const href = (slug: string) => `/phanbon/danh-muc/${slug}`;
/** Backend names may be typed in lower case ("phân bón lá") – shown with a capital first letter. */
const label = (name: string) => name.charAt(0).toLocaleUpperCase("vi") + name.slice(1);

/**
 * Backend categories (`GET /api/v1/categories?site_type=1`, flat list with `parent`) → groups for the hero panel,
 * the "03 Sản phẩm" side menu and the quick-search chips.
 * Input: the flat list. Output: one group per top-level category (in backend order) listing every descendant
 * category (children, grand-children…) as links; a category whose parent is missing counts as top-level.
 */
export function fertilizerCategoryGroups(categories: Category[]): CategoryGroup[] {
  const bySlug = new Map(categories.map((c) => [c.slug, c]));
  const rootOf = (c: Category): Category => {
    const seen = new Set<string>();
    let cur = c;
    while (cur.parent && bySlug.has(cur.parent) && !seen.has(cur.slug)) {
      seen.add(cur.slug);
      cur = bySlug.get(cur.parent)!;
    }
    return cur;
  };
  const groups = new Map<string, CategoryGroup>();
  for (const c of categories) {
    const root = rootOf(c);
    if (!groups.has(root.slug)) groups.set(root.slug, { title: label(root.name), href: href(root.slug), items: [] });
    if (root.slug !== c.slug) groups.get(root.slug)!.items.push({ name: label(c.name), href: href(c.slug) });
  }
  return [...groups.values()];
}

// Admin-written sample groups (content "products.items") were the fallback while the backend had no category.
// Disabled with the other sample content (constants/sample-content.ts) – kept here to restore if needed:
// export function cmsCategoryGroups(groups: { title: string; bullets: string[]; ctaHref: string }[], resolve: (label: string) => string): CategoryGroup[] {
//   return groups.map((g) => ({ title: g.title, href: g.ctaHref || "/phanbon/san-pham", items: g.bullets.map((b) => ({ name: b, href: resolve(b) })) }));
// }

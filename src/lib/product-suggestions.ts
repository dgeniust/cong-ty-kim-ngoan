/**
 * "Suggested products" row of a product page (all sectors).
 *
 * Input: every product of the sector, the current product, a lookup of each category's parent slug, and
 * the number wanted. Output: up to `limit` OTHER products, most relevant first:
 *   1. same category, 2. same parent group, 3. anything else of the sector.
 * The order inside each tier is the catalogue order (newest update first), so the row changes as the
 * catalogue is updated. Filling with tier 3 keeps the row useful even when a category has one product.
 */
export function pickSuggestions<T extends { slug: string; categorySlug: string }>(
  all: readonly T[],
  current: { slug: string; categorySlug: string },
  parentOf: (categorySlug: string) => string | undefined,
  limit = 4,
): T[] {
  const parent = parentOf(current.categorySlug) ?? current.categorySlug;
  const tier = (p: T) => (p.categorySlug === current.categorySlug ? 0 : (parentOf(p.categorySlug) ?? p.categorySlug) === parent ? 1 : 2);
  return all
    .filter((p) => p.slug !== current.slug)
    .map((p, i) => ({ p, i, tier: tier(p) }))
    .sort((a, b) => a.tier - b.tier || a.i - b.i)
    .slice(0, limit)
    .map((x) => x.p);
}

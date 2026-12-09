/**
 * Pages temporarily hidden from the public website (v1.1).
 *
 * "Dịch vụ" (fertilizer services, /phanbon/dich-vu) is hidden: its route returns 404, it is removed from the
 * menus, footer, section tabs and sitemap. The content itself is kept (admin → Bài viết → Phân bón).
 * To show it again: set SHOW_PB_SERVICES = true.
 */
export const SHOW_PB_SERVICES = false;

/**
 * Pages REMOVED for good (route deleted, old links redirect – next.config.ts `redirects`):
 * "/phanbon/gioi-thieu" (09/12/2026) → the "Về Kim Ngoan" section of the fertilizer home page.
 * Links to them are still dropped from saved menus/footers, so old CMS content never shows a dead link.
 */
export const REMOVED_PATH_PREFIXES = ["/phanbon/gioi-thieu"];

export const HIDDEN_PATH_PREFIXES: string[] = [...(SHOW_PB_SERVICES ? [] : ["/phanbon/dich-vu"]), ...REMOVED_PATH_PREFIXES];

/** `true` when a link points to a hidden page. */
export const isHiddenHref = (href: string) => HIDDEN_PATH_PREFIXES.some((p) => href === p || href.startsWith(`${p}/`) || href.startsWith(`${p}?`));

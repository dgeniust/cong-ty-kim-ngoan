/**
 * Pages temporarily hidden from the public website (v1.1).
 *
 * "Dịch vụ" (fertilizer services, /phanbon/dich-vu) is hidden: its route returns 404, it is removed from the
 * menus, footer, section tabs and sitemap. The content itself is kept (admin → Bài viết → Phân bón).
 * To show it again: set SHOW_PB_SERVICES = true.
 */
export const SHOW_PB_SERVICES = false;

export const HIDDEN_PATH_PREFIXES: string[] = SHOW_PB_SERVICES ? [] : ["/phanbon/dich-vu"];

/** `true` when a link points to a hidden page. */
export const isHiddenHref = (href: string) => HIDDEN_PATH_PREFIXES.some((p) => href === p || href.startsWith(`${p}/`) || href.startsWith(`${p}?`));

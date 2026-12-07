/**
 * Text helpers for search (shared by server and browser code).
 */

/** Longest search text accepted from the URL (backend limits: product name 200, news title 240). */
export const SEARCH_MAX_LENGTH = 100;

/**
 * Clean a search text from the URL/form.
 * Input: raw value (may be undefined, an array from repeated params, very long, with odd spacing).
 * Output: trimmed, inner whitespace collapsed, at most {@link SEARCH_MAX_LENGTH} chars; "" when empty.
 */
export function cleanQuery(raw: string | string[] | undefined): string {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return (v ?? "").replace(/\s+/g, " ").trim().slice(0, SEARCH_MAX_LENGTH).trim();
}

/** Lowercase + strip Vietnamese diacritics so "phan bon" matches "Phân bón". */
export function normalize(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "d").toLowerCase().trim();
}

/**
 * Accent-insensitive "every word appears" matcher, used only as a fallback when the backend finds nothing.
 * Input: the query. Output: a function telling whether a text contains every word of it (any order).
 */
export function wordMatcher(query: string): (text: string) => boolean {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  return (text) => {
    if (!terms.length) return false;
    const h = normalize(text);
    return terms.every((t) => h.includes(t));
  };
}

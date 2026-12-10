/**
 * How the value of a website-content key was obtained (lib/common/server.ts). Shared by server pages and admin forms.
 * - saved: stored and valid · empty: stored as JSON null · missing: not stored (fallback)
 * - invalid: stored but rejected by the schema (last valid value or fallback) · unreachable: backend not read (admin only)
 */
export type ContentState = "saved" | "empty" | "missing" | "invalid";
export type AdminContentState = ContentState | "unreachable";

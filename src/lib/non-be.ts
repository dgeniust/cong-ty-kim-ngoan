/**
 * "Not from backend" highlighting.
 *
 * The backend (FRONTEND_API_INTEGRATION.md) only models part of what the UI shows. Every field or section
 * that is still read from local JSON / sample data is wrapped in <NonBe> and painted red, so the team can
 * see at a glance what the backend still has to provide.
 *
 * On by default. Set NEXT_PUBLIC_HIGHLIGHT_NON_BE=0 to render those values normally (e.g. in production).
 */
export const HIGHLIGHT_NON_BE = process.env.NEXT_PUBLIC_HIGHLIGHT_NON_BE !== "0";

/** Tooltip shown on highlighted values. */
export const NON_BE_TITLE = "Chưa có trong backend – dữ liệu cục bộ/mẫu";

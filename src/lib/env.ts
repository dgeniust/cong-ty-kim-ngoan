import { SITE_URL } from "@/lib/site";
import { DEFAULT_API_ORIGIN, resolveApiOrigin } from "@/lib/api-origin";

/**
 * SINGLE source of server-side environment variables. Everything else imports from here
 * (never reads process.env directly). Full list with explanations: docs/DEPLOY-VERCEL.md.
 *
 * There is NO secret in this project any more: admin login, tokens and permissions are handled by the
 * backend; the browser keeps the tokens it receives (lib/auth/admin-auth.ts).
 */
const IS_PROD = process.env.NODE_ENV === "production";

/**
 * Backend Phan Bon API origin (also inlined for the browser as NEXT_PUBLIC_API_ORIGIN by next.config.ts).
 * - unset / empty → DEFAULT_API_ORIGIN
 * - "off"         → backend integration disabled (admin login and backend-backed pages show an error)
 */
const RAW_API_ORIGIN = (process.env.API_ORIGIN ?? "").trim();
export const API_ORIGIN = resolveApiOrigin(RAW_API_ORIGIN);

/** Data directory of the content still stored by the website (settings, page copy, "Giới thiệu"). Defaults to ./data */
export const DATA_DIR_SETTING = process.env.DATA_DIR || "data";

/**
 * Validates the configuration – called at server start-up (src/instrumentation.ts).
 * Output: problems as plain sentences for the server log (never shown to visitors).
 */
export function checkEnv(): { warnings: string[]; errors: string[] } {
  const warnings: string[] = [];
  const errors: string[] = [];
  if (IS_PROD && !process.env.NEXT_PUBLIC_SITE_URL) warnings.push(`NEXT_PUBLIC_SITE_URL chưa đặt – sitemap/canonical đang dùng ${SITE_URL}`);
  if (process.env.NEXT_PUBLIC_SITE_URL && !/^https?:\/\/[^/]+/.test(process.env.NEXT_PUBLIC_SITE_URL)) errors.push("NEXT_PUBLIC_SITE_URL phải có dạng https://ten-mien.com");
  if (!RAW_API_ORIGIN) warnings.push(`API_ORIGIN chưa đặt – đang dùng mặc định ${DEFAULT_API_ORIGIN}`);
  if (!API_ORIGIN) errors.push("API_ORIGIN=off – tắt kết nối backend: đăng nhập admin và các trang sản phẩm/tin tức sẽ báo lỗi");
  if (API_ORIGIN && !/^https?:\/\/[^/]+$/.test(API_ORIGIN)) errors.push("API_ORIGIN phải có dạng https://ten-mien (không kèm /api/v1)");
  if (process.env.AUTH_SECRET) warnings.push("AUTH_SECRET không còn được dùng – có thể xoá biến này khỏi Vercel");
  return { warnings, errors };
}

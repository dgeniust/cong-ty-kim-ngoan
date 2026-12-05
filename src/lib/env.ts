import { SITE_URL } from "@/lib/site";
import { DEFAULT_API_ORIGIN, resolveApiOrigin } from "@/lib/api-origin";

/**
 * SINGLE source of server-side environment variables. Everything else imports from here
 * (never reads process.env directly). Full list with explanations: docs/DEPLOY-VERCEL.md.
 *
 * The only secret is CRON_SECRET (photo pre-resize endpoint). There is NO storage in this project: admin login, tokens and permissions are handled by the
 * backend; every editable content lives in the backend key/value store (lib/common).
 */
const IS_PROD = process.env.NODE_ENV === "production";

/**
 * Backend Phan Bon API origin (also inlined for the browser as NEXT_PUBLIC_API_ORIGIN by next.config.ts).
 * - unset / empty → DEFAULT_API_ORIGIN
 * - "off"         → backend integration disabled (admin login and backend-backed pages show an error)
 */
const RAW_API_ORIGIN = (process.env.API_ORIGIN ?? "").trim();
export const API_ORIGIN = resolveApiOrigin(RAW_API_ORIGIN);

/**
 * Bearer secret of `GET /api/media/warm` (lib/media/warm.server.ts). Vercel Cron sends it automatically.
 * Unset → the endpoint answers 404 (photos are still warmed after each admin save).
 */
export const CRON_SECRET = (process.env.CRON_SECRET ?? "").trim() || null;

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
  if (IS_PROD && !CRON_SECRET) warnings.push("CRON_SECRET chưa đặt – tắt việc thu nhỏ sẵn ảnh hằng đêm (/api/media/warm)");
  if (CRON_SECRET && CRON_SECRET.length < 16) errors.push("CRON_SECRET quá ngắn – dùng chuỗi ngẫu nhiên từ 16 ký tự");
  if (process.env.AUTH_SECRET) warnings.push("AUTH_SECRET không còn được dùng – có thể xoá biến này khỏi Vercel");
  if (process.env.DATA_DIR) warnings.push("DATA_DIR không còn được dùng (nội dung lưu trên backend /api/v1/common) – có thể xoá biến này");
  return { warnings, errors };
}

import { SITE_URL } from "@/lib/site";
import { z } from "zod";

/**
 * SINGLE source of server-side environment variables. Everything else imports from here
 * (never reads process.env directly). Full list with explanations: .env.example and README.md.
 */
export const IS_PROD = process.env.NODE_ENV === "production";

/** Values used only under `next dev` – production must set its own. */
const DEV_DEFAULTS = {
  AUTH_SECRET: "dev-only-insecure-secret-change-me-please!!",
} as const;

/**
 * Admin accounts now live in the backend (POST /api/v1/admin/auth/login), so only the key that
 * encrypts the session cookie is configured here.
 */
const authSchema = z.object({
  AUTH_SECRET: z.string().min(32, "AUTH_SECRET tối thiểu 32 ký tự (tạo bằng: openssl rand -base64 48)"),
});
type AuthEnv = z.infer<typeof authSchema>;

const pick = (key: keyof typeof DEV_DEFAULTS) => process.env[key] || (IS_PROD ? undefined : DEV_DEFAULTS[key]);

let authCache: AuthEnv | null = null;
/** Session encryption key. Throws a clear error when missing or invalid. */
export function authEnv(): AuthEnv {
  if (authCache) return authCache;
  const parsed = authSchema.safeParse({ AUTH_SECRET: pick("AUTH_SECRET") });
  if (!parsed.success) throw new Error(`[env] Cấu hình đăng nhập admin không hợp lệ:\n${formatIssues(parsed.error.issues)}\n→ Xem .env.example`);
  authCache = parsed.data;
  return authCache;
}

/** Production backend used when API_ORIGIN is not set (the project's only backend today). */
export const DEFAULT_API_ORIGIN = "https://backend-phanbon-production.up.railway.app";

/**
 * Backend Phan Bon API origin (server-only, never NEXT_PUBLIC_*).
 * - unset / empty → DEFAULT_API_ORIGIN (a missing .env.local or Vercel variable no longer blocks admin login)
 * - "off"         → backend integration disabled (login blocked, backend-backed pages show an error)
 * Trailing slashes and an accidental `/api/v1` suffix are stripped (endpoints already include it).
 */
const RAW_API_ORIGIN = (process.env.API_ORIGIN ?? "").trim();
export const API_ORIGIN =
  RAW_API_ORIGIN.toLowerCase() === "off" ? "" : (RAW_API_ORIGIN || DEFAULT_API_ORIGIN).replace(/\/+$/, "").replace(/\/api\/v1$/i, "");
/** `false` only when `API_ORIGIN=off` (backend integration switched off on purpose). */
export const isBackendEnabled = () => API_ORIGIN.length > 0;

/** Max body accepted by the /api/bff proxy (bytes). Backend default limit: 52 000 000. */
export const BFF_MAX_BODY_BYTES = Number(process.env.BFF_MAX_BODY_BYTES) || 52_000_000;

/** Admin data directory (settings, products, content, uploads). Defaults to ./data */
export const DATA_DIR_SETTING = process.env.DATA_DIR || "data";

/** Validates the whole configuration – called at server start-up (src/instrumentation.ts). */
export function checkEnv(): string[] {
  const problems: string[] = [];
  if (IS_PROD && !process.env.NEXT_PUBLIC_SITE_URL) problems.push(`NEXT_PUBLIC_SITE_URL chưa đặt – sitemap/canonical đang dùng ${SITE_URL}`);
  if (process.env.NEXT_PUBLIC_SITE_URL && !/^https?:\/\/[^/]+/.test(process.env.NEXT_PUBLIC_SITE_URL)) problems.push("NEXT_PUBLIC_SITE_URL phải có dạng https://ten-mien.com");
  if (!RAW_API_ORIGIN) problems.push(`API_ORIGIN chưa đặt – đang dùng mặc định ${DEFAULT_API_ORIGIN}`);
  if (!API_ORIGIN) problems.push("API_ORIGIN=off – tắt kết nối backend: đăng nhập admin và các trang sản phẩm/tin tức sẽ báo lỗi");
  if (API_ORIGIN && !/^https?:\/\/[^/]+$/.test(API_ORIGIN)) problems.push("API_ORIGIN phải có dạng https://ten-mien (không kèm /api/v1)");
  try {
    authEnv();
  } catch (e) {
    problems.push((e as Error).message);
  }
  return problems;
}

function formatIssues(issues: { path: PropertyKey[]; message: string }[]) {
  return issues.map((i) => `  • ${String(i.path[0] ?? "")}: ${i.message}`).join("\n");
}

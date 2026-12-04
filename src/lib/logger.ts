/**
 * Website logger — one place for every message the site writes to the console (browser DevTools
 * and the Vercel function logs).
 *
 * Levels and how they look:
 *   [ INFO ]     something normal happened           (blue badge in the browser)
 *   [ SUCCESS ]  an action finished well              (green)
 *   [ WARNING ]  something is off, the site copes     (amber)
 *   [ ERROR ]    something failed, the user is told   (red)
 *   [ DEBUG ]    developer detail — only in development, never in production
 *
 * Rules (why this file exists):
 *  - The FIRST argument is a short sentence in plain Vietnamese that an admin or a visitor can read
 *    ("Không tải được danh sách sản phẩm"), never an env var name, a stack trace or internal config.
 *  - Technical detail goes in `detail` and is printed collapsed (browser) / on one line (server).
 *    Every key that looks like a secret (token, password, authorization, cookie, secret…) is replaced
 *    by "[ẩn]" before printing, at any depth, so a mistake can never leak a credential.
 *  - Messages shown ON THE PAGE come from the API error mapping (`lib/api/errors.ts`, `getErrorMessage`)
 *    or are written for the user at the call site — never raw exception text.
 *
 * Usage:
 *   import { logger } from "@/lib/logger";
 *   const log = logger("Đăng nhập");
 *   log.info("Đang đăng nhập…");
 *   log.error("Đăng nhập thất bại", { code: e.code, requestId: e.requestId });
 */

type Level = "debug" | "info" | "success" | "warn" | "error";

const LABEL: Record<Level, string> = {
  debug: "[ DEBUG ]",
  info: "[ INFO ]",
  success: "[ SUCCESS ]",
  warn: "[ WARNING ]",
  error: "[ ERROR ]",
};

/** Badge colours for the browser console (readable on light and dark DevTools themes). */
const BADGE: Record<Level, string> = {
  debug: "background:#6b7280;color:#fff",
  info: "background:#2563eb;color:#fff",
  success: "background:#15803d;color:#fff",
  warn: "background:#b45309;color:#fff",
  error: "background:#b91c1c;color:#fff",
};
const BADGE_BASE = "padding:1px 6px;border-radius:4px;font-weight:600";
const SCOPE_STYLE = "color:#6b7280;font-weight:600";

const IS_DEV = process.env.NODE_ENV !== "production";
const IS_BROWSER = typeof window !== "undefined";

const SECRET_KEY = /pass(word)?|token|secret|authorization|cookie|session|api[-_]?key|refresh|access/i;
const JWT_LIKE = /\beyJ[\w-]+\.[\w-]+\.[\w-]+/g;

/** Copy of `value` with secret-looking keys and JWT-looking strings masked (max depth 5). */
function redact(value: unknown, depth = 0): unknown {
  if (typeof value === "string") return value.replace(JWT_LIKE, "[ẩn]");
  if (value === null || typeof value !== "object" || depth > 5) return value;
  if (value instanceof Error) return { name: value.name, message: redact(value.message, depth + 1) };
  if (Array.isArray(value)) return value.map((v) => redact(v, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) out[k] = SECRET_KEY.test(k) ? "[ẩn]" : redact(v, depth + 1);
  return out;
}

function write(level: Level, scope: string | undefined, message: string, detail?: unknown) {
  if (level === "debug" && !IS_DEV) return;
  const method = level === "error" ? "error" : level === "warn" ? "warn" : level === "debug" ? "debug" : "info";
  const safe = detail === undefined ? undefined : redact(detail);

  if (IS_BROWSER) {
    const head = scope ? [`%c${LABEL[level]}%c ${scope} %c${message}`, `${BADGE[level]};${BADGE_BASE}`, SCOPE_STYLE, "color:inherit"] : [`%c${LABEL[level]}%c ${message}`, `${BADGE[level]};${BADGE_BASE}`, "color:inherit"];
    if (safe === undefined) console[method](...head);
    else {
      // Details are folded so the console stays readable for non-developers.
      console.groupCollapsed(...head);
      console[method]("Chi tiết kỹ thuật:", safe);
      console.groupEnd();
    }
    return;
  }

  // Server (Vercel function logs): one line, greppable by level.
  const time = new Date().toISOString();
  const line = `${time} ${LABEL[level]}${scope ? ` [${scope}]` : ""} ${message}`;
  if (safe === undefined) console[method](line);
  else console[method](line, "|", typeof safe === "string" ? safe : JSON.stringify(safe));
}

export interface Logger {
  debug(message: string, detail?: unknown): void;
  info(message: string, detail?: unknown): void;
  success(message: string, detail?: unknown): void;
  warn(message: string, detail?: unknown): void;
  error(message: string, detail?: unknown): void;
}

/** Logger bound to a scope shown next to the level badge, e.g. `logger("Liên hệ")`. */
export function logger(scope?: string): Logger {
  return {
    debug: (m, d) => write("debug", scope, m, d),
    info: (m, d) => write("info", scope, m, d),
    success: (m, d) => write("success", scope, m, d),
    warn: (m, d) => write("warn", scope, m, d),
    error: (m, d) => write("error", scope, m, d),
  };
}

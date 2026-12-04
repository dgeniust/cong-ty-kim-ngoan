import "server-only";

/**
 * Check an admin access token WITH THE BACKEND (the website has no secret and cannot verify a JWT itself).
 *
 * Used only by the few Server Actions that still write website-stored content (settings, page copy,
 * "Giới thiệu" articles, public-cache refresh). The browser passes its current access token; we ask the
 * backend whether it is valid by calling a cheap authenticated endpoint:
 *   GET /api/v1/admin/auth/login-history   (200 = valid admin token, 401 = not logged in / expired)
 * Valid tokens are remembered for 60 s (in memory, by SHA-256 hash — never the token itself) so a burst of
 * saves does not hammer the backend. Nothing is persisted.
 */
import { createHash } from "node:crypto";
import { getApiOrigin } from "@/lib/api/config.server";
import { API_PREFIX } from "@/lib/api/constants";
import { ApiError } from "@/lib/api/errors";
import { fetchWithTimeout, parseResponse } from "@/lib/api/http";

const TTL_MS = 60_000;
const MAX_CACHED = 200;
const valid = new Map<string, number>();

const hash = (token: string) => createHash("sha256").update(token).digest("base64url");

/**
 * Resolves when `token` is a valid admin access token; throws `ApiError` 401 `SESSION_EXPIRED` otherwise.
 * Network/5xx problems are rethrown as-is (the caller shows "thử lại", not "đăng nhập lại").
 */
export async function verifyAdminToken(token: unknown): Promise<void> {
  if (typeof token !== "string" || token.length < 20 || token.length > 4096) {
    throw new ApiError({ status: 401, code: "SESSION_EXPIRED", message: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại." });
  }
  const key = hash(token);
  const until = valid.get(key);
  if (until && until > Date.now()) return;

  try {
    const res = await fetchWithTimeout(`${getApiOrigin()}${API_PREFIX}/admin/auth/login-history`, { headers: { Accept: "application/json", Authorization: `Bearer ${token}` }, cache: "no-store" }, { timeoutMs: 10_000 });
    await parseResponse<unknown>(res);
  } catch (error) {
    valid.delete(key);
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
      throw new ApiError({ status: 401, code: "SESSION_EXPIRED", message: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.", requestId: error.requestId });
    }
    throw error;
  }
  if (valid.size >= MAX_CACHED) valid.delete(valid.keys().next().value as string);
  valid.set(key, Date.now() + TTL_MS);
}

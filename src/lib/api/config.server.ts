import "server-only";
import { ApiError } from "./errors";
import { API_ORIGIN } from "@/lib/env";

/**
 * Server-side backend origin, read through `lib/env.ts` (the repo's single env entry point).
 * The same value is exposed to the browser as NEXT_PUBLIC_API_ORIGIN by next.config.ts — it is a public
 * URL, not a secret (the browser calls the backend directly for admin work).
 */
export function getApiOrigin(): string {
  if (!API_ORIGIN) {
    // Shown to visitors through the error page: keep it non-technical. The config detail is in the server log.
    throw new ApiError({ status: 0, code: "NETWORK_ERROR", message: "Không kết nối được hệ thống dữ liệu. Vui lòng thử lại sau." });
  }
  return API_ORIGIN;
}

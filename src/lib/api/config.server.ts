import "server-only";
import { ApiError } from "./errors";
import { API_ORIGIN } from "@/lib/env";

/**
 * Server-only backend origin. Read through `lib/env.ts` (the repo's single env entry point).
 * `API_ORIGIN` is intentionally NOT a `NEXT_PUBLIC_*` variable: the browser never talks to the backend
 * directly for admin work — it goes through the same-origin BFF (`/api/bff/*`).
 */
export function getApiOrigin(): string {
  if (!API_ORIGIN) {
    throw new ApiError({ status: 0, code: "NETWORK_ERROR", message: "Chưa cấu hình API_ORIGIN – không kết nối được backend." });
  }
  return API_ORIGIN;
}

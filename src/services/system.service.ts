/**
 * System endpoints (FRONTEND_API_INTEGRATION.md §4 "GET /health").
 * `/health` lives outside `/api/v1`, only confirms the Flask process is up (no DB/bucket check)
 * and is exempt from rate limiting. Server-side only (the BFF only proxies `/api/v1/*`).
 */
import type { ApiTransport } from "@/lib/api/http";
import type { HealthResponse } from "@/types/api";

/** System endpoints (`/health`) bound to a transport. */
export function createSystemService(t: ApiTransport) {
  return {
    /**
     * Endpoint & Method: `GET /health` — "Kiểm tra trạng thái dịch vụ" (Public).
     * Output: `200 { status: "ok" }`. Errors: 500. Flow: no cache, no retry (used for probing).
     */
    health(signal?: AbortSignal) {
      return t.request<HealthResponse>({ path: "/health", signal, cache: "no-store", retry: false, timeoutMs: 5_000 });
    },
  };
}

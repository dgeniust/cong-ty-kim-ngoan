/**
 * Browser-side API entry point: every call goes straight to the Backend Phan Bon API
 * (lib/api/browser-transport.ts). Admin calls carry the bearer token kept by lib/auth/admin-auth.ts.
 * Use it through the React Query hooks in `src/hooks/` rather than directly.
 */
import { createApi } from "@/services";
import { browserTransport } from "./browser-transport";

export const browserApi = createApi(browserTransport);

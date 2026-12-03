/**
 * Browser-side API entry point. All calls go through the same-origin BFF (`/api/bff/*`);
 * the admin's tokens stay in the HttpOnly cookie and are injected server-side.
 * Use it through the React Query hooks in `src/hooks/` rather than directly.
 */
import { createApi } from "@/services";
import { browserTransport } from "./browser-transport";

export const browserApi = createApi(browserTransport);

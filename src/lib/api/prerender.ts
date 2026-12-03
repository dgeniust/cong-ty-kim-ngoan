import "server-only";
import { normalizeError } from "./errors";

/**
 * Build-time guard for `generateStaticParams` of pages whose slugs come from the backend.
 *
 * Input: a label for the log and a function that lists the params to pre-render.
 * Output: that list, or `[]` when the backend cannot be reached at build time.
 *
 * Why: pre-rendering detail pages is an optimisation, not a requirement. Every page that uses this
 * keeps `dynamicParams = true`, so with `[]` each page is rendered on its first request instead (and
 * then cached like the others). Without the guard, a backend outage during `next build` would make the
 * whole deployment fail.
 */
export async function prerenderParams<T>(label: string, list: () => Promise<T[]>): Promise<T[]> {
  try {
    return await list();
  } catch (error) {
    const e = normalizeError(error);
    console.warn(`[build] ${label}: backend unavailable (${e.code}) – these pages will render on first request.`);
    return [];
  }
}

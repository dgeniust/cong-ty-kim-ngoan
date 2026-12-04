"use client";

/**
 * Debounced, cancellable slug availability check.
 *
 * Endpoints: `GET /api/v1/admin/{categories|products|news}/check-slug?slug=` (Access JWT, browser → backend).
 * Rules (FRONTEND_API_INTEGRATION.md §1.5):
 *  - only query when the slug matches the pattern and length (otherwise the form shows the Zod error),
 *  - skip when editing and the slug equals the record's original slug (no `exclude_id` exists,
 *    the backend would answer `exists: true` for the record itself),
 *  - debounce 400 ms; React Query aborts the previous request through its AbortSignal,
 *  - the result is advisory: POST/PUT may still return 409, which the form handles.
 */
import { useQuery } from "@tanstack/react-query";
import { browserApi } from "@/lib/api/browser";
import { SLUG_MAX_LENGTH, SLUG_PATTERN } from "@/lib/api/constants";
import { queryKeys, type SlugKind } from "./query-keys";
import { useDebouncedValue } from "./use-debounced-value";

const MAX: Record<SlugKind, number> = { categories: SLUG_MAX_LENGTH.category, products: SLUG_MAX_LENGTH.product, news: SLUG_MAX_LENGTH.news };

export type SlugStatus = "idle" | "checking" | "available" | "taken" | "error";

/**
 * Live "is this slug free?" hint for the admin forms (advisory only – the save can still return 409).
 * Input: the resource kind, the slug being typed, and the record's original slug when editing.
 * Output: a status for the field: idle (nothing to check, incl. malformed or unchanged slugs) / checking /
 * available / taken / error.
 * Flow: debounce 400 ms → skip when the slug is malformed, too long, or unchanged from the original
 * (the backend reports the record's own slug as taken, §1.5) → `GET /api/v1/admin/<kind>/check-slug`
 * directly, cancelled when the user keeps typing.
 */
export function useSlugCheck(kind: SlugKind, slug: string, originalSlug?: string): SlugStatus {
  const debounced = useDebouncedValue(slug, 400);
  const valid = debounced.length > 0 && debounced.length <= MAX[kind] && SLUG_PATTERN.test(debounced);
  const enabled = valid && debounced !== originalSlug;

  const query = useQuery({
    queryKey: queryKeys.slugCheck(kind, debounced),
    queryFn: ({ signal }) => browserApi[kind].checkSlug(debounced, signal),
    enabled,
    staleTime: 10_000,
    retry: false,
  });

  const currentCheckable = slug.length > 0 && slug.length <= MAX[kind] && SLUG_PATTERN.test(slug) && slug !== originalSlug;
  if (!currentCheckable) return "idle";
  if (slug !== debounced || query.isFetching) return "checking";
  if (query.isError) return "error";
  if (query.data) return query.data.available ? "available" : "taken";
  return "idle";
}

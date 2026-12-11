"use client";

import { useCallback, useMemo, useState } from "react";
import { clampPage, pageRange, pageWindow } from "@/lib/pagination/core";

/**
 * Pagination state for client lists (admin tables) – ONLY pagination, no fetching, no slicing.
 *
 * Input: what the page source reports (`pages`, `total`, `perPage`) and `resetKey`, any value that changes when the
 * filters/sort/tab change (the list then goes back to page 1).
 * Output: the current `page` to request from the source, controls and the numbers the pager shows.
 *
 *   const pager = usePagination({ pages: data.pages, total: data.total, perPage: 15, resetKey: [tab, q, sort] });
 *   const data = source({ page: pager.page, per_page: 15, … });
 *
 * The page is clamped when the list shrinks (e.g. after deleting the last row of the last page).
 */
export function usePagination({ pages, total, perPage, resetKey }: { pages: number; total: number; perPage: number; resetKey?: unknown }) {
  const key = JSON.stringify(resetKey ?? null);
  // page stored together with the key it belongs to: a new key = page 1, without an effect (no extra render)
  const [state, setState] = useState({ key, page: 1 });
  const raw = state.key === key ? state.page : 1;
  const page = clampPage(raw, pages);

  const goTo = useCallback((p: number) => setState({ key, page: clampPage(p, pages) }), [key, pages]);
  const numbers = useMemo(() => pageWindow(page, pages), [page, pages]);
  const { from, to } = pageRange({ page, per_page: perPage, total });

  return {
    page,
    pages: Math.max(1, pages),
    total,
    from,
    to,
    window: numbers,
    hasPrev: page > 1,
    hasNext: page < pages,
    goTo,
    prev: () => goTo(page - 1),
    next: () => goTo(page + 1),
  };
}

export type Pager = ReturnType<typeof usePagination>;

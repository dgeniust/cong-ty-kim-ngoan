"use client";

/**
 * Saved versions of one website-content key (GET /api/v1/admin/common/history?key=…, newest first), for the admin
 * "Lịch sử thay đổi" panel. Keyed by the key's current version, so a save or restore shows the new version at once.
 */
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { HISTORY_PER_PAGE, loadWebContentHistory } from "@/lib/common/client";
import type { WebContentKey } from "@/lib/common/registry";
import { queryKeys } from "./query-keys";

export function useWebContentHistory(key: WebContentKey, page: number, currentVersion: number | null, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.common.history(key, page, currentVersion),
    queryFn: async () => {
      const res = await loadWebContentHistory(key, page, HISTORY_PER_PAGE);
      if (!res.ok) throw new Error(res.error);
      return res.page;
    },
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}

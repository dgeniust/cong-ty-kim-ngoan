"use client";

/**
 * Keeps the privacy-policy promise "contact messages are deleted after 06 months" (/chinh-sach-bao-mat).
 *
 * The backend has no automatic clean-up yet, so the inbox checks how many messages are older than
 * RETENTION_MONTHS (`created_to` = cut-off day) and, when there are any, shows a banner with one button that
 * deletes them all (after a confirmation). TODO(BE): a scheduled job on the backend would make this automatic.
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Loader2, ShieldAlert, Trash2 } from "lucide-react";
import { RETENTION_MONTHS } from "@/constants/legal";
import { browserApi } from "@/lib/api/browser";
import { getErrorMessage } from "@/lib/api/errors";
import { queryKeys } from "@/hooks/query-keys";
import { announceContactChange } from "@/hooks/use-contact-messages";
import { useNotify } from "@/hooks/use-notify";
import { BTN_DANGER } from "./notion-ui";

/** Last UTC day whose messages are past the retention period (inclusive), e.g. 2026-06-04 on 2026-12-05. */
function cutoffDay(now = new Date()) {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - RETENTION_MONTHS, now.getUTCDate() - 1));
  return d.toISOString().slice(0, 10);
}

export function ContactRetention() {
  const n = useNotify();
  const qc = useQueryClient();
  const cutoff = cutoffDay();
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  const { data: total = 0 } = useQuery({
    queryKey: queryKeys.contact.expired(cutoff),
    queryFn: async ({ signal }) => (await browserApi.contact.adminList({ created_to: cutoff, per_page: 1 }, signal)).total,
    staleTime: 5 * 60_000,
  });

  if (!total && !progress) return null;

  async function purge() {
    if (!confirm(`Xoá vĩnh viễn ${total} lời nhắn nhận trước ngày ${cutoff.split("-").reverse().join("/")} (quá ${RETENTION_MONTHS} tháng)?\nThao tác này không hoàn tác được.`)) return;
    setProgress({ done: 0, total });
    let done = 0;
    try {
      // always read page 1: deleted messages drop out of the filter; capped so a backend fault cannot loop forever
      for (let round = 0; round < 100; round++) {
        const page = await browserApi.contact.adminList({ created_to: cutoff, per_page: 100, page: 1 });
        if (!page.items.length) break;
        for (const m of page.items) {
          await browserApi.contact.remove(m.id);
          setProgress({ done: ++done, total });
        }
      }
      n.success(`Đã xoá ${done} lời nhắn quá hạn`, { description: `Đúng cam kết xoá dữ liệu sau ${RETENTION_MONTHS} tháng trong Chính sách bảo mật.` });
    } catch (e) {
      n.error("Chưa xoá hết lời nhắn quá hạn", { description: `Đã xoá ${done}. ${getErrorMessage(e)}` });
    } finally {
      setProgress(null);
      announceContactChange();
      void qc.invalidateQueries({ queryKey: queryKeys.contact.all });
    }
  }

  return (
    <div role="status" className="mt-5 flex flex-col gap-3 rounded-lg border border-[#d4a72c]/40 bg-[#fff8c5]/60 px-4 py-3 text-sm text-hub-ink sm:flex-row sm:items-center">
      <ShieldAlert className="size-5 shrink-0 text-[#9a6700]" aria-hidden />
      <p className="flex-1">
        <strong>{total} lời nhắn</strong> đã lưu quá {RETENTION_MONTHS} tháng. Theo Chính sách bảo mật trên website, dữ liệu này cần được xoá.
      </p>
      <button type="button" onClick={purge} disabled={!!progress} className={BTN_DANGER}>
        {progress ? (
          <>
            <Loader2 className="animate-spin" /> Đang xoá {progress.done}/{progress.total}…
          </>
        ) : (
          <>
            <Trash2 /> Xoá {total} lời nhắn quá hạn
          </>
        )}
      </button>
    </div>
  );
}

"use client";

/**
 * "Lịch sử thay đổi" of one website-content key: the saved versions (GET /api/v1/admin/common/history?key=…, newest
 * first) and "Khôi phục" (POST …/history/{history_id}/restore), which writes the chosen snapshot as a NEW version.
 *
 * - Opening the panel loads the first page; "Xem nội dung" shows the exact JSON that a restore would write, so the
 *   admin sees the target key and value before confirming (restore overwrites the current content).
 * - `id` of a snapshot is the HISTORY id (used to restore); `common_id` is the item id and is never used to write.
 * - After a restore the public pages are refreshed by the browser transport (same callback as a save) and
 *   `onRestored` reloads the editor from the new version.
 */
import { useState, useTransition } from "react";
import { ChevronDown, History, Loader2, RotateCcw } from "lucide-react";
import { useNotify } from "@/hooks/use-notify";
import { useWebContentHistory } from "@/hooks/use-web-content-history";
import { HISTORY_PER_PAGE, restoreWebContent } from "@/lib/common/client";
import { WEB_CONTENT, type WebContentKey } from "@/lib/common/registry";
import { cn } from "@/lib/utils";
import type { CommonHistoryItem, CommonHistoryOperation } from "@/types/api";
import { failure } from "../notify-helpers";
import { BTN_DANGER, BTN_TEXT } from "../notion-ui";
import { formatContentTime } from "./content-state";

const OPERATION_LABEL: Record<CommonHistoryOperation, string> = {
  baseline: "Dữ liệu ban đầu",
  create: "Tạo mới",
  update: "Sửa",
  delete: "Xoá",
  restore: "Khôi phục",
};

export function ContentHistory({ k, currentVersion, onRestored, className }: { k: WebContentKey; currentVersion: number | null; onRestored: () => void; className?: string }) {
  const [open, setOpen] = useState(false);
  const [pageNo, setPageNo] = useState(1);
  // loaded only while the panel is open; reloaded when the key's version changes (save/restore)
  const history = useWebContentHistory(k, pageNo, currentVersion, open);

  return (
    <section className={cn("rounded-xl border border-hub-line bg-hub-paper", className)}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left sm:px-6">
        <span className="flex items-center gap-2 text-[15px] font-semibold text-hub-ink">
          <History className="size-4" aria-hidden /> Lịch sử thay đổi
        </span>
        <ChevronDown className={cn("size-4 text-hub-ink/50 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <div className="border-t border-hub-line px-5 py-4 sm:px-6">
          {history.isPending ? (
            <p className="flex items-center gap-2 text-sm text-hub-ink/60">
              <Loader2 className="size-4 animate-spin" aria-hidden /> Đang tải lịch sử…
            </p>
          ) : history.isError ? (
            <p role="alert" className="text-sm text-[#9b2c1f]">
              Chưa tải được lịch sử: {history.error.message}{" "}
              <button type="button" className="underline" onClick={() => void history.refetch()}>
                Thử lại
              </button>
            </p>
          ) : history.data.items.length === 0 ? (
            <p className="text-sm text-hub-ink/60">Chưa có phiên bản nào được lưu cho nhóm này.</p>
          ) : (
            <>
              <ol className="divide-y divide-hub-line">
                {history.data.items.map((item) => (
                  <HistoryRow key={item.id} k={k} item={item} isCurrent={item.version === currentVersion && item.operation !== "delete"} onRestored={onRestored} />
                ))}
              </ol>
              {history.data.pages > 1 && (
                <div className="mt-3 flex items-center justify-between text-sm text-hub-ink/60">
                  <button type="button" className={BTN_TEXT} disabled={pageNo <= 1} onClick={() => setPageNo((p) => p - 1)}>
                    Mới hơn
                  </button>
                  <span>
                    Trang {history.data.page}/{history.data.pages} · {history.data.total} phiên bản
                  </span>
                  <button type="button" className={BTN_TEXT} disabled={pageNo >= history.data.pages} onClick={() => setPageNo((p) => p + 1)}>
                    Cũ hơn
                  </button>
                </div>
              )}
            </>
          )}
          <p className="mt-3 text-xs text-hub-ink/45">Mỗi trang {HISTORY_PER_PAGE} phiên bản. Khôi phục tạo một phiên bản mới, không xoá lịch sử.</p>
        </div>
      )}
    </section>
  );
}

function HistoryRow({ k, item, isCurrent, onRestored }: { k: WebContentKey; item: CommonHistoryItem; isCurrent: boolean; onRestored: () => void }) {
  const n = useNotify({ record: true });
  const [showValue, setShowValue] = useState(false);
  const [pending, startTransition] = useTransition();
  const label = WEB_CONTENT[k].label;

  function restore() {
    if (!confirm(`Khôi phục “${label}” (key ${item.key}) về phiên bản ${item.version}?\n\nNội dung hiện tại sẽ được thay bằng nội dung của phiên bản này (bấm “Xem nội dung” để kiểm tra trước).`)) return;
    startTransition(async () => {
      const res = await n.promise(restoreWebContent(k, item), {
        loading: { title: "Đang khôi phục…", description: label },
        success: { title: `Đã khôi phục “${label}”`, description: `Về nội dung của phiên bản ${item.version}. Website đã cập nhật.` },
        error: failure("Chưa khôi phục được"),
      });
      // the restore is saved on the backend even when its value no longer validates: reload the editor in both cases
      if (res) onRestored();
    });
  }

  return (
    <li className="py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 text-sm">
          <p className="font-medium text-hub-ink">
            Phiên bản {item.version} · {OPERATION_LABEL[item.operation]}
            {isCurrent && <span className="ml-2 rounded bg-[#e3f4ea] px-1.5 py-0.5 text-xs font-normal text-[#1a6b46]">Đang dùng</span>}
          </p>
          <p className="text-xs text-hub-ink/55">
            {formatContentTime(item.updated_at)} · {item.updated_by != null ? `Admin #${item.updated_by}` : "Hệ thống"} · revision {item.revision}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button type="button" className={BTN_TEXT} onClick={() => setShowValue((v) => !v)} aria-expanded={showValue}>
            {showValue ? "Ẩn nội dung" : "Xem nội dung"}
          </button>
          {!isCurrent && (
            <button type="button" className={BTN_DANGER} onClick={restore} disabled={pending}>
              {pending ? <Loader2 className="animate-spin" /> : <RotateCcw />} Khôi phục
            </button>
          )}
        </div>
      </div>
      {showValue && (
        <pre className="mt-2 max-h-72 overflow-auto rounded-lg bg-hub-canvas p-3 text-xs leading-relaxed text-hub-ink/80">{item.value === null ? "null" : JSON.stringify(item.value, null, 2)}</pre>
      )}
    </li>
  );
}

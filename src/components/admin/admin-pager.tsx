"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Pager } from "@/hooks/use-pagination";
import { cn } from "@/lib/utils";

/** Footer of an admin table: "1–15 / 42 sản phẩm" + page buttons (state from `usePagination`). */
export function AdminPager({ pager, noun, all }: { pager: Pager; noun: string; all?: number }) {
  const btn = "grid h-8 min-w-8 place-items-center rounded-md px-2 text-[13px] tabular-nums transition-colors";
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 px-1 text-[12px] text-hub-ink/55">
      <p aria-live="polite">
        {pager.total ? (
          <>
            <span className="font-medium tabular-nums text-hub-ink/80">{pager.from}–{pager.to}</span> / <span className="tabular-nums">{pager.total}</span> {noun}
            {all !== undefined && all !== pager.total && <span className="text-hub-ink/40"> (lọc từ {all})</span>}
          </>
        ) : (
          <>0 {noun}</>
        )}
      </p>
      {pager.pages > 1 && (
        <nav aria-label="Phân trang" className="flex items-center gap-0.5">
          <button type="button" onClick={pager.prev} disabled={!pager.hasPrev} aria-label="Trang trước" className={cn(btn, "text-hub-ink/70 hover:bg-hub-ink/5 disabled:pointer-events-none disabled:opacity-30")}>
            <ChevronLeft className="size-4" />
          </button>
          {pager.window.map((p, i) =>
            p === "gap" ? (
              <span key={`gap-${i}`} aria-hidden className="px-1 text-hub-ink/40">…</span>
            ) : (
              <button
                key={p}
                type="button"
                onClick={() => pager.goTo(p)}
                aria-label={`Trang ${p}`}
                aria-current={p === pager.page ? "page" : undefined}
                className={cn(btn, p === pager.page ? "bg-hub-ink font-medium text-hub-paper" : "text-hub-ink/70 hover:bg-hub-ink/5")}
              >
                {p}
              </button>
            ),
          )}
          <button type="button" onClick={pager.next} disabled={!pager.hasNext} aria-label="Trang sau" className={cn(btn, "text-hub-ink/70 hover:bg-hub-ink/5 disabled:pointer-events-none disabled:opacity-30")}>
            <ChevronRight className="size-4" />
          </button>
        </nav>
      )}
    </div>
  );
}

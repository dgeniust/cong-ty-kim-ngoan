"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useAdminArticleCounts } from "@/hooks/use-admin-articles";
import type { ArticleSite } from "@/lib/articles/schema";
import { cn } from "@/lib/utils";

const DBS: { site: ArticleSite; label: string; dot: string }[] = [
  { site: "phanbon", label: "Phân bón & thuốc BVTV", dot: "bg-sector-phanbon" },
  { site: "lopxe", label: "Lốp xe ô tô", dot: "bg-sector-lopxe" },
  { site: "satthep", label: "Tôn – sắt thép", dot: "bg-sector-satthep" },
];

/** The 3 article databases on the admin overview, with live counts (same browser data as the article screens). */
export function ArticleDbCards() {
  const counts = useAdminArticleCounts();
  return (
    <ul className="mt-3 grid gap-3 sm:grid-cols-3">
      {DBS.map((d) => {
        const c = counts[d.site];
        return (
          <li key={d.site}>
            <Link href={`/admin/bai-viet/${d.site}`} className="group flex h-full flex-col rounded-xl border border-hub-line bg-hub-paper p-5 transition-colors hover:border-hub-ink/20">
              <span className="inline-flex items-center gap-2 text-[16px] font-semibold tracking-[-0.01em] text-hub-ink">
                <span aria-hidden className={cn("size-2 rounded-full", d.dot)} /> {d.label}
              </span>
              <span className="mt-2 flex min-h-[22px] flex-wrap gap-1.5 text-[12px]">
                {c ? (
                  <>
                    <span className="rounded-full bg-hub-canvas px-2 py-0.5 tabular-nums text-hub-ink/70">{c.published} đã đăng</span>
                    {c.drafts > 0 && <span className="rounded-full bg-hub-marigold-soft px-2 py-0.5 tabular-nums text-[#7a5200]">{c.drafts} bản nháp</span>}
                  </>
                ) : (
                  <span aria-hidden className="h-[22px] w-16 animate-pulse rounded-full bg-hub-canvas" />
                )}
              </span>
              <span className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-medium text-hub-blue">
                Viết & quản lý bài <ArrowUpRight className="size-4" aria-hidden />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

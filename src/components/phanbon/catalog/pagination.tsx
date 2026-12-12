import Link from "@/components/shared/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { pageHref, pageWindow } from "@/lib/pagination/core";
import { cn } from "@/lib/utils";

/**
 * URL-driven pager (?page=n) for server-rendered lists; keeps the other params. Long lists collapse to
 * `1 … 4 5 6 … 12`. Renders nothing for a single page. `tone` = colour set of the sector site.
 */
export function Pagination({
  page,
  totalPages,
  basePath,
  params = {},
  tone = "phanbon",
  className,
}: {
  page: number;
  totalPages: number;
  basePath: string;
  params?: Record<string, string | undefined>;
  tone?: "phanbon" | "vertical";
  className?: string;
}) {
  if (totalPages <= 1) return null;
  const href = (p: number) => pageHref(basePath, params, p);
  const v = tone === "vertical";
  const item = "grid size-10 place-items-center rounded-full text-body font-medium tabular-nums transition-colors sm:size-11";
  const idle = v ? "text-v-fg hover:bg-v-raise" : "text-ink hover:bg-surface";
  const current = v ? "bg-v-accent text-v-on-accent" : "bg-brand-800 text-white";
  const edge = (disabled: boolean) => cn(item, idle, disabled && "pointer-events-none opacity-30");

  return (
    <nav aria-label="Phân trang" className={cn("mt-14 flex items-center justify-center gap-1 sm:gap-1.5", className)}>
      <Link href={href(page - 1)} prefetch={page > 1 ? true : false} rel="prev" scroll aria-label="Trang trước" aria-disabled={page === 1} tabIndex={page === 1 ? -1 : undefined} className={edge(page === 1)}>
        <ChevronLeft className="size-5" />
      </Link>
      {pageWindow(page, totalPages).map((p, i) =>
        p === "gap" ? (
          <span key={`gap-${i}`} aria-hidden className={cn("grid size-10 place-items-center sm:size-11", v ? "text-v-mute" : "text-ink-muted")}>
            …
          </span>
        ) : (
          <Link key={p} href={href(p)} aria-label={`Trang ${p}`} aria-current={p === page ? "page" : undefined} className={cn(item, p === page ? current : idle)}>
            {p}
          </Link>
        ),
      )}
      {/* previous / next page: fully prefetched while visible – the next tap is instant, also on phones (no hover) */}
      <Link href={href(page + 1)} prefetch={page < totalPages ? true : false} rel="next" aria-label="Trang sau" aria-disabled={page === totalPages} tabIndex={page === totalPages ? -1 : undefined} className={edge(page === totalPages)}>
        <ChevronRight className="size-5" />
      </Link>
    </nav>
  );
}

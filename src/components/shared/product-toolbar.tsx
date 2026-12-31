"use client";

/**
 * Toolbar above a public product grid: result count, label (flag) filter, sort field + direction, and the active
 * filters as removable pills. Everything lives in the URL (lib/products/filters.ts), so a filtered list can be
 * shared, the back button works, and the server renders it (the backend does the filtering and sorting).
 *
 * Changing a filter keeps the other params (category, brand, search) and resets the page to 1.
 */
import { useId, useTransition } from "react";
import Link from "@/components/shared/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowDownWideNarrow, ArrowUpNarrowWide, ChevronDown, Loader2, Tag, X } from "lucide-react";
import { defaultOrder, filterParams, isFiltered, SORT_FIELDS, type OrderKey, type ProductFilter, type SortKey } from "@/lib/products/filters";
import { cn } from "@/lib/utils";
import { pageRange } from "@/lib/pagination/core";

type Tone = "phanbon" | "vertical";

const THEME: Record<Tone, { fg: string; mute: string; chip: string; chipOn: string; control: string; ring: string; pill: string }> = {
  phanbon: {
    fg: "text-brand-900",
    mute: "text-ink-muted",
    chip: "bg-surface text-brand-900 hover:bg-surface-strong",
    chipOn: "bg-brand-900 text-white",
    control: "bg-surface text-brand-900 hover:bg-surface-strong",
    ring: "focus-visible:ring-2 focus-visible:ring-brand-500 outline-none",
    pill: "bg-brand-50 text-brand-900",
  },
  vertical: {
    fg: "text-v-fg",
    mute: "text-v-mute",
    chip: "border border-v-line bg-v-card text-v-fg hover:bg-v-raise",
    chipOn: "border border-transparent bg-v-accent text-v-on-accent",
    control: "border border-v-line bg-v-card text-v-fg hover:bg-v-raise",
    ring: "focus-visible:shadow-[0_0_0_3px_var(--v-tint)] outline-none",
    pill: "bg-v-tint text-v-on-tint",
  },
};

/** One removable active filter that is not handled by this toolbar (category, brand, search…). */
export type ActiveFilter = { label: string; href: string };

export function ProductToolbar({
  total,
  flags,
  filter,
  tone,
  active = [],
  clearHref,
  approximate,
  range,
}: {
  total: number;
  /** Current page (backend envelope) → "Hiển thị 21–40 / 57" when the list has more than one page. */
  range?: { page: number; per_page: number; total: number; pages: number };
  /** Label catalog of the site (`GET /api/v1/product-flags?site_type=`); `count` is optional (not given by the API). */
  flags: { flag: string; count?: number }[];
  filter: ProductFilter;
  tone: Tone;
  active?: ActiveFilter[];
  /** Link that removes every filter. */
  clearHref: string;
  /** Search results are close (accent-insensitive) matches. */
  approximate?: boolean;
}) {
  const t = THEME[tone];
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const sortId = useId();

  /** URL with the toolbar's own params replaced by `next` (others kept, page reset). */
  const hrefWith = (next: ProductFilter) => {
    const sp = new URLSearchParams(params);
    for (const k of ["nhan", "sap-xep", "thu-tu", "page"]) sp.delete(k);
    for (const [k, v] of Object.entries(filterParams(next))) sp.set(k, v);
    const qs = sp.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  };
  const go = (next: ProductFilter) => startTransition(() => router.push(hrefWith(next), { scroll: false }));

  const field = SORT_FIELDS.find((f) => f.key === filter.sort)!;
  const flipped: OrderKey = filter.order === "giam" ? "tang" : "giam";
  const pills: ActiveFilter[] = [...active, ...(filter.flag ? [{ label: `Nhãn: ${filter.flag}`, href: hrefWith({ ...filter, flag: undefined }) }] : [])];
  // the selected label stays listed even when no published product carries it any more
  const flagList = filter.flag && !flags.some((f) => f.flag.toLocaleLowerCase("vi") === filter.flag!.toLocaleLowerCase("vi")) ? [{ flag: filter.flag, count: 0 }, ...flags] : flags;

  return (
    <div className="mb-8 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className={cn("flex items-center gap-2 text-body", t.mute)} role="status" aria-live="polite">
          <span>
            {range && range.pages > 1 ? (
              <>
                Hiển thị <span className={cn("font-semibold tabular-nums", t.fg)}>{pageRange(range).from}–{pageRange(range).to}</span> /{" "}
                <span className={cn("font-semibold tabular-nums", t.fg)}>{total}</span> sản phẩm
              </>
            ) : (
              <>
                <span className={cn("font-semibold tabular-nums", t.fg)}>{total}</span> sản phẩm
              </>
            )}
            {approximate ? " (gần đúng)" : ""}
          </span>
          {pending && <Loader2 className="size-4 animate-spin" aria-label="Đang cập nhật" />}
        </p>

        <div className="flex items-center gap-2">
          <label htmlFor={sortId} className={cn("hidden text-small sm:inline", t.mute)}>
            Sắp xếp
          </label>
          <div className="relative">
            <select
              id={sortId}
              aria-label="Sắp xếp theo"
              value={filter.sort}
              onChange={(e) => {
                const sort = e.target.value as SortKey;
                go({ ...filter, sort, order: defaultOrder(sort) });
              }}
              className={cn("h-10 appearance-none rounded-lg pl-3.5 pr-9 text-small font-medium transition-colors", t.control, t.ring)}
            >
              {SORT_FIELDS.map((f) => (
                <option key={f.key} value={f.key}>
                  {f.label}
                </option>
              ))}
            </select>
            <ChevronDown className={cn("pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2", t.mute)} aria-hidden />
          </div>
          <button
            type="button"
            onClick={() => go({ ...filter, order: flipped })}
            className={cn("inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-small font-medium transition-colors", t.control, t.ring)}
            aria-label={`Thứ tự: ${filter.order === "giam" ? field.desc : field.asc}. Bấm để đổi thành ${filter.order === "giam" ? field.asc : field.desc}`}
          >
            {filter.order === "giam" ? <ArrowDownWideNarrow className="size-4" aria-hidden /> : <ArrowUpNarrowWide className="size-4" aria-hidden />}
            <span className="tabular-nums">{filter.order === "giam" ? field.desc : field.asc}</span>
          </button>
        </div>
      </div>

      {flagList.length > 0 && (
        <nav aria-label="Lọc theo nhãn" className="flex items-center gap-2">
          <Tag className={cn("size-4 shrink-0", t.mute)} aria-hidden />
          <ul className="-my-1 flex gap-2 overflow-x-auto py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <li>
              <Link href={hrefWith({ ...filter, flag: undefined })} scroll={false} aria-current={!filter.flag ? "true" : undefined} className={cn("inline-flex h-9 items-center whitespace-nowrap rounded-full px-3.5 text-small font-medium transition-colors", !filter.flag ? t.chipOn : t.chip, t.ring)}>
                Tất cả nhãn
              </Link>
            </li>
            {flagList.map(({ flag, count }) => {
              const on = filter.flag?.toLocaleLowerCase("vi") === flag.toLocaleLowerCase("vi");
              return (
                <li key={flag}>
                  <Link href={hrefWith({ ...filter, flag })} scroll={false} aria-current={on ? "true" : undefined} className={cn("inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-small font-medium transition-colors", on ? t.chipOn : t.chip, t.ring)}>
                    {flag}
                    {!!count && <span className={cn("tabular-nums", on ? "opacity-75" : t.mute)}>{count}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}

      {(pills.length > 0 || isFiltered(filter)) && (
        <div className="flex flex-wrap items-center gap-2" aria-label="Bộ lọc đang dùng">
          {pills.map((p) => (
            <Link key={p.label} href={p.href} scroll={false} className={cn("inline-flex h-8 items-center gap-1.5 rounded-full pl-3 pr-2 text-caption font-medium", t.pill, t.ring)}>
              {p.label}
              <X className="size-3.5" aria-label="Bỏ lọc" />
            </Link>
          ))}
          <Link href={clearHref} scroll={false} className={cn("text-caption font-medium underline underline-offset-4", t.mute)}>
            Xoá tất cả bộ lọc
          </Link>
        </div>
      )}
    </div>
  );
}

import Form from "next/form";
import { Search, X } from "lucide-react";
import Link from "@/components/shared/link";
import { SEARCH_MAX_LENGTH } from "@/lib/search/text";
import { cn } from "@/lib/utils";

/**
 * Search box for a list page (`?q=`). GET form through `next/form`: client-side navigation on submit (no full
 * reload), works without JavaScript. The results are searched by the backend on the server (lib/search/server.ts).
 * Input: `action` = the list page, `q` = current text, `keep` = other params to keep (e.g. a sector filter).
 * `label` = accessible name.
 */
export function SearchForm({
  action,
  q,
  placeholder,
  keep = {},
  label = "Tìm kiếm",
  className,
}: {
  action: string;
  q?: string;
  placeholder: string;
  keep?: Record<string, string | undefined>;
  label?: string;
  className?: string;
}) {
  const clearHref = (() => {
    const sp = new URLSearchParams(Object.entries(keep).filter(([, v]) => v) as [string, string][]);
    return sp.size ? `${action}?${sp}` : action;
  })();
  return (
    <Form action={action} role="search" className={cn("relative flex max-w-xl items-center gap-2", className)}>
      {Object.entries(keep).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
      <label className="relative min-w-0 flex-1">
        <span className="sr-only">{label}</span>
        <Search className="pointer-events-none absolute left-4 top-1/2 size-4.5 -translate-y-1/2 opacity-50" aria-hidden />
        <input
          name="q"
          type="search"
          defaultValue={q ?? ""}
          key={q ?? ""}
          maxLength={SEARCH_MAX_LENGTH}
          enterKeyHint="search"
          autoComplete="off"
          placeholder={placeholder}
          className="h-12 w-full rounded-full bg-white pl-11 pr-4 text-[15px] text-[#14241b] outline-none ring-1 ring-black/10 transition-shadow focus-visible:ring-2 focus-visible:ring-black/30"
        />
      </label>
      <button type="submit" className="h-12 shrink-0 rounded-full bg-[#14241b] px-5 text-[14px] font-semibold text-white transition-opacity hover:opacity-90">
        Tìm
      </button>
      {q && (
        <Link href={clearHref} aria-label="Xoá từ khoá" className="grid size-10 shrink-0 place-items-center rounded-full opacity-60 hover:opacity-100">
          <X className="size-5" aria-hidden />
        </Link>
      )}
    </Form>
  );
}

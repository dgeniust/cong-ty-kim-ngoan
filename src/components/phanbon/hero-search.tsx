import Form from "next/form";
import Link from "next/link";
import { SEARCH_MAX_LENGTH } from "@/lib/search/text";
import { Search } from "lucide-react";

const QUICK = ["Phân NPK", "Phân hữu cơ", "Thuốc trừ sâu", "Kích ra hoa"];

/** GET form (next/form: works without JavaScript, client-side navigation with it) → backend search results. */
export function HeroSearch({ quick = true }: { quick?: boolean } = {}) {
  return (
    <div>
      <Form action="/phanbon/tim-kiem" role="search" className="relative max-w-lg">
        <label htmlFor="hero-search" className="sr-only">
          Tìm sản phẩm hoặc cây trồng
        </label>
        <Search className="pointer-events-none absolute left-5 top-1/2 size-5 -translate-y-1/2 text-ink-subtle" aria-hidden />
        <input
          id="hero-search"
          name="q"
          type="search"
          autoComplete="off"
          maxLength={SEARCH_MAX_LENGTH}
          enterKeyHint="search"
          placeholder="Tìm phân bón, cây trồng…"
          className="h-13 w-full rounded-full bg-white pl-13 pr-24 text-body text-ink shadow-soft outline-none placeholder:text-ink-subtle focus-visible:ring-2 focus-visible:ring-brand-500"
        />
        <button
          type="submit"
          className="absolute right-1.5 top-1/2 h-11 -translate-y-1/2 rounded-full bg-brand-900 px-6 text-small font-semibold text-white transition-colors hover:bg-brand-800 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
        >
          Tìm
        </button>
      </Form>
      {quick && (
      <ul className="mt-4 flex flex-wrap items-center gap-2" aria-label="Tìm nhanh">
        {QUICK.map((q) => (
          <li key={q}>
            <Link
              href={`/phanbon/tim-kiem?q=${encodeURIComponent(q)}`}
              className="inline-flex h-8 items-center rounded-full bg-white/70 px-3 text-caption font-medium text-brand-800 transition-colors hover:bg-white"
            >
              {q}
            </Link>
          </li>
        ))}
      </ul>
      )}
    </div>
  );
}

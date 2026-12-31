import { telHref } from "@/lib/verticals";
import Link from "@/components/shared/link";
import { Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getFertilizerCategoryGroups } from "@/lib/categories/server";
import { cn } from "@/lib/utils";

const linkCls = (on: boolean) =>
  cn(
    "flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-body transition-colors",
    on ? "bg-white font-semibold text-brand-900 shadow-soft" : "text-ink-muted hover:bg-white/70 hover:text-brand-900"
  );

/** Product count, shown ONLY next to the open category (it is the `total` of the page already loaded). */
const Count = ({ on, n }: { on: boolean; n?: number }) => (on && n !== undefined ? <span className="text-caption tabular-nums text-ink-subtle">{n}</span> : null);

/**
 * `query` = current label/sort params ("?nhan=…"), kept when switching category.
 * `activeCount` = number of products of the open listing (backend `total` of its page, label filter included):
 * no other count is shown, so the page never has to read every product just to count them.
 */
export async function CategorySidebar({ active, activeCount, phone, query = "" }: { active?: string; activeCount?: number; phone: string; query?: string }) {
  const categoryGroups = await getFertilizerCategoryGroups();
  return (
    <aside className="space-y-6 lg:sticky lg:top-28">
      <nav aria-label="Danh mục sản phẩm" className="rounded-lg bg-surface p-4">
        <Link href={`/phanbon/san-pham${query}`} aria-current={!active ? "page" : undefined} className={linkCls(!active)}>
          Tất cả sản phẩm <Count on={!active} n={activeCount} />
        </Link>
        {categoryGroups.map((g) => (
          <div key={g.slug} className="mt-5">
            <Link
              href={`/phanbon/danh-muc/${g.slug}${query}`}
              aria-current={active === g.slug ? "page" : undefined}
              className={cn(linkCls(active === g.slug), "font-semibold text-brand-900")}
            >
              {g.name} <Count on={active === g.slug} n={activeCount} />
            </Link>
            <ul className="mt-1 space-y-0.5 pl-3">
              {g.children.map((c) => (
                <li key={c.slug}>
                  <Link href={`/phanbon/danh-muc/${c.slug}${query}`} aria-current={active === c.slug ? "page" : undefined} className={linkCls(active === c.slug)}>
                    {c.name} <Count on={active === c.slug} n={activeCount} />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="rounded-lg bg-brand-900 p-6 text-white">
        <p className="text-title font-semibold">Chưa chắc nên chọn loại nào?</p>
        <p className="mt-2 text-small leading-relaxed text-white/70">Kỹ thuật viên tư vấn miễn phí theo loại cây, tuổi cây và tình trạng đất của vườn bạn.</p>
        <Button asChild variant="sun" className="mt-5 w-full">
          <a href={telHref(phone)}>
            <Phone /> {phone}
          </a>
        </Button>
      </div>
    </aside>
  );
}

/** Horizontal category chips for small screens (sidebar is shown on lg+). */
export async function CategoryChips({ active, query = "" }: { active?: string; query?: string }) {
  const categoryGroups = await getFertilizerCategoryGroups();
  const items = [{ slug: "", name: "Tất cả" }, ...categoryGroups.flatMap((g) => [g, ...g.children])];
  return (
    <nav aria-label="Danh mục sản phẩm" className="-mx-4 mb-8 overflow-x-auto px-4 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:hidden [&::-webkit-scrollbar]:hidden">
      <ul className="flex w-max gap-2">
        {items.map((c) => {
          const on = (active ?? "") === c.slug;
          return (
            <li key={c.slug || "all"}>
              <Link
                href={c.slug ? `/phanbon/danh-muc/${c.slug}${query}` : `/phanbon/san-pham${query}`}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "inline-flex h-9 items-center rounded-full px-4 text-small font-medium whitespace-nowrap transition-colors",
                  on ? "bg-brand-800 text-white" : "bg-surface text-ink hover:bg-surface-strong"
                )}
              >
                {c.name}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

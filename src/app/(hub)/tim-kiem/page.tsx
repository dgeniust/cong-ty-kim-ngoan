import type { Metadata } from "next";
import Link from "@/components/shared/link";
import { ArrowRight } from "lucide-react";
import { HubNewsCard } from "@/components/hub/hub-news-card";
import { ProductFlag } from "@/components/shared/product-flag";
import { SmartImage } from "@/components/shared/smart-image";
import { SearchForm } from "@/components/shared/search/search-form";
import { searchCatalogProducts, searchFertilizerProducts, searchNewsItems } from "@/lib/search/server";
import { cleanQuery } from "@/lib/search/text";
import { getSettings } from "@/lib/settings/server";
import { SECTOR_DOT, type VerticalId } from "@/lib/verticals";
import { cn } from "@/lib/utils";

/**
 * /tim-kiem?q=… — search across the three sites (hub header search, "Xem tất cả kết quả").
 * Backend search only: products `GET /api/v1/products?name=…` per site and news `GET /api/v1/news?title=…`,
 * all in parallel (lib/search/server.ts). Each site shows a few products with a link to its own full results.
 */
type SP = Promise<{ q?: string | string[] }>;

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const q = cleanQuery((await searchParams).q);
  return { title: q ? `Tìm kiếm “${q}”` : "Tìm kiếm", robots: { index: false, follow: true } };
}

const PER_SITE = 6;
type Row = { key: string; name: string; href: string; image?: string; meta?: string; flag?: string };

export default async function HubSearch({ searchParams }: { searchParams: SP }) {
  const q = cleanQuery((await searchParams).q);
  const { VERTICALS } = await getSettings();
  const [pb, lx, st, news] = q
    ? await Promise.all([searchFertilizerProducts(q, 1, PER_SITE), searchCatalogProducts("lopxe", q), searchCatalogProducts("satthep", q), searchNewsItems(q)])
    : [null, null, null, null];

  const groups: { site: VerticalId; total: number; approximate: boolean; rows: Row[]; more: string }[] = q
    ? [
        {
          site: "phanbon",
          total: pb!.total,
          approximate: pb!.approximate,
          more: `/phanbon/tim-kiem?q=${encodeURIComponent(q)}&loai=san-pham`,
          rows: pb!.items.map((p) => ({ key: p.slug, name: p.name, href: `/phanbon/san-pham/${p.slug}`, image: p.images[0], meta: p.categoryName, flag: p.flag })),
        },
        ...(["lopxe", "satthep"] as const).map((site) => {
          const r = site === "lopxe" ? lx! : st!;
          return {
            site,
            total: r.items.length,
            approximate: r.approximate,
            more: `/${site}/san-pham?q=${encodeURIComponent(q)}`,
            rows: r.items.slice(0, PER_SITE).map((p) => ({ key: p.slug, name: p.name, href: `/${site}/san-pham/${p.slug}`, image: p.images?.[0], meta: p.categoryName, flag: p.flag })),
          };
        }),
      ]
    : [];
  const total = groups.reduce((n, g) => n + g.total, 0) + (news?.items.length ?? 0);

  return (
    <div className="mx-auto min-h-[70svh] max-w-[1400px] px-4 py-12 sm:px-6 md:py-20 lg:px-10">
      <p className="text-small text-hub-ink-soft">Tìm kiếm</p>
      <h1 className="text-h1 mt-2 font-semibold text-hub-ink">Tìm trong cả ba ngành hàng</h1>
      <SearchForm action="/tim-kiem" q={q} placeholder="Tìm phân bón, lốp xe, sắt thép, bài viết…" className="mt-8" />

      {q && (
        <p className="mt-6 text-small text-hub-ink-soft" aria-live="polite">
          Tìm thấy <b className="text-hub-ink">{total}</b> kết quả cho <b className="text-hub-ink">“{q}”</b>
        </p>
      )}

      {groups.map(
        (g) =>
          g.rows.length > 0 && (
            <section key={g.site} aria-labelledby={`kq-${g.site}`} className="mt-12">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h2 id={`kq-${g.site}`} className="inline-flex items-center gap-2 text-h4 font-semibold text-hub-ink">
                  <span aria-hidden className={cn("size-2.5 rounded-full", SECTOR_DOT[g.site])} /> {VERTICALS[g.site].name}
                  <span className="text-body font-normal text-hub-ink-soft">({g.total}{g.approximate ? ", gần đúng" : ""})</span>
                </h2>
                {g.total > g.rows.length && (
                  <Link href={g.more} className="inline-flex items-center gap-1 text-small font-semibold text-hub-blue hover:underline">
                    Xem tất cả <ArrowRight className="size-4" aria-hidden />
                  </Link>
                )}
              </div>
              <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {g.rows.map((r) => (
                  <li key={r.key}>
                    <Link href={r.href} className="flex items-center gap-4 rounded-xl border border-hub-line bg-hub-paper p-3 transition-colors hover:border-hub-ink/25">
                      <span className="relative size-16 shrink-0 overflow-hidden rounded-lg bg-white">
                        <SmartImage src={r.image} alt="" fill sizes="64px" className="object-contain p-1" />
                      </span>
                      <span className="min-w-0">
                        <ProductFlag flag={r.flag} size="sm" />
                        <span className="mt-0.5 block truncate text-body font-semibold text-hub-ink">{r.name}</span>
                        {r.meta && <span className="block truncate text-caption text-hub-ink-soft">{r.meta}</span>}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ),
      )}

      {news && news.items.length > 0 && (
        <section aria-labelledby="kq-tin" className="mt-14">
          <h2 id="kq-tin" className="text-h4 font-semibold text-hub-ink">
            Bài viết <span className="text-body font-normal text-hub-ink-soft">({news.items.length}{news.approximate ? ", gần đúng" : ""})</span>
          </h2>
          <div className="mt-5 grid gap-x-6 gap-y-10 md:grid-cols-2 lg:grid-cols-3">
            {news.items.slice(0, 9).map((n) => (
              <HubNewsCard key={n.href} item={n} />
            ))}
          </div>
          {news.items.length > 9 && (
            <Link href={`/tin-tuc?q=${encodeURIComponent(q)}`} className="mt-6 inline-flex items-center gap-1 text-small font-semibold text-hub-blue hover:underline">
              Xem tất cả bài viết <ArrowRight className="size-4" aria-hidden />
            </Link>
          )}
        </section>
      )}

      {q && total === 0 && (
        <div className="mt-12 rounded-2xl border border-dashed border-hub-line px-6 py-16 text-center">
          <p className="text-title font-semibold text-hub-ink">Không tìm thấy kết quả</p>
          <p className="mx-auto mt-2 max-w-md text-small text-hub-ink-soft">Thử từ khoá ngắn hơn hoặc gõ có dấu, ví dụ “phân bón”, “lốp”, “thép hộp”.</p>
        </div>
      )}
    </div>
  );
}

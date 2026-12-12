import type { Metadata } from "next";
import Link from "@/components/shared/link";
import { HubNewsCard } from "@/components/hub/hub-news-card";
import { Reveal } from "@/components/shared/reveal";
import { getNews } from "@/lib/data/news";
import { searchNewsItems } from "@/lib/search/server";
import { cleanQuery } from "@/lib/search/text";
import { SearchForm } from "@/components/shared/search/search-form";
import { type VerticalId } from "@/lib/verticals";
import { getSettings } from "@/lib/settings/server";
import { cn } from "@/lib/utils";
import { socialMeta } from "@/lib/seo";
import { siteNameFor } from "@/lib/site-name";
import { BrandText } from "@/components/shared/brand-text";

const TITLE = "Tin tức";
const DESCRIPTION = "Tin tức, kiến thức về phân bón, lốp xe ô tô và tôn sắt thép từ Công ty TNHH Kim Ngoan.";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: TITLE,
    description: DESCRIPTION,
    ...socialMeta({ title: TITLE, description: DESCRIPTION, path: "/tin-tuc", siteName: await siteNameFor("hub") }),
  };
}

export default async function HubNews({ searchParams }: { searchParams: Promise<{ nganh?: string; q?: string }> }) {
  const { VERTICALS, VERTICAL_LIST } = await getSettings();
  const sp = await searchParams;
  const site = sp.nganh && sp.nganh in VERTICALS ? (sp.nganh as VerticalId) : undefined;
  // ?q= → backend title search over every site (or the chosen one): GET /api/v1/news?title=…
  const q = cleanQuery(sp.q);
  const found = q ? await searchNewsItems(q, site) : null;
  const news = found ? found.items : await getNews({ site });
  const chips = [{ id: undefined, label: "Tất cả" }, ...VERTICAL_LIST.map((v) => ({ id: v.id, label: v.short }))];

  return (
    // min-height = the loading skeleton's, so the footer does not jump when the list streams in (CLS)
    <div className="mx-auto min-h-[100svh] max-w-[1400px] px-4 py-12 sm:px-6 md:py-20 lg:px-10">
      <p className="text-small text-hub-ink-soft">Tin tức</p>
      <h1 className="text-h1 animate-rise mt-2 font-semibold text-hub-ink">Mới nhất từ <BrandText text="Kim Ngoan" /></h1>
      <nav aria-label="Lọc theo lĩnh vực" className="mt-8 flex flex-wrap gap-2">
        {chips.map((c) => (
          <Link
            key={c.label}
            href={`/tin-tuc${c.id || q ? `?${new URLSearchParams({ ...(c.id ? { nganh: c.id } : {}), ...(q ? { q } : {}) })}` : ""}`}
            aria-current={site === c.id ? "true" : undefined}
            className={cn("inline-flex h-9 items-center rounded-lg px-4 text-small font-medium transition-colors duration-200", site === c.id ? "bg-hub-blue-tint text-hub-blue" : "border border-hub-line bg-hub-paper text-hub-ink/70 hover:text-hub-ink")}
          >
            {c.label}
          </Link>
        ))}
      </nav>
      <SearchForm action="/tin-tuc" q={q} keep={{ nganh: site }} placeholder="Tìm tin theo tiêu đề…" label="Tìm tin tức" className="mt-6" />
      {found && (
        <p className="mt-6 text-small text-hub-ink-soft" aria-live="polite">
          {found.approximate ? "Kết quả gần đúng (bỏ qua dấu) cho" : `${found.items.length} tin có tiêu đề chứa`} <b className="text-hub-ink">“{q}”</b>
        </p>
      )}
      {news.length ? (
        <div className="mt-12 grid gap-x-6 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
          {news.map((n, i) => (
            <Reveal key={n.href} delay={(i % 3) * 70}><HubNewsCard item={n} headingLevel="h2" /></Reveal>
          ))}
        </div>
      ) : (
        <div className="mt-12 rounded-2xl border border-dashed border-hub-line px-6 py-16 text-center">
          <p className="text-title font-semibold text-hub-ink">{found ? "Không có tin phù hợp" : site ? "Lĩnh vực này chưa có tin" : "Chưa có tin tức"}</p>
          <p className="mx-auto mt-2 max-w-md text-small text-hub-ink-soft">Tin mới sẽ sớm được đăng. Bạn có thể xem sản phẩm hoặc liên hệ Kim Ngoan để được tư vấn.</p>
          {site && (
            <Link href="/tin-tuc" className="mt-6 inline-flex h-10 items-center rounded-lg bg-hub-blue px-4 text-small font-medium text-white hover:bg-hub-blue-hover">
              Xem tất cả tin
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

import { metaDescription, socialMeta } from "@/lib/seo";
import type { Metadata } from "next";
import { VNewsCard } from "@/components/verticals/v-news-card";
import { VPageHead } from "@/components/verticals/v-page-head";

import { Reveal } from "@/components/shared/reveal";
import { getNews } from "@/lib/data/news";
import { searchNewsItems } from "@/lib/search/server";
import { cleanQuery } from "@/lib/search/text";
import { SearchForm } from "@/components/shared/search/search-form";
import { resolveSite } from "@/lib/site-params";
import { isCatalogSite } from "@/lib/verticals";
import { getSettings } from "@/lib/settings/server";
import { Container } from "@/components/shared/container";
import { siteNameFor } from "@/lib/site-name";
import { getWebContent } from "@/lib/common/server";

// Unknown sites 404 at routing time (see `[site]/page.tsx`).
export const dynamicParams = false;

type Params = Promise<{ site: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { VERTICALS } = await getSettings();
  const { site } = await params;
  if (!isCatalogSite(site)) return {};
  const v = VERTICALS[site];
  const title = `Tin tức & kiến thức ${v.short.toLowerCase()}`;
  const description = metaDescription([`Bài viết, kinh nghiệm chọn mua và sử dụng ${v.name.toLowerCase()} từ đội ngũ Kim Ngoan`, v.description]);
  return { title, description, ...socialMeta({ title, description, path: `${v.base}/tin-tuc`, siteName: await siteNameFor(site) }) };
}

export default async function NewsList({ params, searchParams }: { params: Params; searchParams: Promise<{ q?: string }> }) {
  const { site, vertical } = await resolveSite((await params).site);
  // ?q= → backend title search (GET /api/v1/news?title=…&site_type=…)
  const q = cleanQuery((await searchParams).q);
  const found = q ? await searchNewsItems(q, site) : null;
  const [first, ...rest] = found ? found.items : await getNews({ site });
  return (
    <>
      <VPageHead vertical={vertical} image={(await getWebContent("web.pages.heads"))[site]["tin-tuc"]} crumbs={[{ label: "Tin tức" }]} title="Tin tức & kiến thức" lead={`Kinh nghiệm chọn mua, sử dụng và bảo quản ${vertical.name.toLowerCase()}.`} />
      <Container className="py-12 md:py-20">
        <SearchForm action={`${vertical.base}/tin-tuc`} q={q} placeholder="Tìm bài viết theo tiêu đề…" label="Tìm bài viết" className="mb-10" />
        {found && (
          <p className="mb-8 text-v-mute" aria-live="polite">
            {found.approximate ? "Kết quả gần đúng (bỏ qua dấu) cho" : `${found.items.length} bài viết có tiêu đề chứa`} <b className="text-v-fg">“{q}”</b>
          </p>
        )}
        {first ? (
          <>
            <Reveal><VNewsCard item={first} large={!found} headingLevel="h2" /></Reveal>
            <div className="mt-16 grid gap-x-5 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
              {rest.map((n, i) => (
                <Reveal key={n.slug} delay={(i % 3) * 70}><VNewsCard item={n} headingLevel="h2" /></Reveal>
              ))}
            </div>
          </>
        ) : (
          <p className="text-v-mute">{found ? "Không có bài viết phù hợp. Thử từ khoá ngắn hơn hoặc có dấu." : "Chưa có bài viết."}</p>
        )}
      </Container>
    </>
  );
}

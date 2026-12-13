import { isHiddenHref } from "@/constants/hidden-pages";
import Link from "@/components/shared/link";
import { Container } from "@/components/shared/container";
import { articleSections } from "@/constants/article-sections";
import { getFertilizerArticles } from "@/lib/articles/server";
import { searchArticles } from "@/lib/search/server";
import { cleanQuery } from "@/lib/search/text";
import { SearchForm } from "@/components/shared/search/search-form";
import type { Article, ArticleSection } from "@/types/phanbon";
import { cn } from "@/lib/utils";
import { ArticleCard } from "./article-card";
import { EmptyState } from "./empty-state";
import { PageHero } from "./page-hero";
import { Pagination } from "./pagination";
import { localPage, readPage } from "@/lib/pagination/core";
import { getWebContent } from "@/lib/common/server";

const PER_PAGE = 7; // 1 featured + 6

/**
 * Article list of the fertilizer site. News ("tin-tuc") has a search box: `?q=` is searched by the backend
 * (`GET /api/v1/news?title=…`, one page at a time – lib/search/server.ts).
 */
export async function ArticleListPage({ section, page: pageParam, q: rawQ }: { section: ArticleSection; page?: string; q?: string }) {
  const meta = articleSections[section];
  const q = section === "tin-tuc" ? cleanQuery(rawQ) : "";
  const wanted = readPage(pageParam);
  const found = q ? await searchArticles("phanbon", q, wanted, PER_PAGE, "tin-tuc") : null;
  // search: backend page; section list: TEMPORARY in-memory page (same envelope, lib/pagination/core.ts)
  const { items, page, pages: totalPages } = found ? { ...found, items: found.items as Article[] } : localPage(await getFertilizerArticles(section), wanted, PER_PAGE);
  const [first, ...rest] = items;

  return (
    <>
      <PageHero title={meta.title} description={meta.description} crumbs={[{ label: meta.title }]} image={(await getWebContent("web.pages.heads")).phanbon[section]}>
        <nav aria-label="Chuyên mục" className="mt-8 flex flex-wrap gap-2">
          {(Object.keys(articleSections) as ArticleSection[]).filter((s) => !isHiddenHref(`/phanbon/${s}`)).map((s) => (
            <Link
              key={s}
              href={`/phanbon/${s}`}
              aria-current={s === section ? "page" : undefined}
              className={cn(
                "inline-flex h-9 items-center rounded-full px-4 text-small font-medium transition-colors",
                s === section ? "bg-brand-800 text-white" : "bg-white text-ink hover:text-brand-900 hover:shadow-soft"
              )}
            >
              {articleSections[s].title}
            </Link>
          ))}
        </nav>
        {section === "tin-tuc" && <SearchForm action="/phanbon/tin-tuc" q={q} placeholder="Tìm bài viết theo tiêu đề…" label="Tìm bài viết" className="mt-6" />}
      </PageHero>

      <Container className="py-14 md:py-20">
        {found && (
          <p className="mb-8 text-body text-ink-muted" aria-live="polite">
            {found.approximate ? "Kết quả gần đúng (bỏ qua dấu) cho" : `${found.total} bài viết có tiêu đề chứa`} <b className="text-brand-900">“{q}”</b>
          </p>
        )}
        {first ? (
          <div className="grid gap-x-6 gap-y-14 md:grid-cols-2 lg:grid-cols-3">
            <ArticleCard article={first} featured={page === 1 && !found} headingLevel="h2" />
            {rest.map((a) => (
              <ArticleCard key={a.slug} article={a} headingLevel="h2" />
            ))}
          </div>
        ) : (
          found ? (
            <EmptyState title="Không có bài viết phù hợp" description="Thử từ khoá ngắn hơn hoặc có dấu, ví dụ “cà phê”, “sầu riêng”." />
          ) : (
            <EmptyState title="Chuyên mục chưa có bài viết" description="Bài viết mới sẽ sớm được đăng. Trong lúc chờ, bạn có thể xem các chuyên mục khác." />
          )
        )}
        <Pagination page={page} totalPages={totalPages} basePath={`/phanbon/${section}`} params={{ q: q || undefined }} />
      </Container>
    </>
  );
}

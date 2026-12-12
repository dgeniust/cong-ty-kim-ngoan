import type { Metadata } from "next";
import Form from "next/form";
import Link from "@/components/shared/link";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Container } from "@/components/shared/container";
import { ArticleCard } from "@/components/phanbon/catalog/article-card";
import { EmptyState } from "@/components/phanbon/catalog/empty-state";
import { PageHero } from "@/components/phanbon/catalog/page-hero";
import { Pagination } from "@/components/phanbon/catalog/pagination";
import { ProductCard } from "@/components/phanbon/catalog/product-card";
import { ARTICLE_PAGE_SIZE, PRODUCT_PAGE_SIZE, searchArticles, searchFertilizerProducts } from "@/lib/search/server";
import { cleanQuery, SEARCH_MAX_LENGTH } from "@/lib/search/text";
import type { Article } from "@/types/phanbon";
import { cn } from "@/lib/utils";

/**
 * /phanbon/tim-kiem?q=…&loai=tat-ca|san-pham|bai-viet&page=n
 * Results come from the BACKEND search (lib/search/server.ts): only the shown page is requested, both lists in
 * parallel. "Tất cả" shows a preview of each list with a link to its own tab (which is paginated).
 */
type SP = Promise<{ q?: string | string[]; loai?: string; page?: string }>;

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const q = cleanQuery((await searchParams).q);
  return { title: q ? `Tìm kiếm “${q}”` : "Tìm kiếm", robots: { index: false, follow: true } };
}

const TABS = [
  { value: "tat-ca", label: "Tất cả" },
  { value: "san-pham", label: "Sản phẩm" },
  { value: "bai-viet", label: "Bài viết" },
] as const;
type Tab = (typeof TABS)[number]["value"];

const SUGGESTIONS = ["NPK", "phân hữu cơ", "sầu riêng", "cà phê", "vi sinh"];
/** "Tất cả" tab: how many of each kind are previewed. */
const PREVIEW = { products: 8, articles: 6 };

export default async function SearchPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const query = cleanQuery(sp.q);
  const loai: Tab = TABS.some((t) => t.value === sp.loai) ? (sp.loai as Tab) : "tat-ca";
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1);
  const all = loai === "tat-ca";
  // both lists are always asked for (tab counts); the inactive one only for its first, smallest page
  const [products, articles] = query
    ? await Promise.all([
        searchFertilizerProducts(query, loai === "san-pham" ? page : 1, loai === "san-pham" ? PRODUCT_PAGE_SIZE : PREVIEW.products),
        searchArticles("phanbon", query, loai === "bai-viet" ? page : 1, loai === "bai-viet" ? ARTICLE_PAGE_SIZE : PREVIEW.articles),
      ])
    : [null, null];
  const counts = { "tat-ca": (products?.total ?? 0) + (articles?.total ?? 0), "san-pham": products?.total ?? 0, "bai-viet": articles?.total ?? 0 };
  const showProducts = loai !== "bai-viet" && !!products?.items.length;
  const showArticles = loai !== "san-pham" && !!articles?.items.length;
  const approximate = (showProducts && products?.approximate) || (showArticles && articles?.approximate);
  const tabHref = (t: Tab) => `/phanbon/tim-kiem?q=${encodeURIComponent(query)}&loai=${t}`;

  return (
    <>
      <PageHero
        title="Tìm kiếm"
        description={query ? undefined : "Nhập tên sản phẩm, loại cây trồng hoặc chủ đề bạn quan tâm."}
        crumbs={[{ label: "Tìm kiếm" }]}
      />
      <Container className="-mt-7 pb-20 md:pb-28">
        {/* next/form: client-side navigation on submit (no full reload); loading.tsx shows at once */}
        <Form action="/phanbon/tim-kiem" role="search" className="relative max-w-2xl">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-muted" aria-hidden />
          <Input
            name="q"
            type="search"
            defaultValue={query}
            maxLength={SEARCH_MAX_LENGTH}
            enterKeyHint="search"
            placeholder="Tìm sản phẩm, bài viết…"
            aria-label="Từ khoá tìm kiếm"
            className="h-13 rounded-full border-transparent bg-white pl-12 pr-32 text-body shadow-soft hover:border-transparent"
          />
          <Button type="submit" variant="sun" className="absolute right-2 top-1/2 -translate-y-1/2">
            Tìm kiếm
          </Button>
        </Form>

        {!query ? (
          <div className="mt-10">
            <p className="text-body text-ink-muted">Bà con hay tìm</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <Link key={s} href={`/phanbon/tim-kiem?q=${encodeURIComponent(s)}`} className="inline-flex h-9 items-center rounded-full bg-surface px-4 text-small font-medium text-ink transition-colors hover:bg-surface-strong hover:text-brand-900">
                  {s}
                </Link>
              ))}
            </div>
          </div>
        ) : (
          <>
            <div className="mt-10 flex flex-wrap items-center justify-between gap-4">
              <p className="text-body text-ink-muted" aria-live="polite">
                Tìm thấy <span className="font-semibold text-brand-900">{counts["tat-ca"]}</span> kết quả cho{" "}
                <span className="font-semibold text-brand-700">“{query}”</span>
                {approximate && <span className="block text-small">Không có tên khớp chính xác – đây là kết quả gần đúng (bỏ qua dấu tiếng Việt).</span>}
              </p>
              <nav aria-label="Lọc kết quả" className="flex gap-1 rounded-full bg-surface p-1">
                {TABS.map((t) => (
                  <Link
                    key={t.value}
                    href={tabHref(t.value)}
                    aria-current={loai === t.value ? "page" : undefined}
                    className={cn(
                      "inline-flex h-9 items-center rounded-full px-4 text-small font-medium transition-colors",
                      loai === t.value ? "bg-white text-brand-900 shadow-soft" : "text-ink-muted hover:text-brand-900"
                    )}
                  >
                    {t.label} <span className="tabular-nums">({counts[t.value]})</span>
                  </Link>
                ))}
              </nav>
            </div>

            {!showProducts && !showArticles && (
              <div className="mt-8">
                <EmptyState
                  title="Chưa có kết quả cho từ khoá này"
                  description="Thử từ khoá ngắn hơn hoặc tên cây trồng, ví dụ “NPK”, “cà phê”. Bạn cũng có thể gọi để được tư vấn trực tiếp."
                >
                  <Button asChild variant="sun">
                    <Link href="/phanbon/san-pham">Xem tất cả sản phẩm</Link>
                  </Button>
                </EmptyState>
              </div>
            )}

            {showProducts && (
              <section className="mt-10">
                <h2 className="text-h4 mb-6 font-semibold text-brand-900">Sản phẩm ({counts["san-pham"]})</h2>
                <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 sm:gap-y-12 lg:grid-cols-4">
                  {products!.items.map((p) => (
                    <ProductCard key={p.slug} product={p} />
                  ))}
                </div>
                {all && counts["san-pham"] > products!.items.length && <MoreLink href={tabHref("san-pham")}>Xem tất cả {counts["san-pham"]} sản phẩm</MoreLink>}
                {!all && <Pagination page={products!.page} totalPages={products!.pages} basePath="/phanbon/tim-kiem" params={{ q: query, loai }} />}
              </section>
            )}

            {showArticles && (
              <section className="mt-16">
                <h2 className="text-h4 mb-6 font-semibold text-brand-900">Bài viết ({counts["bai-viet"]})</h2>
                <div className="grid gap-x-6 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
                  {articles!.items.map((a) => (
                    <ArticleCard key={a.slug} article={a as Article} />
                  ))}
                </div>
                {all && counts["bai-viet"] > articles!.items.length && <MoreLink href={tabHref("bai-viet")}>Xem tất cả {counts["bai-viet"]} bài viết</MoreLink>}
                {!all && <Pagination page={articles!.page} totalPages={articles!.pages} basePath="/phanbon/tim-kiem" params={{ q: query, loai }} />}
              </section>
            )}
          </>
        )}
      </Container>
    </>
  );
}

function MoreLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <div className="mt-8">
      <Link href={href} className="inline-flex h-10 items-center rounded-full bg-surface px-5 text-small font-semibold text-brand-900 transition-colors hover:bg-surface-strong">
        {children} →
      </Link>
    </div>
  );
}

import { telHref } from "@/lib/verticals";
import Link from "@/components/shared/link";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/shared/container";
import { JsonLd } from "@/components/shared/json-ld";
import { getContent } from "@/lib/content/store";
import { getFertilizerCategories } from "@/lib/categories/server";
import { getFlagOptions } from "@/lib/products/server";
import { pageProducts } from "@/lib/products/paging.server";
import { PER_PAGE, readPage } from "@/lib/pagination/core";
import { fetchCategoryChildren, toFertilizerProduct } from "@/lib/backend/catalog.server";
import { filterParams, isFiltered, parseProductFilter } from "@/lib/products/filters";
import { ProductToolbar } from "@/components/shared/product-toolbar";

/** `?a=b` from params (empty → ""). */
const qs = (p: Record<string, string>) => (Object.keys(p).length ? `?${new URLSearchParams(p)}` : "");
import { absoluteUrl } from "@/lib/site";
import type { Crumb } from "./breadcrumbs";
import { CategoryChips, CategorySidebar } from "./category-sidebar";
import { EmptyState } from "./empty-state";
import { PageHero } from "./page-hero";
import { Pagination } from "./pagination";
import { ProductCard } from "./product-card";
import { getWebContent } from "@/lib/common/server";
import { SearchForm } from "@/components/shared/search/search-form";


type Props = {
  title: string;
  description?: React.ReactNode;
  crumbs: Crumb[];
  basePath: string;
  categorySlug?: string;
  searchParams: ListingSearchParams;
};

/** URL params of a fertilizer listing: page + filters (lib/products/filters.ts). */
export type ListingSearchParams = { page?: string; nhan?: string; "sap-xep"?: string; "thu-tu"?: string };

export async function ProductListing({ title, description, crumbs, basePath, categorySlug, searchParams }: Props) {
  const filter = parseProductFilter(searchParams);
  // One page from the backend (label, sort, category sub-tree – lib/products/paging.server.ts); categories, sub-categories
  // and the label catalog from one tree request + GET /api/v1/product-flags. No request reads every product:
  // the sidebar count is the `total` of this page.
  const [result, categories, flags, children] = await Promise.all([
    // one page (PER_PAGE.catalog = 12), published only
    pageProducts("phanbon", { filter, category: categorySlug, page: readPage(searchParams.page), perPage: PER_PAGE.catalog }, toFertilizerProduct),
    getFertilizerCategories(),
    getFlagOptions("phanbon"),
    categorySlug ? fetchCategoryChildren("phanbon", categorySlug) : Promise.resolve([]),
  ]);
  const { site } = await getContent();
  const { items, page, pages: totalPages, total } = result;
  const listPath = categorySlug ? `/phanbon/danh-muc/${categorySlug}` : "/phanbon/san-pham";
  const filtering = isFiltered(filter);

  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: title,
    itemListElement: items.map((p, i) => ({
      "@type": "ListItem",
      position: (page - 1) * result.per_page + i + 1,
      url: absoluteUrl(`/phanbon/san-pham/${p.slug}`),
      name: p.name,
    })),
  };

  return (
    <>
      <JsonLd data={itemList} />
      <PageHero title={title} description={description} crumbs={crumbs} image={(await getWebContent("web.pages.heads")).phanbon[categorySlug ? "danh-muc" : "san-pham"]}>
        {/* search by name → backend search results page (tab "Sản phẩm") */}
        <SearchForm action="/phanbon/tim-kiem" keep={{ loai: "san-pham" }} placeholder="Tìm sản phẩm theo tên…" label="Tìm sản phẩm" className="mt-6" />
      </PageHero>
      {/* wider than the default container so the sidebar sits further left and the grid fits 4 cards per row (client request) */}
      <Container className="grid max-w-[1440px] gap-12 py-12 md:py-16 lg:grid-cols-[240px_1fr] lg:gap-8 xl:gap-10">
        <div className="hidden lg:block">
          <CategorySidebar active={categorySlug} activeCount={total} phone={site.phone} query={qs(filterParams(filter))} />
        </div>
        <div className="min-w-0">
          <CategoryChips active={categorySlug} query={qs(filterParams(filter))} />
          {children.length > 0 && (
            <nav aria-label="Danh mục con" className="mb-6 flex flex-wrap items-center gap-2">
              <span className="text-small text-ink-muted">Danh mục con:</span>
              {children.map((c) => (
                <Link key={c.slug} href={`/phanbon/danh-muc/${c.slug}${qs(filterParams(filter))}`} className="inline-flex h-8 items-center rounded-full border border-brand-900/15 px-3 text-small font-medium text-brand-900 transition-colors hover:bg-surface">
                  {c.name}
                </Link>
              ))}
            </nav>
          )}
          <ProductToolbar
            tone="phanbon"
            total={total}
            range={result}
            flags={flags}
            filter={filter}
            clearHref="/phanbon/san-pham"
            active={categorySlug ? [{ label: `Danh mục: ${categories.find((c) => c.slug === categorySlug)?.name ?? categorySlug}`, href: `/phanbon/san-pham${qs(filterParams(filter))}` }] : []}
          />
          {items.length ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-5 sm:gap-y-12 md:grid-cols-3 xl:grid-cols-4">
              {items.map((p, i) => (
                <ProductCard key={p.slug} product={p} headingLevel="h2" priority={i < 4} />
              ))}
            </div>
          ) : filtering ? (
            <EmptyState title="Không có sản phẩm khớp bộ lọc" description="Thử bỏ nhãn đang chọn hoặc đổi danh mục.">
              <Button asChild>
                <Link href={listPath}>Bỏ bộ lọc</Link>
              </Button>
            </EmptyState>
          ) : (
            <EmptyState title="Danh mục đang được cập nhật" description="Sản phẩm sẽ sớm có mặt. Bạn có thể xem các danh mục khác hoặc gọi để được tư vấn sản phẩm thay thế.">
              <Button asChild>
                <Link href="/phanbon/san-pham">Xem tất cả sản phẩm</Link>
              </Button>
              <Button asChild variant="outline">
                <a href={telHref(site.phone)}>Gọi {site.phone}</a>
              </Button>
            </EmptyState>
          )}
          <Pagination page={page} totalPages={totalPages} basePath={basePath} params={filterParams(filter)} />
        </div>
      </Container>
    </>
  );
}

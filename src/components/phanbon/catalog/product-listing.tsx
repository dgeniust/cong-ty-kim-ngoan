import { telHref } from "@/lib/verticals";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/shared/container";
import { JsonLd } from "@/components/shared/json-ld";
import { getContent } from "@/lib/content/store";
import { getFertilizerCategories } from "@/lib/categories/server";
import type { Category } from "@/types/phanbon";
import { getFertilizerProducts } from "@/lib/products/server";
import type { Product } from "@/types/phanbon";
import { absoluteUrl } from "@/lib/site";
import type { Crumb } from "./breadcrumbs";
import { CategoryChips, CategorySidebar } from "./category-sidebar";
import { EmptyState } from "./empty-state";
import { PageHero } from "./page-hero";
import { Pagination, paginate } from "./pagination";
import { ProductCard } from "./product-card";
import { SortSelect } from "./sort-select";
import { getWebContent } from "@/lib/common/server";
import { SearchForm } from "@/components/shared/search/search-form";

const PER_PAGE = 12; // 3 full rows of 4 on desktop

function sortProducts(items: Product[], sort: string) {
  const list = [...items];
  switch (sort) {
    case "moi-nhat":
      return list.sort((a, b) => Number(!!b.isNew) - Number(!!a.isNew));
    case "ten-az":
      return list.sort((a, b) => a.name.localeCompare(b.name, "vi"));
    case "ten-za":
      return list.sort((a, b) => b.name.localeCompare(a.name, "vi"));
    default:
      return list.sort((a, b) => Number(!!b.featured) - Number(!!a.featured));
  }
}

/** A slug plus ALL its descendants: the backend filters by the exact category only (doc §1.6), so a group lists its sub-categories' products here. */
function scopeOf(categories: Category[], slug: string): string[] {
  const out = [slug];
  for (let i = 0; i < out.length; i++) for (const c of categories) if (c.parent === out[i] && !out.includes(c.slug)) out.push(c.slug);
  return out;
}

function countByCategory(products: Product[], categories: Category[]) {
  const counts: Record<string, number> = { __all: products.length };
  for (const c of categories) {
    const scope = scopeOf(categories, c.slug);
    counts[c.slug] = products.filter((p) => scope.includes(p.categorySlug)).length;
  }
  return counts;
}

type Props = {
  title: string;
  description?: React.ReactNode;
  crumbs: Crumb[];
  basePath: string;
  categorySlug?: string;
  searchParams: { page?: string; "sap-xep"?: string };
};

export async function ProductListing({ title, description, crumbs, basePath, categorySlug, searchParams }: Props) {
  const [products, categories] = await Promise.all([getFertilizerProducts(), getFertilizerCategories()]);
  const { site } = await getContent();
  const sort = searchParams["sap-xep"] ?? "noi-bat";
  const scope = categorySlug ? scopeOf(categories, categorySlug) : null;
  const filtered = sortProducts(scope ? products.filter((p) => scope.includes(p.categorySlug)) : products, sort);
  const { items, page, totalPages } = paginate(filtered, Number(searchParams.page) || 1, PER_PAGE);

  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: title,
    itemListElement: items.map((p, i) => ({
      "@type": "ListItem",
      position: (page - 1) * PER_PAGE + i + 1,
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
          <CategorySidebar active={categorySlug} counts={countByCategory(products, categories)} phone={site.phone} />
        </div>
        <div className="min-w-0">
          <CategoryChips active={categorySlug} />
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <p className="text-body text-ink-muted" aria-live="polite">
              <span className="font-semibold text-brand-900">{filtered.length}</span> sản phẩm
            </p>
            <SortSelect value={sort} />
          </div>
          {items.length ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-5 sm:gap-y-12 md:grid-cols-3 xl:grid-cols-4">
              {items.map((p, i) => (
                <ProductCard key={p.slug} product={p} headingLevel="h2" priority={i < 4} />
              ))}
            </div>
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
          <Pagination page={page} totalPages={totalPages} basePath={basePath} params={{ "sap-xep": searchParams["sap-xep"] }} />
        </div>
      </Container>
    </>
  );
}

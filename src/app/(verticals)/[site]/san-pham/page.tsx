import { fitTitle, metaDescription, socialMeta } from "@/lib/seo";
import type { Metadata } from "next";
import Form from "next/form";
import { cleanQuery, SEARCH_MAX_LENGTH } from "@/lib/search/text";
import Link from "next/link";
import { Search } from "lucide-react";
import { VPageHead } from "@/components/verticals/v-page-head";
import { VProductCard } from "@/components/verticals/v-product-card";

import { Reveal } from "@/components/shared/reveal";
import { getBrands, getCategories, getCategory, findProducts } from "@/lib/data/catalog";
import { resolveSite } from "@/lib/site-params";
import { isCatalogSite, sectorPhones } from "@/lib/verticals";
import { getSettings } from "@/lib/settings/server";
import { cn } from "@/lib/utils";
import { Container } from "@/components/shared/container";
import { siteNameFor } from "@/lib/site-name";
import { getWebContent } from "@/lib/common/server";

type Props = { params: Promise<{ site: string }>; searchParams: Promise<{ nhom?: string; hang?: string; q?: string }> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { VERTICALS, COMPANY } = await getSettings();
  const { site } = await params;
  if (!isCatalogSite(site)) return {};
  const v = VERTICALS[site];
  const { nhom, hang } = await searchParams;
  const cat = nhom ? await getCategory(site, nhom) : undefined;
  const title = [cat?.name ?? `Sản phẩm ${v.name.toLowerCase()}`, hang].filter(Boolean).join(" ");
  const description = metaDescription([cat?.description ?? v.description, `${cat?.name ?? v.name} chính hãng tại Kim Ngoan – ${COMPANY.area}`, "Báo giá nhanh, tư vấn miễn phí, giao tận nơi"]);
  return {
    title: fitTitle(title, `${v.name} Kim Ngoan`),
    description,
    // A category filter gets its own canonical; a brand filter folds into its category page to avoid duplicate content.
    ...socialMeta({ title, description, path: cat ? `${v.base}/san-pham?nhom=${cat.slug}` : `${v.base}/san-pham`, siteName: await siteNameFor(site) }),
  };
}

function FilterLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? "true" : undefined}
      className={cn(
        "flex items-center gap-3 rounded-lg px-3.5 py-2 text-body transition-colors duration-200",
        active ? "bg-v-tint font-medium text-v-on-tint" : "text-v-mute hover:bg-v-raise hover:text-v-fg",
      )}
    >
      {children}
    </Link>
  );
}

export default async function ProductListing({ params, searchParams }: Props) {
  const { site, vertical } = await resolveSite((await params).site);
  const { nhom, hang, q: rawQ } = await searchParams;
  const q = cleanQuery(rawQ) || undefined;
  const categories = await getCategories(site);
  const brands = await getBrands(site);
  const category = nhom ? await getCategory(site, nhom) : undefined;
  const brand = hang && brands.includes(hang) ? hang : undefined;
  // q → searched by the backend (GET /api/v1/products?name=…), category tree + brand filtered here
  const { items, approximate } = await findProducts(site, { category: category?.slug, brand, q });
  const base = `${vertical.base}/san-pham`;
  // filter links keep the current search text
  const url = (f: { nhom?: string; hang?: string }) => {
    const sp = new URLSearchParams();
    if (f.nhom) sp.set("nhom", f.nhom);
    if (f.hang) sp.set("hang", f.hang);
    if (q) sp.set("q", q);
    const s = sp.toString();
    return s ? `${base}?${s}` : base;
  };

  return (
    <>
      <VPageHead
        vertical={vertical}
        image={(await getWebContent("web.pages.heads"))[site]["san-pham"]}
        crumbs={category ? [{ label: "Sản phẩm", href: base }, { label: category.name }] : [{ label: "Sản phẩm" }]}
        title={category?.name ?? "Tất cả sản phẩm"}
        lead={category ? undefined /* TODO(BE): category.description */ : vertical.description}
      >
        {/* next/form: client-side navigation on submit (no full reload), loading UI prefetched */}
        <Form id="tim-kiem" action={base} role="search" className="mt-7 flex max-w-xl scroll-mt-28 gap-2">
          {category && <input type="hidden" name="nhom" value={category.slug} />}
          {brand && <input type="hidden" name="hang" value={brand} />}
          <label htmlFor="q" className="sr-only">Tìm sản phẩm</label>
          <div className="relative flex-1">
            <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-v-mute" />
            <input
              id="q"
              name="q"
              type="search"
              defaultValue={q ?? ""}
              maxLength={SEARCH_MAX_LENGTH}
              enterKeyHint="search"
              placeholder={site === "lopxe" ? "Tìm cỡ lốp hoặc hãng, VD: 205/55R16" : "Tìm quy cách hoặc hãng, VD: D16, Hòa Phát"}
              className="h-11 w-full rounded-lg border border-v-line bg-v-card pl-10 pr-3 text-body text-v-fg outline-none placeholder:text-v-mute/70 focus:border-v-accent focus:shadow-[0_0_0_3px_var(--v-tint)]"
            />
          </div>
          <button type="submit" className="h-11 rounded-lg bg-v-accent px-5 text-body font-medium text-v-on-accent transition-colors duration-200 hover:bg-v-accent-hover">
            Tìm
          </button>
        </Form>
      </VPageHead>
      {/* wider than the default container so the filters sit further left and the grid fits 4 cards per row (client request, same as /phanbon/san-pham) */}
      <Container className="grid max-w-[1440px] gap-10 py-12 md:py-16 lg:grid-cols-[230px_1fr] lg:gap-8 xl:gap-10">
        {/* Filters: product group + brand (per the client's sketch) */}
        <aside aria-label="Bộ lọc sản phẩm" className="min-w-0 lg:sticky lg:top-28 lg:self-start">
          <p className="mb-2 px-3.5 text-caption font-medium text-v-mute">Nhóm sản phẩm</p>
          <ul className="flex gap-1 overflow-x-auto pb-2 [scrollbar-width:none] lg:block lg:space-y-0.5 lg:pb-0 [&::-webkit-scrollbar]:hidden [&_a]:whitespace-nowrap lg:[&_a]:whitespace-normal">
            <li><FilterLink href={url({ hang: brand })} active={!category}>Tất cả</FilterLink></li>
            {categories.map((c) => (
              <li key={c.slug}><FilterLink href={url({ nhom: c.slug, hang: brand })} active={category?.slug === c.slug}>{c.name}</FilterLink></li>
            ))}
          </ul>
          {/* Brand filter only when there is something to choose (the backend has no brand field yet – TODO(BE)) */}
          {brands.length > 0 && (
            <>
              <p className="mb-2 mt-6 px-3.5 text-caption font-medium text-v-mute lg:mt-9">Thương hiệu</p>
              <ul className="flex gap-1 overflow-x-auto pb-2 [scrollbar-width:none] lg:block lg:space-y-0.5 lg:pb-0 [&::-webkit-scrollbar]:hidden [&_a]:whitespace-nowrap lg:[&_a]:whitespace-normal">
                <li><FilterLink href={url({ nhom: category?.slug })} active={!brand}>Tất cả</FilterLink></li>
                {brands.map((b) => (
                  <li key={b}><FilterLink href={url({ nhom: category?.slug, hang: b })} active={brand === b}>{b}</FilterLink></li>
                ))}
              </ul>
            </>
          )}
        </aside>

        <div className="min-w-0">
          <p className="mb-6 text-small text-v-mute" role="status">
            <span className="font-semibold text-v-fg">{items.length}</span> sản phẩm{brand ? ` · ${brand}` : ""}{q ? ` · ${approximate && items.length ? "gần đúng với" : "kết quả cho"} “${q}”` : ""}
          </p>
          {items.length ? (
            <div className="grid grid-cols-2 gap-x-3 gap-y-10 md:grid-cols-3 md:gap-x-5 xl:grid-cols-4">
              {items.map((p, i) => (
                <Reveal key={p.slug} delay={(i % 4) * 60}>
                  <VProductCard product={p} headingLevel="h2" />
                </Reveal>
              ))}
            </div>
          ) : (
            <div className="rounded-xl bg-v-raise px-8 py-16 text-center">
              <p className="v-display text-h3 text-v-fg">Chưa có sản phẩm phù hợp</p>
              <p className="mt-3 text-v-mute">Thử bỏ bớt bộ lọc, hoặc gọi {sectorPhones(vertical).join(" / ")} để được báo giá theo quy cách riêng.</p>
              <Link href={base} className="mt-6 inline-flex h-11 items-center rounded-lg bg-v-accent px-5 text-body font-medium text-v-on-accent">Xoá bộ lọc</Link>
            </div>
          )}
        </div>
      </Container>
    </>
  );
}

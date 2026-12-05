"use client";

import { useMemo } from "react";
import type { Crumb } from "@/components/phanbon/catalog/breadcrumbs";
import { buildProductDetailContext } from "@/components/shared/product-detail/context";
import type { ProductDetailCopy } from "@/constants/product-detail";
import type { VerticalId } from "@/lib/verticals";
import { pickSuggestions } from "@/lib/product-suggestions";
import type { Settings } from "@/lib/settings/server";
import type { CatalogProduct } from "@/types/catalog";
import type { Product } from "@/types/phanbon";
import type { AdminProduct, AdminSite } from "./product-manager";
import type { ProductPreviewMessage } from "./product-preview-frame";
import { DevicePreview, type PreviewDevice } from "./preview/live-preview";

/** Data the editor needs to draw a product page that is NOT stored in the form (from the admin page). */
export type ProductPreviewData = {
  settings: Settings;
  /** Every category of the site, with its parent slug (breadcrumbs, suggestions). */
  categories: { slug: string; name: string; parent?: string }[];
  /** Product-page copy (common key "web.product.detail"), so the preview shows the saved wording. */
  productDetail?: Record<VerticalId, ProductDetailCopy>;
};

/** Placeholders so an empty new product still shows the page layout. */
const EMPTY = { name: "Tên sản phẩm", short: "Mô tả ngắn sẽ hiện ở đây – 1–2 câu giới thiệu sản phẩm.", slug: "san-pham-moi" };

const toFertilizer = (p: AdminProduct): Product => ({
  slug: p.slug || EMPTY.slug,
  name: p.name.trim() || EMPTY.name,
  categorySlug: p.categorySlug,
  shortDescription: p.shortDescription.trim() || EMPTY.short,
  images: p.images ?? [],
  description: p.description,
  sku: p.sku,
  packing: p.packing ?? [],
  origin: p.origin ?? "",
  ingredients: p.ingredients ?? [],
  uses: p.uses ?? [],
  usage: p.usage ?? [],
  crops: p.crops ?? [],
  flag: p.flag?.trim() || undefined,
  featured: p.featured,
  isNew: p.isNew,
});

const toCatalog = (site: "lopxe" | "satthep", p: AdminProduct): CatalogProduct => ({
  site,
  slug: p.slug || EMPTY.slug,
  name: p.name.trim() || EMPTY.name,
  categorySlug: p.categorySlug,
  shortDescription: p.shortDescription.trim() || EMPTY.short,
  images: p.images?.length ? p.images : undefined,
  description: p.description,
  sku: p.sku,
  brand: p.brand ?? "",
  keySpec: p.keySpec ?? "",
  specs: p.specs ?? [],
  highlights: p.highlights ?? [],
  art: p.art ?? (site === "lopxe" ? "tyre" : "rebar"),
  flag: p.flag?.trim() || undefined,
  featured: p.featured,
  isNew: p.isNew,
});

/**
 * The form being edited → the message drawn by the preview frame.
 *
 * Input: the site, the draft (form state), the other products of the site (for the suggestions row; the
 * product being edited is excluded by its ORIGINAL slug so renaming it does not suggest itself) and the
 * page data. Output: the same props the public page passes to PbProductDetailView / VProductDetailView.
 */
export function buildProductPreviewMessage(site: AdminSite, draft: AdminProduct, originalSlug: string | null, others: AdminProduct[], data: ProductPreviewData): ProductPreviewMessage {
  const category = data.categories.find((c) => c.slug === draft.categorySlug);
  const parentOf = (slug: string) => data.categories.find((c) => c.slug === slug)?.parent;
  const rest = others.filter((o) => o.slug !== originalSlug && o.slug !== draft.slug);

  if (site === "phanbon") {
    const product = toFertilizer(draft);
    const parent = category?.parent ? data.categories.find((c) => c.slug === category.parent) : undefined;
    const crumbs: Crumb[] = [{ label: "Sản phẩm", href: "/phanbon/san-pham" }];
    if (parent) crumbs.push({ label: parent.name, href: `/phanbon/danh-muc/${parent.slug}` });
    if (category) crumbs.push({ label: category.name, href: `/phanbon/danh-muc/${category.slug}` });
    crumbs.push({ label: product.name });
    return {
      type: "kn-product-preview",
      site,
      product,
      category,
      crumbs,
      ctx: buildProductDetailContext(data.settings, site, product, data.productDetail),
      related: pickSuggestions(rest.map(toFertilizer), product, parentOf),
    };
  }
  const product = toCatalog(site, draft);
  return {
    type: "kn-product-preview",
    site,
    vertical: data.settings.VERTICALS[site],
    product,
    category: category ? { slug: category.slug, name: category.name } : undefined,
    ctx: buildProductDetailContext(data.settings, site, product, data.productDetail),
    related: pickSuggestions(
      rest.map((o) => toCatalog(site, o)),
      product,
      parentOf,
    ),
  };
}

/** Live preview pane of the product editor: the real product page at desktop or phone width. */
export function ProductPreviewPane({ site, draft, originalSlug, others, data, device, focus }: { site: AdminSite; draft: AdminProduct; originalSlug: string | null; others: AdminProduct[]; data: ProductPreviewData; device: PreviewDevice; focus?: { anchor: string; at: number } | null }) {
  const message = useMemo(() => buildProductPreviewMessage(site, draft, originalSlug, others, data), [site, draft, originalSlug, others, data]);
  // `at` makes every focus a new message, so clicking the same field again scrolls again
  const extra = useMemo(() => (focus ? { type: "kn-product-focus", anchor: focus.anchor, at: focus.at } : undefined), [focus]);
  return (
    <DevicePreview
      src="/admin/xem-truoc/san-pham"
      title="Xem trước trang sản phẩm"
      message={message}
      extra={extra}
      device={device}
      caption="Xem trước – trang sản phẩm hiển thị đúng như trên website (chưa lưu)"
    />
  );
}

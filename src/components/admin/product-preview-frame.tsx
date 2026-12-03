"use client";

import { PbProductDetailView } from "@/components/phanbon/catalog/pb-product-detail-view";
import type { Crumb } from "@/components/phanbon/catalog/breadcrumbs";
import type { ProductDetailContext } from "@/components/shared/product-detail/context";
import { VProductDetailView } from "@/components/verticals/v-product-detail-view";
import { sanitizeRichTextClient } from "@/lib/rich-text/sanitize.client";
import type { Vertical } from "@/lib/verticals";
import type { CatalogProduct } from "@/types/catalog";
import type { Product } from "@/types/phanbon";
import { usePreviewData } from "./preview/live-preview";

/** Message posted by the product editor to /admin/xem-truoc/san-pham (see components/admin/preview). */
export type ProductPreviewMessage =
  | {
      type: "kn-product-preview";
      site: "phanbon";
      product: Product;
      category?: { slug: string; name: string; parent?: string };
      crumbs: Crumb[];
      ctx: ProductDetailContext;
      related: Product[];
    }
  | {
      type: "kn-product-preview";
      site: "lopxe" | "satthep";
      vertical: Vertical;
      product: CatalogProduct;
      category?: { slug: string; name: string };
      ctx: ProductDetailContext;
      related: CatalogProduct[];
    };

/**
 * Inside the preview iframe: draws the product being edited with the SAME view components as the public
 * product pages (PbProductDetailView / VProductDetailView), in the site's theme. The long description is
 * sanitized in the browser with the same allowlist as the server. Links are inert so the frame stays on
 * the preview. When the editor reports the field being edited (`kn-product-focus`), the frame scrolls to the
 * matching block (`data-preview-anchor`) and flashes it, or back to the top for the fields shown there.
 */
export function ProductPreviewFrame() {
  const data = usePreviewData<ProductPreviewMessage>("kn-product-preview", (m) => {
    const msg = m as { type?: string; anchor?: string } | undefined;
    if (msg?.type !== "kn-product-focus") return;
    if (msg.anchor === "top" || !msg.anchor) return window.scrollTo({ top: 0, behavior: "smooth" });
    const el = document.querySelector<HTMLElement>(`[data-preview-anchor="${CSS.escape(msg.anchor)}"]`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    el.animate([{ outline: "3px solid rgb(35 131 226 / 0.55)", outlineOffset: "6px" }, { outline: "3px solid rgb(35 131 226 / 0)", outlineOffset: "6px" }], { duration: 1400, easing: "ease-out" });
  });
  if (!data) return <p className="grid min-h-screen place-items-center text-sm text-neutral-500">Đang tải bản xem trước…</p>;
  const descriptionHtml = sanitizeRichTextClient(data.product.description);

  return (
    <div onClickCapture={(e) => (e.target as HTMLElement).closest("a") && e.preventDefault()}>
      {data.site === "phanbon" ? (
        <div className="theme-pb">
          <PbProductDetailView product={data.product} category={data.category} crumbs={data.crumbs} descriptionHtml={descriptionHtml} ctx={data.ctx} related={data.related} />
        </div>
      ) : (
        <div className={`theme-${data.site} min-h-screen bg-v-bg text-v-fg`}>
          <VProductDetailView vertical={data.vertical} product={data.product} category={data.category} descriptionHtml={descriptionHtml} ctx={data.ctx} related={data.related} />
        </div>
      )}
    </div>
  );
}

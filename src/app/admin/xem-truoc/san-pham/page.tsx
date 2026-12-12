import type { Metadata } from "next";
import { ProductPreviewFrame } from "@/components/admin/product-preview-frame";

export const metadata: Metadata = { title: { absolute: "Xem trước sản phẩm · Kim Ngoan" }, robots: { index: false, follow: false } };

/**
 * Admin-only page shown inside the product editor's preview iframe (the admin sign-in gate in the browser protects it).
 * It renders nothing on its own: the editor posts the product being edited and the frame draws it with the
 * same components as the public product pages, at a real viewport width (desktop or phone).
 */
export default function ProductPreviewPage() {
  return <ProductPreviewFrame />;
}

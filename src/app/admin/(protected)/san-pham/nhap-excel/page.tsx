import type { Metadata } from "next";
import { ProductImport } from "@/components/admin/product-import";

export const metadata: Metadata = { title: "Nhập sản phẩm từ Excel" };

/** Admin → Sản phẩm → "Nhập từ Excel": bulk create products as drafts (see lib/admin/product-import.ts). */
export default async function ProductImportPage({ searchParams }: { searchParams: Promise<{ nganh?: string }> }) {
  const { nganh } = await searchParams;
  const back = nganh === "lopxe" || nganh === "satthep" ? nganh : "phanbon";
  return <ProductImport back={back} />;
}

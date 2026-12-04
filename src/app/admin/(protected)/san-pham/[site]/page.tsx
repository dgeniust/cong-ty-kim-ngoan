import { notFound } from "next/navigation";
import { ProductManager, type AdminProduct, type AdminSite } from "@/components/admin/product-manager";
import { getBrands, getCategories } from "@/lib/data/catalog";
import { getFertilizerCategories } from "@/lib/categories/server";
import { getCatalogProducts, getFertilizerProducts } from "@/lib/products/server";
import { getSettings } from "@/lib/settings/server";
import { getWebContent } from "@/lib/common/server";

export const dynamic = "force-dynamic";

const SITES: AdminSite[] = ["phanbon", "lopxe", "satthep"];

export default async function ProductsAdminPage({ params }: { params: Promise<{ site: string }> }) {
  const { site } = await params;
  const productDetail = await getWebContent("web.product.detail");
  if (!SITES.includes(site as AdminSite)) notFound();
  const s = site as AdminSite;

  if (s === "phanbon") {
    // Categories come from the backend when enabled (only those can be assigned to a backend product).
    const [products, fertilizerCategories, settings] = await Promise.all([getFertilizerProducts() as Promise<AdminProduct[]>, getFertilizerCategories(), getSettings()]);
    // only leaf categories (with a parent) can be assigned; parent groups prefix the name for easier picking
    const parents = new Map(fertilizerCategories.filter((c) => !c.parent).map((c) => [c.slug, c.name]));
    const used = new Set(products.map((p) => p.categorySlug));
    const categories = fertilizerCategories
      .filter((c) => c.parent || used.has(c.slug) || !fertilizerCategories.some((x) => x.parent === c.slug))
      .map((c) => ({ slug: c.slug, name: c.parent ? `${parents.get(c.parent) ?? ""} › ${c.name}` : c.name }));
    const preview = { settings, productDetail, categories: fertilizerCategories.map(({ slug, name, parent }) => ({ slug, name, parent })) };
    return <ProductManager site={s} products={products} categories={categories} brands={[]} preview={preview} />;
  }

  const [products, brands, categories, settings] = await Promise.all([getCatalogProducts(s), getBrands(s), getCategories(s), getSettings()]);
  const preview = { settings, productDetail, categories: categories.map(({ slug, name, parent }) => ({ slug, name, parent })) };
  return <ProductManager site={s} products={products as AdminProduct[]} categories={categories.map(({ slug, name }) => ({ slug, name }))} brands={brands} preview={preview} />;
}

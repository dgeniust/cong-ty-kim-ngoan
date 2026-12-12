import { ProductListSkeleton } from "@/components/shared/skeletons";

/**
 * Category pages are dynamic (?page, filters): without this boundary a click showed nothing until the server
 * answered (measured on kimngoan.com: 0.66–0.74 s). Same layout as the product list (sidebar + grid).
 */
export default function Loading() {
  return <ProductListSkeleton sidebar />;
}

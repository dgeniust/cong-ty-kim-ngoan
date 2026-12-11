"use client";

import { useAdminProductTotals } from "@/hooks/use-admin-products";
import type { AdminSite } from "./product-manager";

/** "N sản phẩm" of one site from the admin API (drafts included); "…" while loading. */
export function AdminProductTotal({ site }: { site: AdminSite }) {
  const n = useAdminProductTotals()[site];
  return <>{n ?? "…"} sản phẩm</>;
}

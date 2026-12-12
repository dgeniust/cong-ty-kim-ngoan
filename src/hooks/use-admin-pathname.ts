"use client";

import { usePathname } from "next/navigation";

/** `/san-pham/phanbon` (admin.kimngoan.com, served without the prefix – lib/host-routing.ts) → `/admin/san-pham/phanbon`. */
export const toAdminPath = (path: string) => (path === "/admin" || path.startsWith("/admin/") ? path : `/admin${path === "/" ? "" : path}`);

/**
 * Current admin path, always with the `/admin` prefix – the same value on kimngoan.com/admin/… (development,
 * previews) and on admin.kimngoan.com/… where the URL has no prefix. Use it instead of `usePathname()` in the admin
 * to compare against `/admin/…` hrefs (active menu item, guide steps).
 */
export function useAdminPathname() {
  return toAdminPath(usePathname() ?? "/");
}

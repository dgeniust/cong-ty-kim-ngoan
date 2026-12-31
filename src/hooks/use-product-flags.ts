"use client";

/**
 * Label catalog of one site for the admin (PRODUCT_FLAG_FRONTEND_INTEGRATION.md): list for the product form's
 * picker and the list filter, plus create / rename / delete.
 * After a write: the catalog is reloaded and the admin product lists too (a rename/delete changes the label
 * shown on products); the public pages are refreshed by the browser transport (writes to
 * /admin/product-flags refresh the `products` tag – lib/api/browser-transport.ts).
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { browserApi } from "@/lib/api/browser";
import { isApiError } from "@/lib/api/errors";
import type { ProductFlagCatalogItem, SiteType } from "@/types/api";
import { queryKeys } from "./query-keys";

/** `GET /api/v1/product-flags?site_type=` (never the website cache), sorted by name. */
export function useProductFlags(siteType: SiteType) {
  return useQuery({
    queryKey: queryKeys.productFlags.list(siteType),
    queryFn: async ({ signal }) => (await browserApi.productFlags.list(siteType, signal, { fresh: true })).items.sort((a, b) => a.name.localeCompare(b.name, "vi")),
    staleTime: 60_000,
  });
}

function useAfterFlagWrite(siteType: SiteType, { products }: { products: boolean }) {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: queryKeys.productFlags.list(siteType) }),
      // rename / delete: every product list shows the new name / no label
      products ? qc.invalidateQueries({ queryKey: queryKeys.products.all }) : Promise.resolve(),
    ]);
}

/** `POST /api/v1/admin/product-flags`. */
export function useCreateProductFlag(siteType: SiteType) {
  const after = useAfterFlagWrite(siteType, { products: false });
  return useMutation({
    meta: { silent: true },
    mutationFn: (name: string) => browserApi.productFlags.create({ name: name.trim(), site_type: siteType }),
    onSuccess: after,
  });
}

/** `PUT /api/v1/admin/product-flags/{id}` (rename; id and site kept). */
export function useRenameProductFlag(siteType: SiteType) {
  const after = useAfterFlagWrite(siteType, { products: true });
  return useMutation({
    meta: { silent: true },
    mutationFn: ({ id, name }: { id: number; name: string }) => browserApi.productFlags.rename(id, { name: name.trim() }),
    onSuccess: after,
  });
}

/** `DELETE /api/v1/admin/product-flags/{id}` – the label is removed from every product (404 = already gone). */
export function useDeleteProductFlag(siteType: SiteType) {
  const qc = useQueryClient();
  const after = useAfterFlagWrite(siteType, { products: true });
  return useMutation({
    meta: { silent: true },
    mutationFn: async (id: number) => {
      try {
        await browserApi.productFlags.remove(id);
      } catch (e) {
        if (!(isApiError(e) && e.status === 404)) throw e; // already deleted elsewhere = done
      }
    },
    onMutate: async (id) => {
      const key = queryKeys.productFlags.list(siteType);
      await qc.cancelQueries({ queryKey: key });
      const snapshot = qc.getQueryData<ProductFlagCatalogItem[]>(key);
      qc.setQueryData<ProductFlagCatalogItem[]>(key, (old) => old?.filter((f) => f.id !== id));
      return { snapshot };
    },
    onError: (_e, _id, ctx) => {
      if (ctx?.snapshot) qc.setQueryData(queryKeys.productFlags.list(siteType), ctx.snapshot);
    },
    onSettled: after,
  });
}

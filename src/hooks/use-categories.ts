"use client";

/**
 * Category queries & mutations for the admin UI (browser → backend directly).
 * After every mutation: categories AND products caches are invalidated (product payloads embed
 * `category`), and the public pages were refreshed by the browser transport (lib/api/browser-transport.ts).
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { browserApi } from "@/lib/api/browser";
import type { Category, CategoryWriteRequest, SiteType } from "@/types/api";
import { queryKeys } from "./query-keys";

/** `GET /api/v1/categories?site_type=` — flat list (sorted by id). */
export function useCategories(siteType?: SiteType) {
  return useQuery({
    queryKey: queryKeys.categories.list(siteType),
    queryFn: ({ signal }) => browserApi.categories.list({ site_type: siteType }, signal),
    staleTime: 60_000,
  });
}

/** `GET /api/v1/categories?tree=true&site_type=` — roots with recursive children. */
export function useCategoryTree(siteType?: SiteType) {
  return useQuery({
    queryKey: queryKeys.categories.tree(siteType),
    queryFn: ({ signal }) => browserApi.categories.tree({ site_type: siteType }, signal),
    staleTime: 60_000,
  });
}

function useInvalidateCatalog() {
  const qc = useQueryClient();
  return () =>
    Promise.all([qc.invalidateQueries({ queryKey: queryKeys.categories.all }), qc.invalidateQueries({ queryKey: queryKeys.products.all })]);
}

/** `POST /api/v1/admin/categories`. */
export function useCreateCategory() {
  const invalidate = useInvalidateCatalog();
  return useMutation({
    meta: { silent: true }, mutationFn: (body: CategoryWriteRequest) => browserApi.categories.create(body), onSuccess: invalidate });
}

/** `PUT /api/v1/admin/categories/{id}`. */
export function useUpdateCategory() {
  const invalidate = useInvalidateCatalog();
  return useMutation({
    meta: { silent: true },
    mutationFn: ({ id, body }: { id: number; body: CategoryWriteRequest }) => browserApi.categories.update(id, body),
    onSuccess: invalidate,
  });
}

/**
 * `DELETE /api/v1/admin/categories/{id}` with optimistic removal from every cached flat list.
 * Rolled back on error (e.g. 409 `CATEGORY_HAS_DEPENDENTS`).
 */
export function useDeleteCategory() {
  const qc = useQueryClient();
  const invalidate = useInvalidateCatalog();
  return useMutation({
    mutationFn: (id: number) => browserApi.categories.remove(id),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: queryKeys.categories.all });
      const snapshot = qc.getQueriesData<Category[]>({ queryKey: ["categories", "list"] });
      qc.setQueriesData<Category[]>({ queryKey: ["categories", "list"] }, (old) => old?.filter((c) => c.id !== id));
      return { snapshot };
    },
    onError: (_error, _id, ctx) => ctx?.snapshot.forEach(([key, data]) => qc.setQueryData(key, data)),
    onSettled: invalidate,
  });
}

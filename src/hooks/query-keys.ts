/**
 * Centralized React Query keys. Hierarchical so `invalidateQueries({ queryKey: queryKeys.products.all })`
 * refreshes every product list + detail after a mutation.
 */
import type { AdminProductListQuery, ContactMessageListQuery, NewsListQuery, ProductListQuery, SiteType } from "@/types/api";

export type SlugKind = "categories" | "products" | "news";

export const queryKeys = {
  categories: {
    all: ["categories"] as const,
    list: (siteType?: SiteType) => ["categories", "list", siteType ?? "all"] as const,
    tree: (siteType?: SiteType) => ["categories", "tree", siteType ?? "all"] as const,
  },
  products: {
    all: ["products"] as const,
    lists: ["products", "list"] as const,
    list: (query: ProductListQuery) => ["products", "list", query] as const,
    admin: (id: number) => ["products", "admin", id] as const,
    /** Admin lists (GET /admin/products, drafts included) – invalidate after every product write. */
    adminLists: ["products", "admin-list"] as const,
    adminList: (query: AdminProductListQuery) => ["products", "admin-list", query] as const,
    adminCount: (siteType: SiteType, published?: boolean) => ["products", "admin-list", "count", siteType, published ?? "all"] as const,
    adminIndex: (siteType: SiteType) => ["products", "admin-list", "index", siteType] as const,
  },
  /** Label catalog per site (GET /api/v1/product-flags?site_type=). */
  productFlags: {
    all: ["product-flags"] as const,
    list: (siteType: SiteType) => ["product-flags", siteType] as const,
  },
  news: {
    all: ["news"] as const,
    adminLists: ["news", "admin-list"] as const,
    adminList: (query: NewsListQuery) => ["news", "admin-list", query] as const,
    admin: (id: number) => ["news", "admin", id] as const,
  },
  contact: {
    all: ["contact"] as const,
    lists: ["contact", "list"] as const,
    list: (query: ContactMessageListQuery) => ["contact", "list", query] as const,
    detail: (id: number) => ["contact", "detail", id] as const,
    unread: ["contact", "unread"] as const,
    /** Messages older than the retention period (privacy policy: deleted after 6 months). */
    expired: (cutoff: string) => ["contact", "expired", cutoff] as const,
  },
  common: {
    /** Version history of one website-content key (admin). */
    history: (key: string, page: number, version: number | null) => ["common", "history", key, page, version] as const,
  },
  auth: {
    loginHistory: ["auth", "login-history"] as const,
  },
  slugCheck: (kind: SlugKind, slug: string) => ["slug-check", kind, slug] as const,
};

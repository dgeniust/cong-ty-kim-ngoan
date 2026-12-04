/**
 * Allowlist of backend operations the browser may reach through the BFF.
 *
 * Anything not listed is rejected with 404 before touching the backend. Token-bearing
 * endpoints (`/admin/auth/login`, `/admin/auth/refresh`) are deliberately absent: they are only
 * called server-side so raw JWTs never travel to the browser.
 */
import type { HttpMethod } from "./http";

export type BffResource = "categories" | "products" | "news" | "auth";

export interface BffRoute {
  method: HttpMethod;
  pattern: RegExp;
  /** Requires the admin session; the BFF injects `Authorization: Bearer <access>`. */
  admin: boolean;
  /** Resource whose public cache tags must be expired after a successful mutation. */
  resource?: BffResource;
}

const SLUG = "[^/]+";
const ID = "\\d+";

const r = (method: HttpMethod, path: string, admin: boolean, resource?: BffResource): BffRoute => ({
  method,
  pattern: new RegExp(`^${path}$`),
  admin,
  resource,
});

export const BFF_ROUTES: BffRoute[] = [
  // Public reads (no token attached)
  r("GET", "categories", false),
  r("GET", `categories/${SLUG}`, false),
  r("GET", `categories/${SLUG}/children`, false),
  r("GET", "products", false),
  r("GET", `products/${SLUG}`, false),
  r("GET", "news", false),
  r("GET", `news/${SLUG}`, false),

  // Admin auth (session required)
  r("POST", "admin/auth/change-password", true, "auth"),
  r("GET", "admin/auth/login-history", true),

  // Admin categories
  r("GET", "admin/categories/check-slug", true),
  r("POST", "admin/categories", true, "categories"),
  r("PUT", `admin/categories/${ID}`, true, "categories"),
  r("DELETE", `admin/categories/${ID}`, true, "categories"),

  // Admin products
  r("GET", "admin/products/check-slug", true),
  r("POST", "admin/products", true, "products"),
  r("GET", `admin/products/${ID}`, true),
  r("PUT", `admin/products/${ID}`, true, "products"),
  r("DELETE", `admin/products/${ID}`, true, "products"),

  // Admin news
  r("GET", "admin/news/check-slug", true),
  r("GET", "admin/news", true),
  r("POST", "admin/news", true, "news"),
  r("GET", `admin/news/${ID}`, true),
  r("PUT", `admin/news/${ID}`, true, "news"),
  r("DELETE", `admin/news/${ID}`, true, "news"),

  // Admin contact messages (the public POST goes through the Server Action, never the BFF)
  r("GET", "admin/contact-messages", true),
  r("GET", `admin/contact-messages/${ID}`, true),
  r("PATCH", `admin/contact-messages/${ID}`, true),
  r("DELETE", `admin/contact-messages/${ID}`, true),
];

/** Find the allowlisted route for `method` + `path` (path relative to `/api/v1/`, already encoded). */
export function matchBffRoute(method: string, path: string): BffRoute | null {
  // Reject traversal / empty segments outright.
  if (!path || path.split("/").some((s) => s === "" || s === "." || s === "..")) return null;
  return BFF_ROUTES.find((route) => route.method === method && route.pattern.test(path)) ?? null;
}

/** Hard cap for proxied bodies (backend default total limit: 52 000 000 bytes, §1.7) – configured in lib/env.ts. */
export { BFF_MAX_BODY_BYTES } from "@/lib/env";

/**
 * Backend origin resolution, shared by the server (lib/env.ts) and the build config (next.config.ts),
 * which inlines the same value into the browser bundle as NEXT_PUBLIC_API_ORIGIN.
 * It is a public URL (the browser calls it directly), never a secret.
 */

/** Production backend used when API_ORIGIN is not set (the project's only backend today). */
export const DEFAULT_API_ORIGIN = "https://backend-phanbon-production.up.railway.app";

/**
 * - unset / empty → DEFAULT_API_ORIGIN
 * - "off"         → "" (backend integration disabled)
 * Trailing slashes and an accidental `/api/v1` suffix are stripped (endpoints already include it).
 */
export function resolveApiOrigin(raw: string | undefined): string {
  const value = (raw ?? "").trim();
  if (value.toLowerCase() === "off") return "";
  return (value || DEFAULT_API_ORIGIN).replace(/\/+$/, "").replace(/\/api\/v1$/i, "");
}

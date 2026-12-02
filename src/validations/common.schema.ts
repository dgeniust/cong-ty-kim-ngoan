/**
 * Shared Zod building blocks mirroring backend constraints (FRONTEND_API_INTEGRATION.md §1.5, §6.3).
 * Payloads are validated BEFORE any network request is dispatched; the backend remains the
 * final authority (409/422 are still handled).
 */
import { z } from "zod";
import { SLUG_PATTERN } from "@/lib/api/constants";
import type { SiteType } from "@/types/api";

/** `site_type` ∈ {1,2,3}. Accepts numeric strings from <select>/FormData. */
export const siteTypeSchema = z.coerce
  .number({ message: "Chuyên trang không hợp lệ" })
  .int()
  .refine((v): v is SiteType => v === 1 || v === 2 || v === 3, "Chuyên trang không hợp lệ") as unknown as z.ZodType<SiteType>;

/**
 * Slug: lowercase ASCII a-z/0-9, single hyphens between parts, no leading/trailing hyphen.
 * The backend does NOT trim or lowercase, so neither do we — the user must fix the value.
 */
export const slugSchema = (max: number) =>
  z
    .string()
    .min(1, "Vui lòng nhập slug")
    .max(max, `Slug tối đa ${max} ký tự`)
    .regex(SLUG_PATTERN, "Slug chỉ gồm chữ thường a-z, số 0-9 và dấu - đơn giữa các phần (VD: phan-bon-npk)");

/** Positive integer id (path params, FK fields). */
export const idSchema = z.coerce.number().int().positive();

/** Required non-blank text with a max length (backend counts characters). */
export const requiredText = (label: string, max: number) =>
  z.string().refine((v) => v.trim().length > 0, `Vui lòng nhập ${label}`).pipe(z.string().max(max, `${label} tối đa ${max} ký tự`));

/**
 * Suggest a slug from a Vietnamese title: strip diacritics, đ→d, collapse separators.
 * Only a suggestion — the admin can edit it; the result always matches the slug pattern (or is empty).
 */
export function slugify(input: string, max = 180): string {
  return input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, max)
    .replace(/-+$/g, "");
}

/** Flatten Zod issues into `{ field: message }` for forms (first message per field). */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_form";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

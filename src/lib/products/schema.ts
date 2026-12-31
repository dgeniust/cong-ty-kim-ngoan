import { z } from "zod";
import { richTextTooLarge } from "@/lib/rich-text/format";

const text = z.string().trim();
const slug = text.min(1, "Vui lòng nhập đường dẫn").max(220, "Tối đa 220 ký tự").regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Chỉ gồm chữ thường không dấu, số và dấu gạch ngang");
const lines = z.array(text.min(1)).default([]);
/** Rich-text HTML from the editor (sanitized again on the server before it is sent to the backend). */
// text ≤ 100 000 characters, everything (images stored as text included) ≤ 480 000 – see lib/rich-text/format.ts
const richText = z
  .string()
  .default("")
  .superRefine((v, ctx) => {
    const tooLarge = richTextTooLarge(v);
    if (tooLarge) ctx.addIssue({ code: "custom", message: tooLarge });
  });
const pairs = z.array(z.object({ name: text.min(1, "Thiếu tên"), value: text.min(1, "Thiếu giá trị") })).default([]);
/** `blob:` = image picked in the admin, uploaded to the backend on save (lib/admin/pending-images.ts). */
const imagePath = text.refine((v) => v.startsWith("/") || /^https?:\/\//.test(v) || v.startsWith("blob:"), "Ảnh phải là /đường-dẫn hoặc https://");

/**
 * Fertilizer product (matches types/phanbon.ts → Product).
 * v1.1: only the backend fields are validated/required (name, slug, category, descriptions, images ≤ 10).
 * TODO(BE): the other fields are not stored by the backend yet; their inputs are commented out and they are
 * optional here so the admin form still submits.
 */
export const fertilizerProductSchema = z.object({
  slug,
  name: text.min(2, "Bắt buộc").max(200, "Tối đa 200 ký tự"),
  categorySlug: text.min(1, "Chọn danh mục"),
  shortDescription: text,
  images: z.array(imagePath).max(10, "Tối đa 10 ảnh"),
  sku: text.default(""),
  packing: lines,
  origin: text,
  ingredients: pairs,
  uses: lines,
  usage: lines,
  crops: lines,
  description: richText,
  /** Label id of the site's catalog (GET /api/v1/product-flags), `null` = no label. */
  flagId: z.number().int().positive().nullable().optional(),
  featured: z.boolean().optional(),
  isNew: z.boolean().optional(),
});

export const ART_KINDS = ["tyre", "tyre-at", "tyre-truck", "rebar", "ibeam", "pipe", "box", "roofing", "coil", "plate"] as const;

/** Tyre / steel product (matches types/catalog.ts → CatalogProduct). Same v1.1 rule as above. */
export const catalogProductSchema = z.object({
  site: z.enum(["lopxe", "satthep"]),
  slug,
  name: text.min(2, "Bắt buộc").max(200, "Tối đa 200 ký tự"),
  brand: text.default(""),
  categorySlug: text.min(1, "Chọn nhóm"),
  sku: text.default(""),
  shortDescription: text,
  keySpec: text.default(""),
  specs: pairs,
  highlights: lines,
  description: richText,
  art: z.enum(ART_KINDS).default("tyre"),
  images: z.array(imagePath).max(10, "Tối đa 10 ảnh").optional(),
  /** Label id of the site's catalog (GET /api/v1/product-flags), `null` = no label. */
  flagId: z.number().int().positive().nullable().optional(),
  featured: z.boolean().optional(),
  isNew: z.boolean().optional(),
});

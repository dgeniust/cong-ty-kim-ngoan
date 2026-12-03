/** Category write payload (FRONTEND_API_INTEGRATION.md §4 POST/PUT /api/v1/admin/categories). */
import { z } from "zod";
import { SLUG_MAX_LENGTH } from "@/lib/api/constants";
import { idSchema, requiredText, siteTypeSchema, slugSchema } from "./common.schema";

export const categoryFormSchema = z.object({
  site_type: siteTypeSchema,
  name: requiredText("tên danh mục", 160),
  slug: slugSchema(SLUG_MAX_LENGTH.category),
  /** `null` = root category. */
  parent_id: idSchema.nullable(),
});

export type CategoryFormValues = z.infer<typeof categoryFormSchema>;

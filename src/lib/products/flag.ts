/**
 * Reading the `flag` of a backend product (PRODUCT_FLAG_FRONTEND_INTEGRATION.md). Isomorphic and pure.
 *
 * Current contract: `flag: { id, name } | null`. During the backend's transition
 * (`PRODUCT_FLAG_LEGACY_RESPONSE=true`) `flag` is the label NAME as a string (`""` = none) and the id is in
 * `flag_id`. Both shapes are accepted here, so the website keeps working whichever way the backend is switched.
 */
import type { ProductFlagValue } from "@/types/api";

export interface FlagRef {
  /** Label id, `undefined` when there is no label (or a legacy payload without `flag_id`). */
  id?: number;
  /** Trimmed label name, `undefined` when there is no label. */
  name?: string;
}

/** `{ id, name }` of a product's label – never throws on an unexpected shape. */
export function flagOf(p: { flag?: ProductFlagValue; flag_id?: number | null }): FlagRef {
  const raw = p.flag;
  if (raw && typeof raw === "object") {
    const name = typeof raw.name === "string" ? raw.name.trim() : "";
    return name ? { id: typeof raw.id === "number" ? raw.id : undefined, name } : {};
  }
  const name = typeof raw === "string" ? raw.trim() : "";
  return name ? { id: typeof p.flag_id === "number" ? p.flag_id : undefined, name } : {};
}

/** Label name of a product, `undefined` when none. */
export const flagNameOf = (p: { flag?: ProductFlagValue; flag_id?: number | null }) => flagOf(p).name;

/** Case- and space-insensitive comparison key of a label name (URL `?nhan=` ↔ catalog name). */
export const flagKey = (name: string) => name.trim().replace(/\s+/g, " ").toLocaleLowerCase("vi");

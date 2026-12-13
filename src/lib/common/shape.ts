/**
 * Validation for website content stored as key/value in the backend (`/api/v1/common`).
 *
 * Most content groups have no hand-written schema: the DEFAULT value (in src/constants/…) is the
 * contract. `schemaFromDefault()` turns that default into a Zod schema of the same shape:
 *   string → string · number → finite number · boolean → boolean · object → same keys ·
 *   array → items shaped like the union of the default items (keys present in every default item are
 *   required, the others optional). Values that do not match are ignored (the default is used and a
 *   [ WARNING ] is logged), so a bad edit can never break a page.
 *
 * `mergeWithDefault()` keeps fields that were ADDED to the default after the value was saved
 * (objects are merged key by key; arrays and plain values are taken from the saved value).
 */
import { z, type ZodType } from "zod";

const isPlainObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Zod schema with the same shape as `sample` (see file header). */
export function schemaFromDefault(sample: unknown): ZodType {
  if (typeof sample === "string") return z.string().max(20_000);
  if (typeof sample === "number") return z.number().finite();
  if (typeof sample === "boolean") return z.boolean();
  if (sample === null || sample === undefined) return z.unknown();
  if (Array.isArray(sample)) return z.array(itemSchema(sample)).max(500);
  if (isPlainObject(sample)) {
    return z.object(Object.fromEntries(Object.entries(sample).map(([k, v]) => [k, schemaFromDefault(v)])));
  }
  return z.unknown();
}

/** Schema of one array item from all default items (union of keys; keys missing somewhere are optional). */
function itemSchema(items: unknown[]): ZodType {
  if (items.length === 0) return z.unknown();
  if (!items.every(isPlainObject)) return schemaFromDefault(items[0]);
  const keys = new Map<string, { sample: unknown; count: number }>();
  for (const it of items as Record<string, unknown>[]) {
    for (const [k, v] of Object.entries(it)) {
      const prev = keys.get(k);
      // prefer a non-empty sample (e.g. an array with items) to describe the field
      const richer = !prev || (Array.isArray(v) && Array.isArray(prev.sample) && v.length > prev.sample.length);
      keys.set(k, { sample: richer ? v : prev!.sample, count: (prev?.count ?? 0) + 1 });
    }
  }
  return z.object(
    Object.fromEntries([...keys].map(([k, { sample, count }]) => [k, count === items.length ? schemaFromDefault(sample) : schemaFromDefault(sample).optional()])),
  );
}

/**
 * Same shape as `v`, without its content: strings "", arrays [], objects with emptied fields; numbers and booleans
 * (settings such as autoplay or delays) are kept. The website fallback for every group (lib/common/registry.ts `fallbackOf`).
 */
export function emptyLike<T>(v: T): T {
  if (typeof v === "string") return "" as T;
  if (Array.isArray(v)) return [] as T;
  if (isPlainObject(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, emptyLike(x)])) as T;
  return v;
}

/** Saved value merged over the default (objects key by key, everything else replaced). */
export function mergeWithDefault<T>(def: T, saved: unknown): T {
  if (isPlainObject(def) && isPlainObject(saved)) {
    const out: Record<string, unknown> = { ...def };
    for (const [k, v] of Object.entries(saved)) out[k] = k in def ? mergeWithDefault((def as Record<string, unknown>)[k], v) : v;
    return out as T;
  }
  return (saved === undefined ? def : saved) as T;
}

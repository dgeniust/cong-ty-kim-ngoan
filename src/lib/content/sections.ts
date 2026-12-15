import { PHANBON_SECTIONS, type PhanbonSections } from "@/constants/phanbon-sections";

/**
 * Section text of the fertilizer home page: each field saved in the admin, or – when left empty / never saved –
 * the text the page has always shown (constants/phanbon-sections.ts). Field by field, so filling one box in the
 * admin never blanks the others.
 */
export function sectionText(saved: Partial<{ [K in keyof PhanbonSections]: Partial<Record<keyof PhanbonSections[K], string>> }> | undefined): PhanbonSections {
  const out = {} as Record<string, Record<string, string>>;
  for (const [block, fields] of Object.entries(PHANBON_SECTIONS)) {
    const s = (saved as Record<string, Record<string, string> | undefined> | undefined)?.[block] ?? {};
    out[block] = Object.fromEntries(Object.entries(fields).map(([k, def]) => [k, (s[k] ?? "").trim() || def]));
  }
  return out as PhanbonSections;
}

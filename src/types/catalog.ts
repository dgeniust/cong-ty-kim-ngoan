import type { CatalogSite } from "@/lib/verticals";
import type { ArticleBlock } from "@/types/phanbon";

/** Vector illustration kind (see components/shared/product-art.tsx) – used when no real photo exists. */
export type ArtKind = "tyre" | "tyre-at" | "tyre-truck" | "rebar" | "ibeam" | "pipe" | "box" | "roofing" | "coil" | "plate";

export type CatalogCategory = { slug: string; name: string; description: string; art: ArtKind; /** slug of the parent category (backend `parent_id`), if any */ parent?: string };

export type CatalogProduct = {
  site: CatalogSite;
  slug: string;
  name: string;
  brand: string;
  categorySlug: string;
  sku: string;
  shortDescription: string;
  /** Key spec shown on the product card (e.g. "205/55R16", "Ø10 – CB300"). */
  keySpec: string;
  specs: { name: string; value: string }[];
  highlights: string[];
  /** Long description as rich-text HTML (backend `long_description`; legacy plain text is converted). */
  description: string;
  art: ArtKind;
  /** Real photos (in /public). Photos win over `art` when present. */
  images?: string[];
  /** Label from the backend `flag` ("Bán chạy", "Hàng mới"…), shown as a badge top-left. */
  flag?: string;
  /** Backend label id (admin label picker); `undefined` when no label. */
  flagId?: number;
  featured?: boolean;
  isNew?: boolean;
  /** Backend product id (set when the product comes from the API). */
  beId?: number;
  /** Backend timestamps (ISO, UTC) – admin sorting. */
  createdAt?: string;
  updatedAt?: string;
  /** `false` = draft (admin only). Public getters never return drafts. */
  published?: boolean;
  /** Category name embedded in the backend payload (saves a category lookup). */
  categoryName?: string;
};

/** Section heading: "{title} [highlight]{after}" + subtitle. `highlight` uses the site's accent colour. */
export type SectionHeading = { title: string; highlight?: string; after?: string; subtitle?: string };

/** Copy for a sector site's home page – editable in the admin (data/content-{site}.json). */
export type CatalogContent = {
  hero: { eyebrow: string; title: string; highlight: string; after?: string; description: string; /** motto under the description (tyres) */ note?: string; stats: { value: string; label: string }[] };
  usps: { title: string; description: string }[];
  services: { title: string; description: string }[];
  about: { title: string; paragraphs: string[] };
  /** section headings by key – each site has its own keys (see lib/catalog-content/sections.ts) */
  sections: Record<string, SectionHeading>;
  cta: { title: string; description: string };
  /** "materials board" in the steel banner */
  quote?: {
    title: string;
    status: string;
    documents: string;
    notes: string[];
    /** (legacy) per-item prices – no longer displayed: steel is quoted at the time, never listed */
    prices?: { slug: string; price: string; unit: string; trend: "up" | "down" | "flat" }[];
    /** (legacy) price-board update time as text (e.g. "19/11/2026 08:00") */
    updated?: string;
  };
};

export type NewsItem = {
  site: "phanbon" | CatalogSite;
  slug: string;
  title: string;
  excerpt: string;
  cover?: string;
  art?: ArtKind;
  date: string;
  author: string;
  readingMinutes: number;
  tags: string[];
  content: ArticleBlock[];
  /** News body as sanitized rich-text HTML (detail only). */
  html?: string;
  /** Detail URL inside the matching sector site. */
  href: string;
};

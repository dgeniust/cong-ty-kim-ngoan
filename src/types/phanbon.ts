/** Domain types for client pages. Mock data lives next to this file; swap for API/CMS later. */

export type Category = {
  slug: string;
  name: string;
  description: string;
  parent?: string; // slug of parent group
};

export type Product = {
  slug: string;
  name: string;
  categorySlug: string;
  shortDescription: string;
  images: string[];
  sku: string;
  packing: string[];
  origin: string;
  ingredients: { name: string; value: string }[];
  uses: string[];
  usage: string[];
  crops: string[];
  /** Long description as rich-text HTML (backend `long_description`; legacy plain text is converted). */
  description: string;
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

export type ArticleSection = "gioi-thieu" | "dich-vu" | "tin-tuc";

export type ArticleBlock =
  | { type: "p"; text: string }
  | { type: "h2"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "quote"; text: string }
  | { type: "img"; src: string; caption?: string };

export type Article = {
  slug: string;
  section: ArticleSection;
  title: string;
  excerpt: string;
  cover: string;
  date: string; // ISO
  author: string;
  readingMinutes: number;
  tags: string[];
  content: ArticleBlock[];
  /** News body as rich-text HTML (sanitized before it reaches a page). Takes precedence over `content`. */
  html?: string;
};

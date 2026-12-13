import "server-only";
import type { HubHome } from "@/constants/hub-home";
import { getCategories, getProducts } from "@/lib/data/catalog";
import type { ArtKind, NewsItem } from "@/types/catalog";
import { getFertilizerCategories } from "@/lib/categories/server";
import type { Product } from "@/types/phanbon";
import type { Settings } from "@/lib/settings/server";
import { telHref, type VerticalId } from "@/lib/verticals";

/**
 * Builds the landing-hub data from settings + product store + news + the hub copy (`home`, common key
 * "web.hub.home" – Admin → Nội dung website). Server only.
 */

type Company = Settings["COMPANY"];
type Verticals = Settings["VERTICALS"];

const PLACEHOLDER_IMAGE = /tmp-img/;
const fill = (text: string, company: Company) => text.replace("{founded}", company.founded).replace("{area}", company.area);

/** Best sellers first, then newest. */
const byHighlight = <T extends { featured?: boolean; isNew?: boolean }>(a: T, b: T) =>
  Number(!!b.featured) - Number(!!a.featured) || Number(!!b.isNew) - Number(!!a.isNew);

/* ------------------------------------------------------------------ hero */

export type HeroSlide = HubHome["hero"]["slides"][number] & { label: string };

/** Home hero slides: the static copy with the company name filled in and each sector's short label. */
export const buildHeroSlides = (home: HubHome, verticals: Verticals, company: Company): HeroSlide[] =>
  home.hero.slides.map((s) => ({ ...s, lead: fill(s.lead, company), label: verticals[s.id].short }));

/* ------------------------------------------------------------------ figures (stats bar under the hero) */

export type Stat = { value: string; label: string };

/** Stats bar under the hero; `{years}` becomes the number of years since the company was founded. */
export function buildStats(home: HubHome, company: Company): Stat[] {
  const years = String(new Date().getFullYear() - Number(company.founded));
  return home.stats.map((s) => ({ ...s, value: s.value.replace("{years}", years) }));
}

/* ------------------------------------------------------------------ products: one showroom per sector */

/** One featured product line: real photo if available, else the `art` drawing; `use` = application (crops). */
export type SpotlightLine = { name: string; group: string; spec?: string; use?: string; href: string; image?: string; /** product packshot → shown whole (object-contain) */ packshot?: boolean; flag?: string; art?: ArtKind };

export type Spotlight = HubHome["products"]["sectors"][number] & {
  name: string;
  short: string;
  /** Sector home page (/phanbon …). */
  href: string;
  /** Full product list of the sector (/phanbon/san-pham …) – every "N sản phẩm" link goes here. */
  productsHref: string;
  phone: string;
  phoneHref: string;
  total: number;
  lines: SpotlightLine[];
};

const LINES_PER_SECTOR = 4;

/**
 * "One showroom per sector" data for the home page.
 * Input: sector settings and the fertilizer products. Output: per sector, its highlighted product lines.
 * Flow: load tyre/steel products and all three category lists in parallel → map each product to a
 * display line (name, group, spec, use, link, photo or drawing).
 */
export async function buildSpotlights(home: HubHome, verticals: Verticals, fertilizers: Product[]) {
  const [tyres, steels, pbCats, lxCats, stCats] = await Promise.all([getProducts("lopxe"), getProducts("satthep"), getFertilizerCategories(), getCategories("lopxe"), getCategories("satthep")]);

  const linesBySector: Record<VerticalId, SpotlightLine[]> = {
    phanbon: [...fertilizers].sort(byHighlight).map((p) => ({
      name: p.name,
      group: p.categoryName ?? pbCats.find((c) => c.slug === p.categorySlug)?.name ?? "Phân bón",
      spec: p.packing[0],
      use: p.crops.slice(0, 3).join(", "),
      href: `${verticals.phanbon.base}/san-pham/${p.slug}`,
      // only the product's own photo; without one the line shows its drawing (`art`) – no stock crop photos
      image: p.images.find((src) => !PLACEHOLDER_IMAGE.test(src)),
      packshot: p.images.some((src) => !PLACEHOLDER_IMAGE.test(src)),
      flag: p.flag,
    })),
    lopxe: [...tyres].sort(byHighlight).map((p) => ({
      name: p.name,
      group: p.categoryName ?? lxCats.find((c) => c.slug === p.categorySlug)?.name ?? "",
      spec: p.keySpec,
      href: `${verticals.lopxe.base}/san-pham/${p.slug}`,
      image: p.images?.[0],
      packshot: !!p.images?.length,
      flag: p.flag,
      art: p.art,
    })),
    satthep: [...steels].sort(byHighlight).map((p) => ({
      name: p.name,
      group: p.categoryName ?? stCats.find((c) => c.slug === p.categorySlug)?.name ?? "",
      spec: p.keySpec,
      href: `${verticals.satthep.base}/san-pham/${p.slug}`,
      image: p.images?.[0],
      packshot: !!p.images?.length,
      flag: p.flag,
      art: p.art,
    })),
  };

  const spotlights: Spotlight[] = home.products.sectors.map((s) => {
    const v = verticals[s.id];
    return {
      ...s,
      name: v.name,
      short: v.short,
      href: v.base,
      productsHref: `${v.base}/san-pham`,
      phone: v.phone,
      phoneHref: telHref(v.phone),
      total: linesBySector[s.id].length,
      lines: linesBySector[s.id].slice(0, LINES_PER_SECTOR),
    };
  });

  return { spotlights, productCount: fertilizers.length + tyres.length + steels.length };
}

/* ------------------------------------------------------------------ news */

/**
 * 1 lead story (a fertilizer article with a photo, preferred) + 3 stacked: tyres, steel and another fertilizer article.
 */
export function pickHomeNews(all: NewsItem[]) {
  const fertilizer = all.filter((n) => n.site === "phanbon");
  const feature = fertilizer.find((n) => n.cover && !PLACEHOLDER_IMAGE.test(n.cover)) ?? fertilizer[0] ?? all[0];
  const bySite = (["lopxe", "satthep"] as const).map((site) => all.find((n) => n.site === site && n.cover) ?? all.find((n) => n.site === site));
  const list = [...bySite, ...fertilizer.filter((n) => n !== feature)].filter((n): n is NewsItem => !!n && n !== feature).slice(0, 3);
  return { feature, list };
}

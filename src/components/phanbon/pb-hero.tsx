import Link from "@/components/shared/link";
import { ArrowRight, BadgeCheck, Clock, HeartHandshake, Leaf, MapPin, Phone, Truck } from "lucide-react";
import { Container } from "@/components/shared/container";
import { MediaVideo } from "@/components/shared/media-video";
import { BrandText } from "@/components/shared/brand-text";
import type { MediaVideo as MediaVideoData } from "@/constants/media";
import { resolveHref } from "@/lib/site";
import { telHref } from "@/lib/verticals";
import type { CategoryGroup } from "@/lib/products/category-groups";
import { HeroSearch } from "./hero-search";
import { cn } from "@/lib/utils";

/** Icons for the four trust points (CMS "features"), in order. */
const TRUST = [BadgeCheck, Truck, HeartHandshake, Leaf];

/**
 * Readability of white text straight on the video, WITHOUT a layer over it: a soft shadow on the letters only
 * (inherited by every text in the hero; buttons with a solid background turn it off).
 */
const HERO_TEXT_SHADOW = "[text-shadow:0_1px_2px_rgb(0_0_0/0.55),0_2px_14px_rgb(0_0_0/0.45)]";


/**
 * Fertilizer hero: full-width garden video with the company, what it sells and how to order.
 *  Left: company + headline + search + call / browse + area, hours.
 *  Right: the product groups on sale = backend categories (lib/products/category-groups.ts) as quick links.
 *  Bottom: the four commitments (CMS "features").
 */
export function PbHero({
  heroVideo,
  company,
  phone,
  area,
  hours,
  groups,
  features,
  copy,
}: {
  /** words over the video – Admin → Nội dung trang phân bón → Banner (empty fields = built-in text) */
  copy: { title: string; highlight: string; description: string; ctaLabel: string; ctaHref: string };
  /** Background video – common key "web.phanbon.media" (Admin → Nội dung website), default constants/phanbon-media.ts. */
  heroVideo: MediaVideoData;
  company: string;
  phone: string;
  area: string;
  hours: string;
  /** Top-level categories with their sub-categories (backend `GET /api/v1/categories`). */
  groups: CategoryGroup[];
  features: { title: string; description: string }[];
}) {
  return (
    <section aria-labelledby="hero-title" className="brand-dark overflow-hidden bg-brand-950 text-white">
      <MediaVideo
        priority
        video={heroVideo}
        // same clip, a touch brighter and livelier.
        // Below lg the hero stacks text + search + category panel and is often taller than the screen (≈1140 px on a
        // phone): a video covering all of it was enlarged ×3 and looked blurry. There it covers ONE screen at the top;
        // the rest of the section is the plain brand-950 background the bottom gradient already fades into.
        videoClassName="brightness-[1.14] saturate-[1.1] contrast-[1.03] max-lg:!bottom-auto max-lg:!h-[min(100%,100svh)]"
        buttonClassName="bottom-5 right-4 sm:right-6 md:bottom-7 lg:right-8"
        // NO darkening or blurring layer over the video (the green washes – up to 86 % opaque – and the blurred
        // panels made it look dark and dull). Text stays readable with its own shadow (HERO_TEXT_SHADOW).
        // Only below lg, where the video stops after one screen: a short fade at its lower edge into the plain
        // section colour, so the end of the video is not a hard line through the content.
        overlay={
          <>
            <div className="absolute inset-x-0 top-[calc(min(100%,100svh)-4rem)] h-16 bg-linear-to-b from-transparent to-brand-950 lg:hidden" />
            <div className="absolute inset-x-0 top-[min(100%,100svh)] bottom-0 bg-brand-950 lg:hidden" />
          </>
        }
      >
        <Container className={cn("flex min-h-[max(660px,calc(100svh-112px))] flex-col justify-end pb-20 pt-16 md:pb-24 lg:pt-24", HERO_TEXT_SHADOW)}>
          <div className="grid gap-10 lg:grid-cols-12 lg:items-end lg:gap-8">
            <div className="lg:col-span-7">
              <p className="inline-block max-w-full rounded-2xl px-0.5 py-1.5 text-caption font-semibold leading-relaxed">
                <span aria-hidden className="mr-2 inline-block size-1.5 rounded-full bg-sun-300 align-middle" />
                <BrandText text={company} />
              </p>
              <h1 id="hero-title" className="mt-6 text-display font-semibold !text-white">
                <span className="sr-only">{company} – </span>
                {copy.title} {copy.highlight && <span className="text-sun-300">{copy.highlight}</span>}
              </h1>
              {copy.description && <p className="mt-5 max-w-xl text-lead leading-relaxed text-white/85">{copy.description}</p>}
              <div className="mt-6 max-w-xl [text-shadow:none]">
                <HeroSearch />
              </div>
              <div className="mt-6 flex flex-wrap gap-2.5">
                <a href={telHref(phone)} className="inline-flex h-12 items-center gap-2 rounded-full bg-sun-300 px-6 text-body font-semibold text-brand-950 transition-colors [text-shadow:none] hover:bg-sun-200">
                  <Phone className="size-4" aria-hidden /> Liên hệ · <span className="tabular-nums">{phone}</span>
                </a>
                <Link href={resolveHref(copy.ctaHref)} className="group inline-flex h-12 items-center gap-2 rounded-full px-5 text-body font-semibold text-white ring-1 ring-white/70 transition-colors hover:bg-white hover:text-brand-900 hover:[text-shadow:none]">
                  {copy.ctaLabel} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </div>
              <ul className="mt-7 flex flex-col gap-2 text-small text-white/85 sm:flex-row sm:flex-wrap sm:gap-x-6">
                <li className="inline-flex items-center gap-2">
                  <MapPin className="size-4 shrink-0" aria-hidden /> {area}
                </li>
                <li className="inline-flex items-center gap-2">
                  <Clock className="size-4 shrink-0" aria-hidden /> {hours}
                </li>
              </ul>
            </div>

            {/* what we sell – product groups at a glance */}
            {groups.length > 0 && (
              <nav aria-label="Nhóm sản phẩm đang bán" className="rounded-2xl p-5 ring-1 ring-white/35 lg:col-span-5">
                <p className="text-caption font-semibold uppercase tracking-[0.12em] text-white/90">Sản phẩm đang bán</p>
                <div className="mt-3 space-y-4">
                  {groups.map((g) => (
                    <div key={g.title}>
                      <Link href={resolveHref(g.href)} className="group inline-flex items-center gap-1.5 text-title font-semibold hover:text-sun-300">
                        {g.title} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                      </Link>
                      <ul className="mt-2 flex flex-wrap gap-1.5">
                        {g.items.map((b) => (
                          <li key={b.href}>
                            <Link href={resolveHref(b.href)} className="inline-flex h-8 items-center rounded-full bg-white/90 px-3 text-caption font-medium text-brand-900 transition-colors [text-shadow:none] hover:bg-sun-300 hover:text-brand-950">
                              {b.name}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
                <Link href="/phanbon/san-pham" className="mt-5 flex items-center justify-between rounded-xl bg-white px-4 py-3 text-body font-semibold text-brand-900 transition-colors [text-shadow:none] hover:bg-sun-100">
                  Xem toàn bộ sản phẩm <ArrowRight className="size-5" aria-hidden />
                </Link>
              </nav>
            )}
          </div>

          {features.length > 0 && (
            <ul className="mt-10 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-white/40 pt-6 sm:grid-cols-4">
              {features.slice(0, 4).map((f, i) => {
                const Icon = TRUST[i % TRUST.length];
                return (
                  <li key={f.title} className="flex items-start gap-3">
                    <Icon className="mt-0.5 size-5 shrink-0 text-sun-300" aria-hidden />
                    <span>
                      <span className="block text-body font-semibold">{f.title}</span>
                      <span className="block text-caption text-white/90">{f.description}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Container>
      </MediaVideo>
    </section>
  );
}

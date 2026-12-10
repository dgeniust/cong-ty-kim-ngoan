import {
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  type LucideIcon,
} from "lucide-react";
import { isRealEmail } from "@/constants/legal";
import type { ReactNode } from "react";
import { Reveal } from "@/components/shared/reveal";
import { getWebContent } from "@/lib/common/server";
import { formatOpeningHours } from "@/lib/format";
import type { Settings } from "@/lib/settings/server";
import { sectorPhones, telHref } from "@/lib/verticals";
import { cn } from "@/lib/utils";
import { MapEmbed } from "@/components/shared/map-embed";
// CONTACT FORM PAUSED – sending messages through the website is restricted for now:
// import { QuoteForm } from "./quote-form";
import { ContactPaused } from "@/components/shared/contact/contact-paused";
import { Eyebrow, SECTION_BG, SectionTitle, SECTOR_TONE, TONE, type Tone } from "@/components/hub/ui";

/** Split-screen contact block: details + underline form on the left, full-height map on the right. */
export async function ContactSection({
  company,
  verticalList,
}: {
  company: Settings["COMPANY"];
  verticalList: Settings["VERTICAL_LIST"];
}) {
  // copy from Admin → Nội dung website → "Trang chủ" (common key "web.hub.home"), default: constants/hub-home.ts
  const { contact: HUB_CONTACT } = await getWebContent("web.hub.home");
  return (
    <section
      data-garden="1"
      id="lien-he"
      aria-labelledby="lien-he-title"
      className={cn(SECTION_BG.mint, "scroll-mt-20")}
    >
      <div className="grid xl:grid-cols-2">
        <Reveal className="mx-auto w-full max-w-[1280px] px-5 py-20 sm:px-8 md:py-28 lg:px-12 lg:py-32 xl:mx-0 xl:max-w-none xl:pl-[max(3rem,calc((100vw-1280px)/2+3rem))] xl:pr-16">
          <Eyebrow tone="ember">{HUB_CONTACT.eyebrow}</Eyebrow>
          <SectionTitle id="lien-he-title">{HUB_CONTACT.title}</SectionTitle>
          <p className="mt-5 max-w-[34rem] text-lead leading-relaxed text-hub-ink-soft">
            {HUB_CONTACT.lead}
          </p>

          <ul className="mt-10 grid gap-x-8 gap-y-6 sm:grid-cols-2">
            <Info icon={Phone} label="Hotline" tone="ember">
              <a
                href={telHref(company.hotline)}
                className="text-title font-bold tabular-nums text-hub-ink transition-colors hover:text-hub-blue"
              >
                {company.hotline}
              </a>
              {company.zalo && (
                <a
                  href={company.zalo}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 flex items-center gap-1.5 text-small font-medium text-hub-ink-soft hover:text-hub-ink"
                >
                  <MessageCircle className="size-3.5" aria-hidden /> Nhắn Zalo
                </a>
              )}
            </Info>
            <Info icon={Clock} label="Giờ làm việc" tone="sun">
              {formatOpeningHours(company.openingHours)}
            </Info>
            <Info icon={MapPin} label="Cửa hàng & kho" tone="leaf">
              <address className="not-italic">{company.address}</address>
            </Info>
            {isRealEmail(company.email) && (
              <Info icon={Mail} label="Email" tone="sky">
                <a
                  href={`mailto:${company.email}`}
                  className="hover:text-hub-ink"
                >
                  {company.email}
                </a>
              </Info>
            )}
          </ul>

          <ul className="mt-8 grid gap-3 sm:grid-cols-3">
            {verticalList.map((v) => {
              const t = TONE[SECTOR_TONE[v.id]];
              return (
                <li
                  key={v.id}
                  className={cn("rounded-md border-l-4 px-4 py-3", t.tint, t.border)}
                >
                  <span className={cn("text-caption font-semibold", t.ink)}>
                    {v.name}
                  </span>
                  {sectorPhones(v).map((p) => (
                    <a
                      key={p}
                      href={telHref(p)}
                      className="mt-0.5 block text-body font-semibold tabular-nums text-hub-ink transition-colors hover:text-hub-blue"
                    >
                      {p}
                    </a>
                  ))}
                </li>
              );
            })}
          </ul>

          <h3 className="mt-14 text-title font-bold text-hub-ink">
            {HUB_CONTACT.formTitle}
          </h3>
          <div className="mt-6">
            {/* CONTACT FORM PAUSED – bring back with: <QuoteForm sectors={verticalList.map((v) => ({ id: v.id, name: v.name }))} /> */}
            <ContactPaused phone={company.hotline} zalo={company.zalo} className="text-hub-ink" />
          </div>
        </Reveal>

        <MapEmbed
          query={company.mapQuery}
          title={`Bản đồ đường tới ${company.legalName}`}
          hint={HUB_CONTACT.mapHint}
          directionsLabel={HUB_CONTACT.directions}
        />
      </div>
    </section>
  );
}

function Info({
  icon: Icon,
  label,
  tone,
  children,
}: {
  icon: LucideIcon;
  label: string;
  tone: Tone;
  children: ReactNode;
}) {
  return (
    <li className="flex gap-3.5">
      <span
        className={cn(
          "grid size-10 shrink-0 place-items-center rounded-md",
          TONE[tone].tint,
        )}
      >
        <Icon
          className={cn("size-5", TONE[tone].ink)}
          strokeWidth={1.9}
          aria-hidden
        />
      </span>
      <div className="min-w-0">
        <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-hub-ink-soft">
          {label}
        </p>
        <div className="mt-1.5 text-body text-hub-ink">{children}</div>
      </div>
    </li>
  );
}

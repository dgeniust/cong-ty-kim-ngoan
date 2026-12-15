import { metaDescription, socialMeta } from "@/lib/seo";
import { isRealEmail } from "@/constants/legal";
import type { Metadata } from "next";
import { Clock, Mail, MapPin, MessageCircle, Phone, type LucideIcon } from "lucide-react";
// CONTACT FORM PAUSED – sending messages through the website is restricted for now:
// import { VContactForm } from "@/components/verticals/v-contact-form";
import { ContactPaused } from "@/components/shared/contact/contact-paused";
import { VPageHead } from "@/components/verticals/v-page-head";

// import { getProduct } from "@/lib/data/catalog"; // CONTACT FORM PAUSED
import { resolveSite } from "@/lib/site-params";
import { isCatalogSite, sectorPhones, telHref, sectorAddress, zaloOf } from "@/lib/verticals";
import { getSettings } from "@/lib/settings/server";
import { Container } from "@/components/shared/container";
import { siteNameFor } from "@/lib/site-name";
import { getWebContent } from "@/lib/common/server";
// import { contactPrefill } from "@/constants/product-detail"; // CONTACT FORM PAUSED

type Props = { params: Promise<{ site: string }>; searchParams: Promise<{ "san-pham"?: string; "nhu-cau"?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { COMPANY, VERTICALS } = await getSettings();
  const { site } = await params;
  if (!isCatalogSite(site)) return {};
  const v = VERTICALS[site];
  const title = `Liên hệ báo giá ${v.short.toLowerCase()}`;
  const description = metaDescription([`${v.contactLabel}: ${v.phone}`, `Địa chỉ: ${sectorAddress(v, COMPANY.address)}`, "Báo giá nhanh qua điện thoại hoặc Zalo"]);
  return { title, description, ...socialMeta({ title, description, path: `${v.base}/lien-he`, siteName: await siteNameFor(site) }) };
}

// CONTACT FORM PAUSED: `searchParams` (form pre-fill) is not read while the form is off
export default async function Contact({ params }: Props) {
  const { COMPANY } = await getSettings();
  const { site, vertical } = await resolveSite((await params).site);
  // CONTACT FORM PAUSED: `?san-pham=` / `?nhu-cau=` only pre-filled the form
  // const sp = await searchParams;
  // const slug = sp["san-pham"];
  // const product = slug ? await getProduct(site, slug) : undefined;

  const rows: { icon: LucideIcon; label: string; value: string; href?: string }[] = [
    ...sectorPhones(vertical).map((p, i) => ({ icon: Phone, label: i ? "Điện thoại 2" : "Điện thoại", value: p, href: telHref(p) })),
    { icon: MessageCircle, label: "Zalo", value: "Nhắn Zalo báo giá", href: zaloOf(vertical, COMPANY) },
    ...(isRealEmail(COMPANY.email) ? [{ icon: Mail, label: "Email", value: COMPANY.email, href: `mailto:${COMPANY.email}` }] : []),
    { icon: MapPin, label: "Địa chỉ", value: sectorAddress(vertical, COMPANY.address) },
    { icon: Clock, label: "Giờ mở cửa", value: "07:00 – 17:00, tất cả các ngày" },
  ];

  return (
    <>
      <VPageHead vertical={vertical} image={(await getWebContent("web.pages.heads"))[site]["lien-he"]} crumbs={[{ label: "Liên hệ" }]} title="Liên hệ báo giá" lead={`${vertical.contactLabel}. Gọi điện hoặc nhắn Zalo, báo quy cách và số lượng để được báo giá.`} />
      <Container className="grid gap-12 py-12 md:py-20 lg:grid-cols-[1fr_1.2fr] lg:gap-20">
        <address className="not-italic">
          {sectorPhones(vertical).map((p) => (
            <a key={p} href={telHref(p)} className="v-display block whitespace-nowrap text-h2 tabular-nums text-v-fg transition-colors hover:text-v-accent">{p}</a>
          ))}
          <ul className="mt-10 space-y-6">
            {rows.map((r) => (
              <li key={r.label} className="flex gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-v-tint text-v-on-tint"><r.icon className="size-5" aria-hidden /></span>
                <div>
                  <p className="text-caption text-v-mute">{r.label}</p>
                  {r.href ? (
                    <a href={r.href} className="mt-0.5 block text-lead font-semibold text-v-fg underline-offset-4 hover:underline">{r.value}</a>
                  ) : (
                    <p className="mt-0.5 text-lead font-semibold text-v-fg">{r.value}</p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </address>
        <div className="rounded-xl bg-v-raise p-6 md:p-10">
          <h2 className="text-h2 v-display mb-7 text-v-fg">{/* CONTACT FORM PAUSED – was "Gửi yêu cầu" */}Báo giá & tư vấn</h2>
          {/* CONTACT FORM PAUSED – bring back with: <VContactForm site={site} defaultMessage={contactPrefill(product?.name, sp["nhu-cau"], site)} /> */}
          <ContactPaused phone={vertical.phone} zalo={zaloOf(vertical, COMPANY)} className="text-v-fg" />
        </div>
      </Container>
      <iframe
        title={`Bản đồ ${COMPANY.legalName}`}
        src={`https://www.google.com/maps?q=${encodeURIComponent(COMPANY.mapQuery)}&output=embed`}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        className="block h-[420px] w-full border-0 border-t border-v-line grayscale"
      />
    </>
  );
}

import { zaloOf } from "@/lib/verticals";
import { getSettings } from "@/lib/settings/server";
import { isRealEmail } from "@/constants/legal";
import type { Metadata } from "next";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { Container } from "@/components/shared/container";
// CONTACT FORM PAUSED – sending messages through the website is restricted for now:
// import { ContactForm } from "@/components/phanbon/catalog/contact-form";
import { ContactPaused } from "@/components/shared/contact/contact-paused";
import { PageHero } from "@/components/phanbon/catalog/page-hero";
import { getContent } from "@/lib/content/store";
// import { getFertilizerProduct } from "@/lib/products/server"; // CONTACT FORM PAUSED
import { socialMeta } from "@/lib/seo";
import { siteNameFor } from "@/lib/site-name";
import { BrandText } from "@/components/shared/brand-text";
import { getWebContent } from "@/lib/common/server";
// import { contactPrefill } from "@/constants/product-detail"; // CONTACT FORM PAUSED

const TITLE = "Liên hệ";
const DESCRIPTION = "Liên hệ Kim Ngoan để đặt hàng và được tư vấn kỹ thuật miễn phí. Địa chỉ, số điện thoại, giờ làm việc và bản đồ chỉ đường.";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: TITLE,
    description: DESCRIPTION,
    ...socialMeta({ title: TITLE, description: DESCRIPTION, path: "/phanbon/lien-he", siteName: await siteNameFor("phanbon") }),
  };
}

const WORKING_HOURS = "Thứ 2 – Chủ nhật, 7:00 – 17:00";

// CONTACT FORM PAUSED: `searchParams` (form pre-fill) is not read while the form is off
export default async function ContactPage() {
  // CONTACT FORM PAUSED: `?san-pham=` / `?nhu-cau=` only pre-filled the form
  // const [{ site }, sp] = await Promise.all([getContent(), searchParams]);
  // const product = sp["san-pham"] ? await getFertilizerProduct(sp["san-pham"]) : undefined;
  const { site } = await getContent();
  const { COMPANY, VERTICALS } = await getSettings();
  const zalo = zaloOf(VERTICALS.phanbon, COMPANY);
  const companyName = COMPANY.legalName;

  const info = [
    { icon: Phone, label: "Điện thoại", value: site.phone, href: `tel:${site.phone}`, strong: true },
    ...(isRealEmail(site.email) ? [{ icon: Mail, label: "Email", value: site.email, href: `mailto:${site.email}` }] : []),
    { icon: MapPin, label: "Địa chỉ", value: site.address },
    { icon: Clock, label: "Giờ làm việc", value: WORKING_HOURS },
  ];

  return (
    <>
      <PageHero
        title="Liên hệ"
        description="Gọi hotline để được kỹ thuật viên tư vấn ngay, hoặc nhắn Zalo kèm ảnh cây trồng."
        crumbs={[{ label: "Liên hệ" }]}
        image={(await getWebContent("web.pages.heads")).phanbon["lien-he"]}
      />

      <Container className="grid gap-12 py-14 md:py-20 lg:grid-cols-[360px_1fr] lg:gap-16">
        <div>
          <h2 className="text-h4 font-semibold text-brand-900"><BrandText text={companyName} /></h2>
          <address className="mt-6 space-y-6 not-italic">
            {info.map(({ icon: Icon, label, value, href, strong }) => (
              <div key={label} className="flex items-start gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
                  <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                </span>
                <div className="min-w-0 pt-0.5">
                  <p className="text-caption text-ink-subtle">{label}</p>
                  {href ? (
                    <a
                      href={href}
                      className={
                        strong
                          ? "mt-0.5 block text-h4 font-semibold tabular-nums text-brand-900 hover:text-brand-700"
                          : "mt-0.5 block break-words text-body font-medium text-brand-900 hover:text-brand-700"
                      }
                    >
                      {value}
                    </a>
                  ) : (
                    <p className="mt-0.5 text-body font-medium text-brand-900">{value}</p>
                  )}
                </div>
              </div>
            ))}
          </address>
        </div>

        <section aria-labelledby="gui-loi-nhan" className="rounded-3xl bg-surface p-6 sm:p-8 md:p-10">
          <h2 id="gui-loi-nhan" className="text-h3 font-bold text-brand-900">
            {/* CONTACT FORM PAUSED – was "Gửi lời nhắn" */}
            Tư vấn & báo giá
          </h2>
          {/* CONTACT FORM PAUSED – bring back with:
          <p className="mb-8 mt-2 text-body text-ink-muted">Các ô có dấu * là bắt buộc.</p>
          <ContactForm defaultMessage={contactPrefill(product?.name, sp["nhu-cau"], "phanbon")} /> */}
          <ContactPaused phone={site.phone} zalo={zalo} className="mt-6 text-brand-900" />
        </section>
      </Container>

      <section aria-label="Bản đồ" className="pb-20 md:pb-28">
        <Container>
          <div className="overflow-hidden rounded-3xl bg-surface">
            <iframe
              title={`Bản đồ chỉ đường đến ${companyName}`}
              src={`https://www.google.com/maps?q=${encodeURIComponent(site.address)}&output=embed`}
              className="block h-[380px] w-full md:h-[460px]"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
          </div>
        </Container>
      </section>
    </>
  );
}

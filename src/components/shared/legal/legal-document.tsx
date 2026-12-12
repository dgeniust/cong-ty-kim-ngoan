import Link from "@/components/shared/link";
import type { LucideIcon } from "lucide-react";
import { Building2, CalendarCheck2, FileText, Mail, MapPin, Phone, ShieldCheck } from "lucide-react";
import { BrandText } from "@/components/shared/brand-text";
import { LEGAL_BASIS, LEGAL_LINKS, LEGAL_UPDATED_AT, formatLegalDate, isRealEmail } from "@/constants/legal";
import { telHref } from "@/lib/verticals";
import type { Settings } from "@/lib/settings/server";

export type LegalSection = {
  /** Anchor id (Vietnamese without accents, e.g. "muc-dich"). */
  id: string;
  title: string;
  body: React.ReactNode;
};

export type LegalHighlight = { icon: LucideIcon; title: string; text: string };

/**
 * Layout of a legal page (Chính sách bảo mật, Điều khoản sử dụng): title + effective date, quick summary of the
 * key commitments, table of contents (sticky on desktop), numbered sections, the company card and the legal basis.
 * Server component; every link is a same-site `next/link`.
 */
export function LegalDocument({
  path,
  title,
  intro,
  highlights,
  sections,
  company,
}: {
  path: string;
  title: string;
  intro: React.ReactNode;
  highlights: LegalHighlight[];
  sections: LegalSection[];
  company: Settings["COMPANY"];
}) {
  const other = LEGAL_LINKS.find((l) => l.href !== path);
  return (
    <div className="bg-hub-canvas">
      <div className="mx-auto max-w-[1200px] px-4 pb-20 pt-10 sm:px-6 md:pt-16 lg:px-10">
        <nav aria-label="Đường dẫn" className="text-small text-hub-ink-soft">
          <ol className="flex flex-wrap items-center gap-1.5">
            <li><Link href="/" className="hover:text-hub-ink hover:underline">Trang chủ</Link></li>
            <li aria-hidden>/</li>
            <li aria-current="page" className="text-hub-ink">{title}</li>
          </ol>
        </nav>

        <header className="mt-6 max-w-3xl">
          <p className="inline-flex items-center gap-2 rounded-full bg-hub-blue-tint px-3 py-1 text-caption font-semibold text-hub-blue">
            <FileText className="size-3.5" aria-hidden /> Văn bản pháp lý
          </p>
          <h1 className="text-h1 mt-4 font-semibold text-hub-ink">{title}</h1>
          <p className="mt-4 inline-flex items-center gap-2 text-small text-hub-ink-soft">
            <CalendarCheck2 className="size-4" aria-hidden />
            Có hiệu lực và cập nhật lần cuối: <time dateTime={LEGAL_UPDATED_AT} className="font-semibold text-hub-ink">{formatLegalDate(LEGAL_UPDATED_AT)}</time>
          </p>
          <div className="mt-5 space-y-3 text-body leading-relaxed text-hub-graphite">{intro}</div>
        </header>

        {/* quick summary of the key commitments */}
        <section aria-labelledby="tom-tat" className="mt-10">
          <h2 id="tom-tat" className="sr-only">Tóm tắt cam kết</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {highlights.map(({ icon: Icon, title: t, text }) => (
              <li key={t} className="flex gap-4 rounded-xl border border-hub-line bg-white p-4 sm:block sm:p-5">
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-mv-mint text-mv-emerald">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="block">
                  <span className="block font-semibold text-hub-ink sm:mt-3">{t}</span>
                  <span className="mt-1 block text-small leading-relaxed text-hub-ink-soft">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-12 grid gap-10 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-14">
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <nav aria-labelledby="muc-luc" className="rounded-xl border border-hub-line bg-white p-5">
              <p id="muc-luc" className="text-caption font-semibold uppercase tracking-[0.1em] text-hub-ink-soft">Mục lục</p>
              <ol className="mt-3 space-y-1 text-small">
                {sections.map((s, i) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} className="flex gap-2 rounded-md px-2 py-1.5 text-hub-graphite hover:bg-hub-canvas hover:text-hub-ink">
                      <span className="w-5 shrink-0 tabular-nums text-hub-ink-soft">{i + 1}.</span>
                      <span>{s.title}</span>
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </aside>

          <article className="min-w-0 rounded-2xl border border-hub-line bg-white px-5 py-8 sm:px-10 sm:py-10">
            {sections.map((s, i) => (
              <section key={s.id} id={s.id} aria-labelledby={`${s.id}-tieu-de`} className="scroll-mt-24 border-b border-hub-line pb-8 pt-8 first:pt-0 last:border-0 last:pb-0">
                <h2 id={`${s.id}-tieu-de`} className="text-h3 font-semibold text-hub-ink">
                  <span className="mr-2 tabular-nums text-hub-blue">{i + 1}.</span>
                  {s.title}
                </h2>
                <div className="legal-body mt-4">{s.body}</div>
              </section>
            ))}

            <section aria-labelledby="don-vi" className="mt-10 rounded-xl bg-mv-mint/60 p-6">
              <h2 id="don-vi" className="flex items-center gap-2 text-title font-semibold text-hub-ink">
                <Building2 className="size-5 text-mv-emerald" aria-hidden /> Thông tin doanh nghiệp
              </h2>
              <CompanyFacts company={company} />
            </section>

            <section aria-labelledby="can-cu" className="mt-8">
              <h2 id="can-cu" className="flex items-center gap-2 text-title font-semibold text-hub-ink">
                <ShieldCheck className="size-5 text-mv-emerald" aria-hidden /> Căn cứ pháp lý
              </h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-small leading-relaxed text-hub-ink-soft">
                {LEGAL_BASIS.map((b) => <li key={b}>{b}</li>)}
                <li>Các văn bản pháp luật khác có liên quan và văn bản sửa đổi, bổ sung, thay thế (nếu có).</li>
              </ul>
            </section>

            {other && (
              <p className="mt-8 text-small text-hub-ink-soft">
                Xem thêm:{" "}
                <Link href={other.href} className="font-semibold text-hub-blue underline-offset-4 hover:underline">{other.label}</Link>
              </p>
            )}
          </article>
        </div>
      </div>
    </div>
  );
}

/** Company identity block – shared by the two legal pages. Missing values say "đang cập nhật" instead of hiding the row. */
export function CompanyFacts({ company }: { company: Settings["COMPANY"] }) {
  const email = isRealEmail(company.email) ? company.email : undefined;
  const rows: { icon: LucideIcon; label: string; value: React.ReactNode }[] = [
    { icon: Building2, label: "Tên doanh nghiệp", value: <span className="uppercase"><BrandText text={company.legalName} /></span> },
    { icon: FileText, label: "Mã số thuế", value: company.taxId || <span className="italic text-hub-ink-soft">đang cập nhật</span> },
    { icon: MapPin, label: "Địa chỉ trụ sở", value: company.address },
    { icon: Phone, label: "Điện thoại", value: <a href={telHref(company.hotline)} className="font-semibold tabular-nums text-hub-ink hover:text-hub-blue">{company.hotline}</a> },
    {
      icon: Mail,
      label: "Email",
      value: email ? <a href={`mailto:${email}`} className="text-hub-ink hover:text-hub-blue">{email}</a> : <span className="italic text-hub-ink-soft">đang cập nhật</span>,
    },
  ];
  return (
    <dl className="mt-4 grid gap-x-8 gap-y-3 text-small sm:grid-cols-[10rem_minmax(0,1fr)]">
      {rows.map(({ icon: Icon, label, value }) => (
        <div key={label} className="contents">
          <dt className="flex items-center gap-2 text-hub-ink-soft"><Icon className="size-4 shrink-0" aria-hidden />{label}</dt>
          <dd className="mb-2 text-hub-ink sm:mb-0">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

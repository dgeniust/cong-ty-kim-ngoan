import Link from "@/components/shared/link";
import { BrandText } from "@/components/shared/brand-text";
import { LEGAL_LINKS, isRealEmail } from "@/constants/legal";
import { telHref } from "@/lib/verticals";
import { cn } from "@/lib/utils";
import type { Settings } from "@/lib/settings/server";
import { MoitBadge } from "./moit-badge";

/**
 * Legal strip of every footer: company identity required on a notified website (full name, tax id, head office,
 * phone, e-mail), links to the two legal pages and the "Đã thông báo Bộ Công Thương" slot.
 * `tone="dark"` – hub & fertilizer footers (white text on green); `tone="light"` – tyre & steel footers.
 */
export function FooterLegal({ company, tone, className }: { company: Settings["COMPANY"]; tone: "dark" | "light"; className?: string }) {
  const dark = tone === "dark";
  const muted = dark ? "text-white/65" : "text-v-mute";
  const strong = dark ? "text-white" : "text-v-fg";
  const link = cn("underline-offset-4 hover:underline", dark ? "text-white/80 hover:text-white" : "text-v-fg/75 hover:text-v-fg");
  const email = isRealEmail(company.email) ? company.email : undefined;
  return (
    <div className={cn("flex flex-col gap-5 text-caption leading-relaxed md:flex-row md:items-center md:justify-between", muted, className)}>
      <div className="space-y-1">
        <p className={cn("font-semibold uppercase tracking-[0.04em]", strong)}><BrandText text={company.legalName} /></p>
        <p>
          {company.taxId && <>Mã số thuế: <span className="tabular-nums">{company.taxId}</span> · </>}
          Địa chỉ: {company.address}
        </p>
        <p>
          Điện thoại: <a href={telHref(company.hotline)} className={cn(link, "tabular-nums")}>{company.hotline}</a>
          {email && <> · Email: <a href={`mailto:${email}`} className={link}>{email}</a></>}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <nav aria-label="Chính sách và điều khoản">
          <ul className="flex flex-wrap gap-x-5 gap-y-1">
            {LEGAL_LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className={cn("inline-flex min-h-6 items-center font-medium", link)}>{l.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        {/* "Đã thông báo Bộ Công Thương" – shown once Admin → Thông tin chung has the online.gov.vn link (see moit-badge.tsx) */}
        <MoitBadge url={company.moitUrl} className="shrink-0" />
      </div>
    </div>
  );
}

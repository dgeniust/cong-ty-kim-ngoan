import { isRealEmail } from "@/constants/legal";
import { telHref } from "@/lib/verticals";
import type { Settings } from "@/lib/settings/server";

/** "Hotline …, email … hoặc trực tiếp tại …" – the ways to reach the company named in the legal texts. */
export function ContactChannels({ company }: { company: Settings["COMPANY"] }) {
  const email = isRealEmail(company.email) ? company.email : undefined;
  return (
    <ul>
      <li>
        Hotline: <a href={telHref(company.hotline)}>{company.hotline}</a> (7:00 – 17:00, tất cả các ngày);
      </li>
      {email && (
        <li>
          Email: <a href={`mailto:${email}`}>{email}</a>;
        </li>
      )}
      <li>Trực tiếp hoặc gửi văn bản tới trụ sở: {company.address}.</li>
    </ul>
  );
}

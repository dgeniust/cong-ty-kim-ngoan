"use client";

import { useId, useState, useSyncExternalStore } from "react";
import { MessageCircle, Phone, ReceiptText } from "lucide-react";
import { useNotify } from "@/hooks/use-notify";
import { telHref } from "@/lib/verticals";
import { cn } from "@/lib/utils";
import { SIZE_KEY } from "./tyre-hero";

const QTY = ["1 lốp", "2 lốp", "4 lốp", "Nhiều hơn"];
const TIERS = ["Tiết kiệm", "Cân bằng", "Cao cấp", "Cần tư vấn"];
const noop = () => () => {};
const readSize = () => {
  try {
    return window.sessionStorage.getItem(SIZE_KEY) ?? "";
  } catch {
    return "";
  }
};

function Chips({ label, options, value, onChange }: { label: string; options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 text-caption text-v-mute">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            aria-pressed={value === o}
            onClick={() => onChange(o)}
            className={cn("h-10 rounded-full px-4 text-small font-medium transition-colors duration-200", value === o ? "bg-v-accent text-v-on-accent" : "bg-v-bg text-v-fg ring-1 ring-v-line hover:bg-v-tint hover:text-v-on-tint")}
          >
            {o}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * Tyre quote helper: size (pre-filled from the banner lookup) · quantity · tier, then CALL the hotline or send the
 * prepared request on Zalo.
 *
 * CONTACT FORM PAUSED (website messages are stopped, customers call the hotline): the "leave your phone number"
 * field and its "Gửi yêu cầu báo giá" button are commented out below. That form never sent anything – it only
 * copied the text and told the customer "staff will call you", which nobody received. Bring it back only once it
 * posts to `contact.submit` (see components/shared/contact/use-contact-submit.tsx).
 */
export function TyreQuote({ phones, zalo }: { phones: string[]; zalo: string }) {
  const id = useId();
  const n = useNotify();
  const remembered = useSyncExternalStore(noop, readSize, () => "");
  const [size, setSize] = useState<string | null>(null);
  const [qty, setQty] = useState(QTY[2]);
  const [tier, setTier] = useState(TIERS[3]);
  const sizeValue = size ?? remembered;
  const message = `Hỏi giá lốp: cỡ ${sizeValue || "(chưa rõ)"}, ${qty.toLowerCase()}, mức ${tier.toLowerCase()}.`;
  const copyForZalo = () => {
    try {
      navigator.clipboard?.writeText(message).then(() => n.success("Đã chép nội dung hỏi giá", { description: "Dán vào ô chat Zalo để gửi cho Kim Ngoan." })).catch(() => {});
    } catch {}
  };

  return (
    <div className="rounded-2xl border-t-4 border-v-spark bg-v-raise p-6 ring-1 ring-v-line sm:p-8">
      <p className="inline-flex items-center gap-2 text-title font-semibold text-v-fg">
        <ReceiptText className="size-5 text-v-accent" aria-hidden /> Nhận báo giá lốp
      </p>
      <p className="mt-2 text-small leading-relaxed text-v-mute">Gọi hotline, nhân viên báo giá ngay theo cỡ lốp và số lượng. Không biết cỡ lốp? Nhân viên sẽ hỏi đời xe.</p>
      <div className="mt-6 space-y-5">
        <label className="block">
          <span className="mb-2 block text-caption text-v-mute">Cỡ lốp (in trên hông lốp)</span>
          <input
            id={`${id}-size`}
            value={sizeValue}
            onChange={(e) => setSize(e.target.value)}
            placeholder="VD 205/55R16"
            className="h-12 w-full rounded-xl border border-v-line bg-v-bg px-4 text-lead font-semibold tabular-nums text-v-fg outline-none placeholder:font-normal placeholder:text-v-mute focus:border-v-accent"
          />
        </label>
        <Chips label="Số lượng" options={QTY} value={qty} onChange={setQty} />
        <Chips label="Mức lốp" options={TIERS} value={tier} onChange={setTier} />
        {/* CONTACT FORM PAUSED – phone number field + "Gửi yêu cầu báo giá" submit (see the note above):
        <label className="block">
          <span className="mb-2 block text-caption text-v-mute">Số điện thoại *</span>
          <input type="tel" inputMode="tel" autoComplete="tel" value={tel} onChange={(e) => setTel(e.target.value)} placeholder="0909 123 456" />
        </label>
        <button type="submit">Gửi yêu cầu báo giá</button> */}
      </div>
      <div className={cn("mt-7 grid gap-2.5", phones.length > 1 && "sm:grid-cols-2")}>
        {phones.map((p, i) => (
          <a
            key={p}
            href={telHref(p)}
            aria-label={`Gọi báo giá lốp ${p}`}
            className={cn("inline-flex h-13 items-center justify-center gap-2 rounded-full text-body font-semibold tabular-nums transition-colors", i === 0 ? "bg-v-accent text-v-on-accent hover:bg-v-accent-hover" : "bg-v-bg text-v-fg ring-1 ring-v-line hover:bg-v-tint")}
          >
            <Phone className="size-5" aria-hidden /> Gọi {p}
          </a>
        ))}
      </div>
      <a href={zalo} target="_blank" rel="noopener noreferrer" onClick={copyForZalo} className="mt-2.5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-v-tint text-body font-medium text-v-on-tint">
        <MessageCircle className="size-5" aria-hidden /> Gửi cỡ lốp qua Zalo
      </a>
      <p className="mt-3 text-caption text-v-mute">Bấm Zalo: nội dung hỏi giá được chép sẵn, chỉ cần dán và gửi.</p>
    </div>
  );
}

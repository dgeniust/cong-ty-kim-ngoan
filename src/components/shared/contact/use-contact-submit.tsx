"use client";

/**
 * Shared submit logic of the three public contact forms (each keeps its own look).
 *
 * The browser sends the message DIRECTLY to the backend: `POST /api/v1/contact-messages` (public,
 * 5 requests / minute per visitor IP — the backend now sees each visitor's real IP, so one visitor
 * cannot block the others). Nothing passes through or is stored on the website server.
 *
 * Usage:
 *   const send = useContactSubmit("lopxe");
 *   <form onSubmit={(e) => { …; const r = await send(values, e.currentTarget); }}>
 *     <ContactHoneypot />…
 *   </form>
 *
 *     <ContactConsent />   ← required "I agree with the privacy policy" checkbox (Luật BVDLCN 2025)
 *
 * Flow: re-validate with the shared Zod schema → consent ticked? (else the checkbox is focused with a message) →
 * honeypot (bots get a fake success, nothing is sent) → fold email + source page + consent record into `content` →
 * POST (never retried) → `{ ok: true }` or a Vietnamese message for the visitor (details only in the console logger).
 */
import Link from "@/components/shared/link";
import { useId } from "react";
import { LEGAL_VERSION, PRIVACY_PATH } from "@/constants/legal";
import { browserApi } from "@/lib/api/browser";
import { SITE_TYPE_OF } from "@/lib/api/site-map";
import { isApiError } from "@/lib/api/errors";
import { logger } from "@/lib/logger";
import type { VerticalId } from "@/lib/verticals";
import { composeContactContent, contactSubmissionSchema, type ContactField } from "@/validations/contact.schema";

const HONEYPOT = "website";
const CONSENT = "consent";
const CONSENT_MISSING = "Vui lòng đánh dấu đồng ý với Chính sách bảo mật để gửi thông tin.";
const log = logger("Liên hệ");

export type ContactResult = { ok: true; id: number | null } | { ok: false; error: string; field?: ContactField | "consent"; retryAfter?: number };

const NETWORK_ERROR = "Chưa gửi được do mất kết nối. Vui lòng kiểm tra mạng rồi thử lại, hoặc gọi hotline để được hỗ trợ ngay.";

/** Off-screen field bots fill in and people never see (not `display:none`, which some bots skip). */
export function ContactHoneypot() {
  return (
    <div aria-hidden style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
      <label>
        Website
        <input type="text" name={HONEYPOT} tabIndex={-1} autoComplete="off" defaultValue="" />
      </label>
    </div>
  );
}

/**
 * Consent checkbox shown above the submit button of every contact form. Not pre-ticked: the visitor agrees
 * by ticking it (a clear, affirmative act). Colours follow the surrounding text, so it fits every theme.
 */
export function ContactConsent({ className }: { className?: string }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="flex cursor-pointer items-start gap-2.5 text-[13px] leading-relaxed">
        <input
          id={id}
          type="checkbox"
          name={CONSENT}
          required
          onChange={(e) => e.currentTarget.setCustomValidity("")}
          className="mt-0.5 size-[18px] shrink-0 cursor-pointer accent-current"
        />
        <span className="opacity-85">
          Tôi đồng ý cho Kim Ngoan sử dụng họ tên, số điện thoại và lời nhắn này để liên hệ tư vấn, báo giá theo{" "}
          <Link href={PRIVACY_PATH} target="_blank" className="font-semibold underline underline-offset-2">
            Chính sách bảo mật
          </Link>{" "}
          (thông tin được xoá sau 06 tháng).
        </span>
      </label>
    </div>
  );
}

export function useContactSubmit(defaultSite?: VerticalId) {
  return async function send(
    values: { name: string; phone: string; message: string; email?: string; site?: VerticalId },
    form?: HTMLFormElement,
  ): Promise<ContactResult> {
    const trap = form?.elements.namedItem(HONEYPOT);
    const consent = form?.elements.namedItem(CONSENT);
    if (consent instanceof HTMLInputElement && !consent.checked) {
      consent.setCustomValidity(CONSENT_MISSING);
      consent.reportValidity(); // focuses the box and shows the message next to it
      return { ok: false, error: CONSENT_MISSING, field: "consent" };
    }
    const parsed = contactSubmissionSchema.safeParse({
      site: values.site ?? defaultSite,
      name: values.name,
      phone: values.phone,
      email: values.email ?? "",
      message: values.message,
      source: window.location.pathname + window.location.search,
      website: trap instanceof HTMLInputElement ? trap.value : "",
    });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const field = issue?.path[0];
      return { ok: false, error: issue?.message ?? "Thông tin chưa hợp lệ", field: typeof field === "string" ? (field as ContactField) : undefined };
    }
    const data = parsed.data;
    if (data.website) return { ok: true, id: null };

    try {
      const receipt = await browserApi.contact.submit({
        site_id: SITE_TYPE_OF[data.site],
        full_name: data.name,
        phone_number: data.phone,
        // the policy version the visitor agreed to is kept with the message (proof of consent)
        content: composeContactContent({ ...data, consent: consent instanceof HTMLInputElement ? LEGAL_VERSION : undefined }),
      });
      log.success("Đã gửi lời nhắn liên hệ", { id: receipt?.id });
      return { ok: true, id: receipt?.id ?? null };
    } catch (error) {
      if (isApiError(error)) {
        if (error.status === 429) return { ok: false, error: "Bạn đã gửi khá nhiều lời nhắn. Vui lòng thử lại sau 1 phút, hoặc gọi hotline.", retryAfter: 60 };
        if (error.status === 422) return { ok: false, error: "Thông tin chưa hợp lệ. Vui lòng kiểm tra họ tên, số điện thoại và nội dung." };
        if (error.status >= 500) return { ok: false, error: `Hệ thống đang bận, chưa nhận được lời nhắn. Vui lòng thử lại sau ít phút hoặc gọi hotline.${error.requestId ? ` (Mã tra cứu: ${error.requestId})` : ""}` };
      }
      return { ok: false, error: NETWORK_ERROR };
    }
  };
}

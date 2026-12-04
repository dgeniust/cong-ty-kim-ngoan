"use server";

/**
 * Public contact form → backend `POST /api/v1/contact-messages`.
 *
 * Used by the three public forms (hub "Liên hệ nhanh", /phanbon/lien-he, /lopxe|/satthep/lien-he).
 * A Server Action rather than a BFF route because:
 *  - Next.js checks the Origin of every Server Action (built-in CSRF protection for a public form);
 *  - the visitor's IP is known here, so each visitor is throttled separately (lib/contact/contact-throttle.ts)
 *    and the IP is relayed to the backend in `X-Forwarded-For`;
 *  - the extra form fields are folded into `content` server-side (the backend accepts four fields only).
 *
 * Flow: Zod-validate → honeypot → throttle → POST (never retried) → `{ ok: true, id }`, or
 * `{ ok: false, error, field?, retryAfter? }` with a Vietnamese message the form shows as is.
 */
import { headers } from "next/headers";
import { isApiError } from "@/lib/api/errors";
import { SITE_TYPE_OF } from "@/lib/api/site-map";
import { serverApi } from "@/lib/api/server";
import { clientKey } from "@/lib/auth/login-throttle";
import { composeContactContent, contactSubmissionSchema, type ContactField, type ContactSubmission } from "@/validations/contact.schema";
import { releaseContactSlot, takeContactSlot } from "./contact-throttle";

export type ContactResult =
  | { ok: true; id: number | null }
  | { ok: false; error: string; field?: ContactField; retryAfter?: number };

const NETWORK_ERROR = "Chưa gửi được do mất kết nối tới máy chủ. Vui lòng thử lại, hoặc gọi hotline để được hỗ trợ ngay.";

export async function submitContactAction(input: ContactSubmission): Promise<ContactResult> {
  const parsed = contactSubmissionSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue?.path[0];
    return { ok: false, error: issue?.message ?? "Thông tin chưa hợp lệ", field: typeof field === "string" ? (field as ContactField) : undefined };
  }
  const data = parsed.data;

  // Honeypot filled → pretend success so the bot learns nothing; nothing is stored.
  if (data.website) return { ok: true, id: null };

  const h = await headers();
  const key = clientKey(h);
  const wait = takeContactSlot(key);
  if (wait > 0) {
    const minutes = Math.max(1, Math.ceil(wait / 60));
    return { ok: false, error: `Bạn đã gửi khá nhiều lời nhắn. Vui lòng thử lại sau khoảng ${minutes} phút, hoặc gọi hotline.`, retryAfter: wait };
  }

  const relay: Record<string, string> = {};
  if (key !== "unknown") relay["X-Forwarded-For"] = key;
  const ua = h.get("user-agent");
  if (ua) relay["User-Agent"] = ua.slice(0, 300);

  try {
    const receipt = await serverApi.contact.submit(
      {
        site_id: SITE_TYPE_OF[data.site],
        full_name: data.name,
        phone_number: data.phone,
        content: composeContactContent(data),
      },
      { headers: relay },
    );
    return { ok: true, id: receipt?.id ?? null };
  } catch (error) {
    if (isApiError(error)) {
      if (error.status === 429) return { ok: false, error: "Hệ thống đang nhận quá nhiều lời nhắn. Vui lòng thử lại sau 1 phút, hoặc gọi hotline.", retryAfter: 60 };
      if (error.status === 422) return { ok: false, error: "Thông tin chưa hợp lệ. Vui lòng kiểm tra họ tên, số điện thoại và nội dung." };
      // 5xx / network: not the visitor's fault → give the slot back.
      releaseContactSlot(key);
      console.error("[contact] submit failed:", error.status, error.code, error.requestId ?? "");
      return { ok: false, error: NETWORK_ERROR };
    }
    releaseContactSlot(key);
    console.error("[contact] submit failed:", error);
    return { ok: false, error: NETWORK_ERROR };
  }
}

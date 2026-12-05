/**
 * Contact form validation, shared by the three public forms (browser, components/shared/contact).
 *
 * Mirrors `ContactMessageWrite` on the backend, slightly stricter where the site needs it:
 *  - phone: Vietnamese mobile/landline style (0… or +84…, 9–11 digits) — always a subset of the
 *    backend rule "7–15 digits, optional leading +, spaces/()/- allowed, ≤ 32 chars";
 *  - full_name ≤ 160, content ≤ 10 000 characters (the backend limits), never blank.
 * The extra form fields (email, sector, source page) are folded into `content` by `composeContactContent`,
 * because the backend accepts exactly four fields.
 *
 * Uses `zod/mini` (same engine, tree-shakable functional API): these schemas run in the browser on
 * every public page that has a form, and the full `zod` build added ~110 KB of JavaScript there.
 */
import * as z from "zod/mini";
import type { VerticalId } from "@/lib/verticals";

export const CONTACT_LIMITS = { name: 160, content: 10_000, phone: 32, email: 254, source: 300 } as const;

/** Digits only (`"0909 123 456"` → `"0909123456"`). */
export const phoneDigits = (phone: string) => phone.replace(/\D/g, "");

const PHONE_INVALID = "Số điện thoại không hợp lệ (VD: 0909 123 456)";

export const contactPhoneSchema = z.string().check(
  z.trim(),
  z.maxLength(CONTACT_LIMITS.phone, "Số điện thoại quá dài"),
  z.regex(/^(\+84|0)[\d\s().-]+$/, PHONE_INVALID),
  z.refine((v) => {
    const n = phoneDigits(v).replace(/^84/, "0").length;
    return n >= 9 && n <= 11;
  }, PHONE_INVALID),
);

export const contactNameSchema = z.string().check(z.trim(), z.minLength(2, "Vui lòng nhập họ tên"), z.maxLength(CONTACT_LIMITS.name, `Họ tên tối đa ${CONTACT_LIMITS.name} ký tự`));

export const contactEmailSchema = z.union([z.literal(""), z.string().check(z.trim(), z.maxLength(CONTACT_LIMITS.email), z.email("Email không hợp lệ"))]);

/** Free text of a form: trimmed, with optional min / max length. */
export const textSchema = (max: number, maxMessage: string, min?: { length: number; message: string }) =>
  z.string().check(z.trim(), ...(min ? [z.minLength(min.length, min.message)] : []), z.maxLength(max, maxMessage));

/** Payload the public forms send to `submitContactAction`. */
export const contactSubmissionSchema = z.object({
  site: z.enum(["phanbon", "lopxe", "satthep"] satisfies [VerticalId, ...VerticalId[]], "Vui lòng chọn ngành hàng"),
  name: contactNameSchema,
  phone: contactPhoneSchema,
  email: z._default(z.optional(contactEmailSchema), ""),
  message: textSchema(CONTACT_LIMITS.content - 500, "Nội dung quá dài"),
  /** Page the visitor sent the form from (shown to the admin). Same-site paths only. */
  source: z.catch(z.optional(z.string().check(z.maxLength(CONTACT_LIMITS.source), z.regex(/^\/(?!\/)[^\s]*$/))), undefined),
  /** Honeypot: invisible to humans; bots that fill it are silently dropped. */
  website: z._default(z.optional(z.string().check(z.maxLength(500))), ""),
});

export type ContactSubmission = z.input<typeof contactSubmissionSchema>;

/** Field names the forms can highlight. */
export type ContactField = "name" | "phone" | "email" | "message" | "site";

/**
 * Build the backend `content` (plain text) from the form.
 * Lines: the visitor's message (or a default), then the optional details, one per line, so the admin
 * reads everything in one place: "Email: …", "Gửi từ trang: …".
 */
export function composeContactContent(input: { message: string; email?: string; source?: string; consent?: string }) {
  const lines = [input.message.trim() || "Khách để lại số điện thoại, nhờ Kim Ngoan gọi lại tư vấn / báo giá."];
  const extra: string[] = [];
  if (input.email) extra.push(`Email: ${input.email}`);
  if (input.source) extra.push(`Gửi từ trang: ${input.source}`);
  if (input.consent) extra.push(`Chính sách bảo mật: Đã đồng ý (bản ${input.consent})`);
  if (extra.length) lines.push("", "———", ...extra);
  return lines.join("\n").slice(0, CONTACT_LIMITS.content);
}

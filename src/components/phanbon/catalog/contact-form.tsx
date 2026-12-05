"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import * as z from "zod/mini";
import { useNotify } from "@/hooks/use-notify";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ContactConsent, ContactHoneypot, useContactSubmit } from "@/components/shared/contact/use-contact-submit";
import { contactEmailSchema, contactNameSchema, contactPhoneSchema, textSchema } from "@/validations/contact.schema";

const schema = z.object({
  name: contactNameSchema,
  phone: contactPhoneSchema,
  email: contactEmailSchema,
  message: textSchema(9000, "Nội dung quá dài", { length: 10, message: "Nội dung tối thiểu 10 ký tự" }),
});

type Values = z.infer<typeof schema>;
type Errors = Partial<Record<keyof Values, string>>;

/** Fertilizer contact form: validates in the browser, then sends to `POST /api/v1/contact-messages` (site 1) via `submitContactAction`. */
export function ContactForm({ defaultMessage = "" }: { defaultMessage?: string }) {
  const [values, setValues] = useState<Values>({ name: "", phone: "", email: "", message: defaultMessage });
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const n = useNotify();
  const send = useContactSubmit("phanbon");

  const set = (k: keyof Values) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setValues((v) => ({ ...v, [k]: e.target.value }));
    if (errors[k]) setErrors((er) => ({ ...er, [k]: undefined }));
  };

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget; // read before any await: React clears currentTarget after dispatch
    const parsed = schema.safeParse(values);
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) next[issue.path[0] as keyof Values] ??= issue.message;
      setErrors(next);
      n.warning("Vui lòng kiểm tra lại thông tin", { description: Object.values(next)[0] });
      document.getElementById(`contact-${Object.keys(next)[0]}`)?.focus();
      return;
    }
    setStatus("sending");
    const result = await send(parsed.data, form);
    if (!result.ok) {
      setStatus("idle");
      if (result.field && result.field in values) setErrors({ [result.field]: result.error });
      n.error("Chưa gửi được lời nhắn", { description: result.error });
      return;
    }
    setStatus("sent");
    n.success("Đã gửi yêu cầu", { description: `Kim Ngoan sẽ gọi lại số ${values.phone} trong thời gian sớm nhất.` });
  }

  if (status === "sent")
    return (
      <div className="flex flex-col items-center py-10 text-center" role="status">
        <span className="grid size-16 place-items-center rounded-2xl bg-white text-brand-600 shadow-soft">
          <CheckCircle2 className="size-9" aria-hidden />
        </span>
        <h3 className="text-h4 mt-5 font-semibold text-brand-900">Đã gửi lời nhắn</h3>
        <p className="mt-2 max-w-sm text-small text-ink-muted">
          Cảm ơn {values.name}. Kim Ngoan sẽ liên hệ lại với bạn qua số {values.phone} trong thời gian sớm nhất.
        </p>
        <Button
          variant="outline"
          className="mt-6"
          onClick={() => {
            setValues({ name: "", phone: "", email: "", message: "" });
            setStatus("idle");
          }}
        >
          Gửi lời nhắn khác
        </Button>
      </div>
    );

  const field = (k: keyof Values) => ({
    id: `contact-${k}`,
    name: k,
    value: values[k],
    onChange: set(k),
    "aria-invalid": !!errors[k] || undefined,
    "aria-describedby": errors[k] ? `contact-${k}-error` : undefined,
    "aria-required": k !== "email" || undefined,
  });
  const err = (k: keyof Values) =>
    errors[k] ? (
      <p id={`contact-${k}-error`} className="text-caption text-destructive">
        {errors[k]}
      </p>
    ) : null;

  return (
    <form onSubmit={onSubmit} noValidate className="relative space-y-5">
      <ContactHoneypot />
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="contact-name">
            Họ và tên <span className="text-destructive">*</span>
          </Label>
          <Input {...field("name")} autoComplete="name" placeholder="Nguyễn Văn A" />
          {err("name")}
        </div>
        <div className="space-y-2">
          <Label htmlFor="contact-phone">
            Số điện thoại <span className="text-destructive">*</span>
          </Label>
          <Input {...field("phone")} type="tel" autoComplete="tel" inputMode="tel" placeholder="0909 123 456" />
          {err("phone")}
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="contact-email">Email</Label>
        <Input {...field("email")} type="email" autoComplete="email" placeholder="email@example.com" />
        {err("email")}
      </div>
      <div className="space-y-2">
        <Label htmlFor="contact-message">
          Nội dung lời nhắn <span className="text-destructive">*</span>
        </Label>
        <Textarea {...field("message")} rows={5} placeholder="Bạn cần tư vấn sản phẩm cho loại cây trồng nào, diện tích bao nhiêu…" />
        {err("message")}
      </div>
      <ContactConsent className="text-ink" />
      <Button type="submit" variant="sun" size="lg" disabled={status === "sending"} className="w-full sm:w-auto">
        {status === "sending" ? <Loader2 className="animate-spin" /> : <Send />} {status === "sending" ? "Đang gửi…" : "Gửi lời nhắn"}
      </Button>
    </form>
  );
}

"use client";

/**
 * Shared submit logic of the three public contact forms (each keeps its own look).
 *
 * Usage:
 *   const send = useContactSubmit("lopxe");
 *   <form onSubmit={(e) => { …; const r = await send(values, e.currentTarget); }}>
 *     <ContactHoneypot />…
 *   </form>
 *
 * Adds the page the visitor is on (`source`) and the honeypot value, then calls the Server Action
 * `submitContactAction`. A thrown action (offline, deployment switch) becomes a normal `{ ok: false }`.
 */
import { submitContactAction, type ContactResult } from "@/lib/contact/actions";
import type { VerticalId } from "@/lib/verticals";

const HONEYPOT = "website";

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

export function useContactSubmit(defaultSite?: VerticalId) {
  return async function send(
    values: { name: string; phone: string; message: string; email?: string; site?: VerticalId },
    form?: HTMLFormElement,
  ): Promise<ContactResult> {
    const site = values.site ?? defaultSite;
    if (!site) return { ok: false, error: "Vui lòng chọn ngành hàng", field: "site" };
    const trap = form?.elements.namedItem(HONEYPOT);
    try {
      return await submitContactAction({
        site,
        name: values.name,
        phone: values.phone,
        email: values.email ?? "",
        message: values.message,
        source: window.location.pathname + window.location.search,
        website: trap instanceof HTMLInputElement ? trap.value : "",
      });
    } catch {
      return { ok: false, error: "Chưa gửi được do mất kết nối. Vui lòng kiểm tra mạng rồi thử lại, hoặc gọi hotline." };
    }
  };
}

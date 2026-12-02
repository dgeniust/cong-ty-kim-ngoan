"use client";

/**
 * Admin account (new screen, backend only).
 * - POST /api/v1/admin/auth/change-password — existing tokens remain valid, no new token is issued.
 * - GET  /api/v1/admin/auth/login-history  — 20 latest successful logins; location may be an object,
 *   the string "Unknow" or null; device may be null.
 */
import { useState } from "react";
import { KeyRound, Loader2, Monitor, RefreshCw, Smartphone, Tablet } from "lucide-react";
import { useChangePassword, useLoginHistory } from "@/hooks/use-auth";
import { useNotify } from "@/hooks/use-notify";
import { getErrorMessage, isApiError } from "@/lib/api/errors";
import type { LoginHistoryEntry } from "@/types/api";
import { changePasswordSchema } from "@/validations/auth.schema";
import { fieldErrors } from "@/validations/common.schema";
import { BTN_PRIMARY, BTN_TEXT, PageHeader } from "./notion-ui";

const INPUT =
  "w-full rounded-lg border border-hub-line bg-hub-paper px-3 py-2 text-[15px] text-hub-ink outline-none focus:border-hub-blue focus:shadow-[0_0_0_3px_var(--color-hub-blue-tint)] aria-[invalid=true]:border-[#d1242f]";

const when = (iso: string) => new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(iso));

function place(loc: LoginHistoryEntry["location"]) {
  if (!loc) return "Không có dữ liệu";
  if (typeof loc === "string") return loc === "Unknow" ? "Không xác định" : loc;
  return [loc.city, loc.region, loc.country].filter(Boolean).join(", ") || "Không xác định";
}

function device(e: LoginHistoryEntry) {
  const d = e.device;
  const Icon = d?.type === "mobile" ? Smartphone : d?.type === "tablet" ? Tablet : Monitor;
  const text = d ? [d.browser && `${d.browser} ${d.browser_version ?? ""}`.trim(), d.os && `${d.os} ${d.os_version ?? ""}`.trim(), [d.brand, d.model].filter(Boolean).join(" ")].filter(Boolean).join(" · ") : "";
  return { Icon, text: text || "Không xác định" };
}

export function BeAccountPanel() {
  return (
    <>
      <PageHeader icon={<KeyRound />} title="Tài khoản quản trị" description="Đổi mật khẩu và xem lịch sử đăng nhập. Tài khoản được quản lý trên backend." />
      <div className="mx-auto grid max-w-5xl gap-6 px-5 pb-24 sm:px-10 lg:grid-cols-[340px_1fr]">
        <ChangePassword />
        <History />
      </div>
    </>
  );
}

function ChangePassword() {
  const [v, setV] = useState({ current_password: "", new_password: "", confirm_password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const m = useChangePassword();
  const n = useNotify();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const parsed = changePasswordSchema.safeParse(v);
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    try {
      const res = await m.mutateAsync({ current_password: parsed.data.current_password, new_password: parsed.data.new_password });
      n.success(res.message || "Đổi mật khẩu thành công");
      setV({ current_password: "", new_password: "", confirm_password: "" });
    } catch (err) {
      if (isApiError(err) && err.code === "CURRENT_PASSWORD_INCORRECT") setErrors({ current_password: err.message });
      else if (isApiError(err) && err.code === "NEW_PASSWORD_UNCHANGED") setErrors({ new_password: err.message });
      else setFormError(getErrorMessage(err));
    }
  }

  const field = (k: keyof typeof v, label: string, auto: string) => (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-medium text-hub-ink/75">{label}</span>
      <input type="password" autoComplete={auto} className={INPUT} value={v[k]} aria-invalid={!!errors[k]} onChange={(e) => setV((x) => ({ ...x, [k]: e.target.value }))} />
      {errors[k] && <span className="mt-1 block text-[13px] text-[#d1242f]">{errors[k]}</span>}
    </label>
  );

  return (
    <form onSubmit={submit} noValidate className="h-fit space-y-4 rounded-xl border border-hub-line bg-hub-paper p-5">
      <h2 className="text-[17px] font-semibold text-hub-ink">Đổi mật khẩu</h2>
      {field("current_password", "Mật khẩu hiện tại", "current-password")}
      {field("new_password", "Mật khẩu mới", "new-password")}
      {field("confirm_password", "Nhập lại mật khẩu mới", "new-password")}
      <p className="text-[12px] text-hub-ink/50">12–256 ký tự, gồm chữ thường, chữ hoa, số và ký tự đặc biệt.</p>
      {formError && <p role="alert" className="rounded-lg bg-hub-coral-soft px-3 py-2 text-sm text-[#9b2c1f]">{formError}</p>}
      <button type="submit" disabled={m.isPending} className={`${BTN_PRIMARY} w-full`}>
        {m.isPending && <Loader2 className="size-4 animate-spin" />} Cập nhật mật khẩu
      </button>
    </form>
  );
}

function History() {
  const { data, isLoading, isError, error, refetch, isFetching } = useLoginHistory();
  return (
    <div className="overflow-hidden rounded-xl border border-hub-line bg-hub-paper">
      <div className="flex items-center justify-between border-b border-hub-line px-5 py-3">
        <h2 className="text-[15px] font-semibold text-hub-ink">Lịch sử đăng nhập (20 lần gần nhất)</h2>
        <button type="button" className={BTN_TEXT} onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw className={isFetching ? "size-4 animate-spin" : "size-4"} /> Làm mới
        </button>
      </div>
      {isLoading ? (
        <div className="space-y-2 p-4" aria-busy="true">
          {Array.from({ length: 4 }, (_, i) => <div key={i} className="h-8 animate-pulse rounded-md bg-hub-canvas" />)}
        </div>
      ) : isError ? (
        <p role="alert" className="m-4 rounded-lg bg-hub-coral-soft px-3 py-2 text-sm text-[#9b2c1f]">{getErrorMessage(error)}</p>
      ) : !data?.length ? (
        <p className="p-8 text-center text-sm text-hub-ink/50">Chưa có dữ liệu.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="border-b border-hub-line text-left text-[12px] text-hub-ink/50">
                <th className="px-4 py-2 font-medium">Thời điểm</th>
                <th className="px-4 py-2 font-medium">IP / vị trí (ước lượng)</th>
                <th className="px-4 py-2 font-medium">Thiết bị</th>
              </tr>
            </thead>
            <tbody>
              {data.map((e) => {
                const { Icon, text } = device(e);
                return (
                  <tr key={e.id} className="border-b border-hub-line last:border-0">
                    <td className="whitespace-nowrap px-4 py-2 tabular-nums">{when(e.created_at)}</td>
                    <td className="px-4 py-2">
                      <span className="block font-mono text-[12px]">{e.ip_address ?? "—"}</span>
                      <span className="block text-[12px] text-hub-ink/50">{place(e.location)}</span>
                    </td>
                    <td className="px-4 py-2">
                      <span className="inline-flex items-center gap-1.5"><Icon className="size-4 text-hub-ink/50" aria-hidden /> {text}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

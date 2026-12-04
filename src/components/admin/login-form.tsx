"use client";

/**
 * Admin login form. The browser sends the credentials DIRECTLY to the backend
 * (`POST /api/v1/admin/auth/login`, see lib/auth/admin-auth.ts); the website never sees the password.
 * Messages shown here are written for the admin, never technical (details go to the console logger).
 */
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { isApiError } from "@/lib/api/errors";
import { authStatus, login } from "@/lib/auth/admin-auth";
import { logger } from "@/lib/logger";
import { loginSchema } from "@/validations/auth.schema";
import { BTN_PRIMARY } from "./notion-ui";

const INPUT = "w-full rounded-lg border border-hub-line bg-hub-paper px-3 py-2.5 text-[15px] outline-none transition-[border-color,box-shadow] duration-200 focus:border-hub-blue focus:shadow-[0_0_0_3px_var(--color-hub-blue-tint)]";
const log = logger("Đăng nhập");

/** Admin-friendly text for a failed login (the raw error is logged, not shown). */
function loginError(e: unknown): string {
  if (isApiError(e)) {
    if (e.code === "INVALID_CREDENTIALS" || e.status === 401) return "Tên đăng nhập hoặc mật khẩu không đúng, hoặc tài khoản đã bị khoá.";
    if (e.status === 429) return "Bạn đã thử đăng nhập quá nhiều lần. Vui lòng chờ 1 phút rồi thử lại.";
    if (e.status === 422) return "Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.";
    if (e.status === 0) return "Không kết nối được hệ thống. Vui lòng kiểm tra mạng rồi thử lại.";
    if (e.status >= 500) return `Hệ thống đang gặp sự cố, vui lòng thử lại sau ít phút.${e.requestId ? ` (Mã tra cứu: ${e.requestId})` : ""}`;
  }
  return "Chưa đăng nhập được. Vui lòng thử lại.";
}

export function LoginForm({ next, expired }: { next: string; expired?: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // Already signed in in this tab → go straight to the requested page.
  useEffect(() => {
    if (authStatus() === "signed-in") router.replace(next);
  }, [next, router]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const parsed = loginSchema.safeParse({ username: form.get("username"), password: form.get("password") });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Vui lòng nhập tên đăng nhập và mật khẩu");
      return;
    }
    setPending(true);
    setError(null);
    try {
      await login(parsed.data.username, parsed.data.password);
      router.replace(next);
    } catch (err) {
      log.warn("Đăng nhập không thành công", isApiError(err) ? { status: err.status, code: err.code, requestId: err.requestId } : undefined);
      setError(loginError(err));
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
      <div>
        {/* Backend accounts sign in with a username (POST /api/v1/admin/auth/login), not an e-mail. */}
        <label htmlFor="username" className="mb-1.5 block text-[13px] font-medium text-hub-ink/75">Tên đăng nhập</label>
        <input id="username" name="username" type="text" autoComplete="username" autoCapitalize="off" spellCheck={false} required className={INPUT} placeholder="admin" />
      </div>
      <div>
        <label htmlFor="password" className="mb-1.5 block text-[13px] font-medium text-hub-ink/75">Mật khẩu</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className={INPUT} />
      </div>
      {expired && !error && (
        <p role="status" className="rounded-lg bg-hub-marigold-soft px-3 py-2 text-sm text-[#7a5200]">Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.</p>
      )}
      {error && (
        <p role="alert" className="rounded-lg bg-hub-coral-soft px-3 py-2 text-sm text-[#9b2c1f]">{error}</p>
      )}
      <button type="submit" disabled={pending} className={`${BTN_PRIMARY} h-10 w-full`}>
        {pending && <Loader2 className="animate-spin" />} Đăng nhập
      </button>
      <p className="text-center text-xs text-hub-ink/45">Đóng trình duyệt hoặc tab này sẽ tự đăng xuất.</p>
    </form>
  );
}

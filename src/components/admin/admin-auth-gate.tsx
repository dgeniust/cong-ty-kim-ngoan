"use client";

/**
 * Client-side gate of every protected admin page (the website has no server session any more).
 *
 * 1. No refresh token in this tab → go to /admin/login?next=… (nothing of the page is shown).
 * 2. A refresh token exists → obtain a valid access token from the backend first (this proves the
 *    session is still accepted), then show the page.
 *    - backend says 401 → session over → login page with "Phiên đăng nhập đã hết hạn".
 *    - backend unreachable → a retry screen (the admin is not logged out for a network hiccup).
 * 3. While mounted: logging out in this tab (or the session expiring) sends the admin to the login page.
 * 4. Registers the "refresh public pages" hook used after the browser writes products/categories/news.
 *
 * The real protection is the backend: every admin API call needs the bearer token, and the admin pages'
 * HTML contains only public data (drafts and messages are fetched by the browser with the token).
 */
import { useEffect, useState } from "react";
import { Loader2, WifiOff } from "lucide-react";
import { refreshPublicCacheAction } from "@/app/admin/actions";
import { redirectToLogin, setAfterAdminWrite } from "@/lib/api/browser-transport";
import { REVALIDATE, type AdminResource } from "@/lib/api/cache";
import { getErrorMessage, isApiError } from "@/lib/api/errors";
import { getAccessToken, lastLogoutReason } from "@/lib/auth/admin-auth";
import { useAdminAuth } from "@/hooks/use-admin-auth";
import { logger } from "@/lib/logger";
import { BTN_PRIMARY } from "./notion-ui";

const log = logger("Phiên đăng nhập");

/** Wait before the single retry of a failed public-cache refresh. */
const REFRESH_RETRY_MS = 2_000;
/** Longest delay before visitors see a change when the refresh failed: the cache lifetime (lib/api/cache.ts). */
function lifetimeLabel(resource: AdminResource): string {
  const s = resource === "image_common" ? REVALIDATE.imageCommon : REVALIDATE[resource];
  return s >= 86_400 ? `${Math.round(s / 86_400)} ngày` : s >= 3_600 ? `${Math.round(s / 3_600)} giờ` : `${Math.round(s / 60)} phút`;
}

export function AdminAuthGate({ children }: { children: React.ReactNode }) {
  const { status } = useAdminAuth();
  const [state, setState] = useState<"checking" | "ready" | { error: string }>("checking");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (status === "unknown") return;
    if (status === "signed-out") {
      redirectToLogin(lastLogoutReason() === "expired" ? "expired" : "required");
      return;
    }
    let alive = true;
    getAccessToken()
      .then(() => alive && setState("ready"))
      .catch((e) => {
        if (!alive) return;
        if (isApiError(e) && e.code === "SESSION_EXPIRED") redirectToLogin("expired");
        else {
          log.error("Không kiểm tra được phiên đăng nhập", { code: isApiError(e) ? e.code : "UNKNOWN" });
          setState({ error: getErrorMessage(e) });
        }
      });
    return () => {
      alive = false;
    };
  }, [status, attempt]);

  useEffect(() => {
    // Runs only AFTER the backend confirmed the write. The data is saved either way: a failing refresh is retried
    // once and then reported – the write itself is never repeated.
    const refresh = async (resource: AdminResource) => refreshPublicCacheAction(await getAccessToken(), resource);
    setAfterAdminWrite((resource) =>
      refresh(resource)
        .catch(() => new Promise((r) => setTimeout(r, REFRESH_RETRY_MS)).then(() => refresh(resource)))
        .catch(() => log.warn(`Đã lưu, nhưng chưa làm mới được trang công khai – thay đổi sẽ hiện chậm nhất sau ${lifetimeLabel(resource)}. Lưu lại lần nữa để làm mới ngay.`)),
    );
    return () => setAfterAdminWrite(null);
  }, []);

  if (state === "ready" && status === "signed-in") return <>{children}</>;
  if (typeof state === "object") {
    return (
      <div role="alert" className="mx-auto mt-24 max-w-sm px-6 text-center">
        <WifiOff className="mx-auto size-8 text-hub-ink/40" aria-hidden />
        <p className="mt-3 font-medium text-hub-ink">Chưa kết nối được hệ thống quản trị</p>
        <p className="mt-1 text-sm text-hub-ink-soft">{state.error}</p>
        <button type="button" className={`${BTN_PRIMARY} mt-5`} onClick={() => { setState("checking"); setAttempt((n) => n + 1); }}>
          Thử lại
        </button>
      </div>
    );
  }
  return (
    <div className="grid min-h-[50vh] place-items-center" aria-busy="true">
      <p className="flex items-center gap-2 text-sm text-hub-ink-soft">
        <Loader2 className="size-4 animate-spin" aria-hidden /> Đang kiểm tra phiên đăng nhập…
      </p>
    </div>
  );
}

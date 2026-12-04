/**
 * Call a website Server Action that needs the admin's access token (settings, page copy, local articles).
 *
 * Flow: take a fresh token from lib/auth/admin-auth.ts → call → if the action answers FORBIDDEN (token
 * rejected by the backend), renew the token ONCE and call again → still rejected → session is over:
 * redirect to the login page. Network trouble while renewing is returned as a normal error result.
 */
import { getAccessToken } from "@/lib/auth/admin-auth";
import { redirectToLogin } from "@/lib/api/browser-transport";
import { isApiError } from "@/lib/api/errors";

type Result = { ok: boolean; error?: string; code?: string };

type Failure = { ok: false; error: string; code?: undefined; fieldErrors?: undefined };

export async function withAdminToken<R extends Result>(call: (token: string) => Promise<R>): Promise<R | Failure> {
  let token: string;
  try {
    token = await getAccessToken();
  } catch (e) {
    if (isApiError(e) && e.code === "SESSION_EXPIRED") {
      redirectToLogin("expired");
      return { ok: false, error: e.message };
    }
    return { ok: false, error: isApiError(e) ? e.message : "Không kết nối được hệ thống. Vui lòng thử lại." };
  }
  const first = await call(token);
  if (first.ok || first.code !== "FORBIDDEN") return first;
  try {
    const second = await call(await getAccessToken(true));
    if (!second.ok && second.code === "FORBIDDEN") redirectToLogin("expired");
    return second;
  } catch (e) {
    if (isApiError(e) && e.code === "SESSION_EXPIRED") redirectToLogin("expired");
    return first;
  }
}

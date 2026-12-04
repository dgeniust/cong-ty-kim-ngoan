/**
 * Contact message endpoints (backend tag `contact_messages`).
 *
 * The public POST is called SERVER-side only (Server Action `submitContactAction`), so the site can
 * throttle per visitor and relay the visitor's IP. The admin endpoints are reached from the browser
 * through the BFF allowlist (lib/api/bff-policy.ts), which injects the bearer token.
 */
import { API_PREFIX } from "@/lib/api/constants";
import { seg, type ApiTransport } from "@/lib/api/http";
import type { ContactMessage, ContactMessageListQuery, ContactMessagePage, ContactMessageReceipt, ContactMessageWrite } from "@/types/api";

/** Contact endpoints bound to a transport (server or browser). */
export function createContactService(t: ApiTransport) {
  return {
    /**
     * Endpoint & Method: `POST /api/v1/contact-messages` — "Gửi lời nhắn liên hệ" (Public).
     * Input: JSON `ContactMessageWrite` (all four fields required, nothing else allowed).
     * Output: `201 { id, created_at }`. Errors: 422, 429 (5 req/min/IP, invalid ones included), 500.
     * Flow: never retried (not idempotent); `headers` lets the server relay the visitor's IP / UA.
     */
    submit(body: ContactMessageWrite, opts: { signal?: AbortSignal; headers?: Record<string, string> } = {}) {
      return t.request<ContactMessageReceipt>({ method: "POST", path: `${API_PREFIX}/contact-messages`, body, signal: opts.signal, cache: "no-store", headers: opts.headers });
    },

    /**
     * Endpoint & Method: `GET /api/v1/admin/contact-messages` — "Danh sách lời nhắn" (Access JWT).
     * Input: `ContactMessageListQuery`. Output: `200 ContactMessagePage`, newest first. Errors: 401, 422, 500.
     */
    adminList(query: ContactMessageListQuery = {}, signal?: AbortSignal) {
      return t.request<ContactMessagePage>({ path: `${API_PREFIX}/admin/contact-messages`, query: { ...query }, signal, auth: true });
    },

    /**
     * Endpoint & Method: `GET /api/v1/admin/contact-messages/{id}` — "Chi tiết lời nhắn" (Access JWT).
     * Output: `200 ContactMessage` (does NOT mark it as read). Errors: 401, 404, 500.
     */
    getAdmin(id: number, signal?: AbortSignal) {
      return t.request<ContactMessage>({ path: `${API_PREFIX}/admin/contact-messages/${seg(id)}`, signal, auth: true });
    },

    /**
     * Endpoint & Method: `PATCH /api/v1/admin/contact-messages/{id}` — "Cập nhật trạng thái đã xem" (Access JWT).
     * Input: `{ is_read }`. Output: `200 ContactMessage` (idempotent). Errors: 401, 404, 422, 500.
     */
    setRead(id: number, isRead: boolean) {
      return t.request<ContactMessage>({ method: "PATCH", path: `${API_PREFIX}/admin/contact-messages/${seg(id)}`, body: { is_read: isRead }, auth: true });
    },

    /**
     * Endpoint & Method: `DELETE /api/v1/admin/contact-messages/{id}` — "Xóa lời nhắn" (Access JWT).
     * Output: `204`. Errors: 401, 404, 500.
     */
    remove(id: number) {
      return t.request<void>({ method: "DELETE", path: `${API_PREFIX}/admin/contact-messages/${seg(id)}`, auth: true });
    },
  };
}

export type ContactService = ReturnType<typeof createContactService>;

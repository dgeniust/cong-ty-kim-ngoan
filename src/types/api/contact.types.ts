/**
 * Contact messages ("Lời nhắn liên hệ") — backend tag `contact_messages`.
 *
 * Endpoints: `POST /api/v1/contact-messages` (public, 5 req/min/IP incl. invalid ones),
 * `GET /api/v1/admin/contact-messages`, `GET|PATCH|DELETE /api/v1/admin/contact-messages/{id}` (access JWT).
 * Schemas: `ContactMessageWrite`, `ContactMessageReceipt`, `ContactMessage`, `ContactMessagePage`, `ContactMessageRead`.
 *
 * `site_id` uses the same numbering as `site_type`: 1 = phân bón, 2 = sắt thép, 3 = lốp xe.
 */
import type { IsoDateTime, Paginated, SiteType } from "./common.types";

/** Body of the public `POST /api/v1/contact-messages` (no extra fields: `additionalProperties: false`). */
export interface ContactMessageWrite {
  site_id: SiteType;
  /** 7–15 digits; may start with `+` and contain spaces, `()` and `-`; at most 32 characters. */
  phone_number: string;
  /** 1–160 characters, not only whitespace. */
  full_name: string;
  /** 1–10 000 characters, not only whitespace. Plain text. */
  content: string;
}

/** `201` answer of the public POST: only a receipt, the message itself is never readable publicly. */
export interface ContactMessageReceipt {
  id: number;
  created_at: IsoDateTime;
}

/** A stored message (admin endpoints). */
export interface ContactMessage extends ContactMessageWrite {
  id: number;
  /** `true` = seen. GET never flips it; use PATCH. */
  is_read: boolean;
  created_at: IsoDateTime;
  updated_at: IsoDateTime;
}

export type ContactMessagePage = Paginated<ContactMessage>;

/**
 * Query of `GET /api/v1/admin/contact-messages` (newest first, `per_page` ≤ 100).
 * `phone_number` is an EXACT match on the stored string. `period` cannot be combined with
 * `created_from` / `created_to` (both inclusive; plain dates are UTC days).
 */
export interface ContactMessageListQuery {
  page?: number;
  per_page?: number;
  site_id?: SiteType;
  phone_number?: string;
  is_read?: boolean;
  created_from?: string;
  created_to?: string;
  period?: "today" | "last_7_days";
}

/** Body of `PATCH /api/v1/admin/contact-messages/{id}`. */
export interface ContactMessageReadUpdate {
  is_read: boolean;
}

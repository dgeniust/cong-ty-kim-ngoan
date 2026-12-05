/**
 * Legal pages (Chính sách bảo mật, Điều khoản sử dụng) – fixed facts shared by the pages, the footers and the
 * contact forms. The company details shown with them (name, tax id, address, phones, e-mail) come from
 * Admin → Thông tin chung (common key "web.settings", defaults in lib/verticals.ts → COMPANY).
 *
 * ⚠ The texts are a template prepared for the website notice to the Ministry of Industry and Trade
 * (online.gov.vn). Have them reviewed by the company's legal adviser and update LEGAL_UPDATED_AT /
 * LEGAL_VERSION whenever a sentence changes – the contact forms record which version a visitor agreed to.
 */

export const PRIVACY_PATH = "/chinh-sach-bao-mat";
export const TERMS_PATH = "/dieu-khoan-su-dung";

export const LEGAL_LINKS = [
  { href: PRIVACY_PATH, label: "Chính sách bảo mật" },
  { href: TERMS_PATH, label: "Điều khoản sử dụng" },
] as const;

/** Date the current texts take effect (ISO, shown as dd/mm/yyyy). */
export const LEGAL_UPDATED_AT = "2026-12-05";
/** Short version tag stored with each contact message as proof of consent. */
export const LEGAL_VERSION = "05/12/2026";

/** Contact messages are deleted this many months after they arrive (admin → Lời nhắn liên hệ enforces it). */
export const RETENTION_MONTHS = 6;

/** Laws in force that the texts rely on (12/2026). */
export const LEGAL_BASIS = [
  "Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 (hiệu lực từ 01/01/2026)",
  "Nghị định số 356/2025/NĐ-CP quy định chi tiết Luật Bảo vệ dữ liệu cá nhân (thay thế Nghị định 13/2023/NĐ-CP)",
  "Luật Thương mại điện tử số 122/2025/QH15 (hiệu lực từ 01/07/2026)",
  "Nghị định số 248/2026/NĐ-CP quy định chi tiết Luật Thương mại điện tử (thay thế Nghị định 52/2013/NĐ-CP và Nghị định 85/2021/NĐ-CP)",
  "Luật Bảo vệ quyền lợi người tiêu dùng số 19/2023/QH15",
] as const;

/** dd/mm/yyyy of an ISO date, without time-zone surprises. */
export function formatLegalDate(iso: string) {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

/** Placeholder e-mails (example.com …) are not shown as a way to reach the company. */
export function isRealEmail(email: string | undefined): email is string {
  return !!email && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) && !/@example\.(com|org|net)$/i.test(email);
}

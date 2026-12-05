/**
 * Slot "Đã thông báo Bộ Công Thương".
 *
 * HOW TO TURN IT ON (no code change needed):
 *  1. Submit the website notice on online.gov.vn (Cổng Dịch vụ công quốc gia / Hệ thống quản lý hoạt động
 *     thương mại điện tử) with the links to /chinh-sach-bao-mat and /dieu-khoan-su-dung.
 *  2. When the notice is confirmed, copy the verification link the Ministry gives
 *     (e.g. http://online.gov.vn/Home/WebDetails/12345).
 *  3. Admin → Thông tin chung → "Link xác nhận Bộ Công Thương" → paste → Lưu.
 * The badge then appears in every footer (hub, phân bón, lốp xe, sắt thép) and links to that page.
 *
 * The image is the official logo served by online.gov.vn (the same file as in the Ministry's embed snippet) –
 * it is not redrawn here. Rendered as a plain <img> because next/image would re-host it.
 * Until the link is set nothing is rendered, so the site never claims a notice it does not have.
 */
const MOIT_LOGO = "https://online.gov.vn/Content/EndUser/LogoCCDVSaleNoti/logoSaleNoti.png";

export function MoitBadge({ url, className }: { url?: string; className?: string }) {
  if (!url) return null;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className={className} title="Xác thực thông báo website với Bộ Công Thương">
      {/* eslint-disable-next-line @next/next/no-img-element -- official badge hosted by online.gov.vn */}
      <img src={MOIT_LOGO} alt="Đã thông báo Bộ Công Thương" width={150} height={57} loading="lazy" className="h-12 w-auto" />
    </a>
  );
}

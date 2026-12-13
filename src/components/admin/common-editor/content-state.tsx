/**
 * Shared state notices of the website-content editors (Admin → Nội dung website, Thông tin chung, Nội dung chuyên trang).
 * Server-safe (no hooks): used by server pages and client forms alike.
 *
 * Why: when the backend cannot be read, the editors must NOT open a form filled with defaults – saving it would
 * overwrite the real content with empty/default data. Invalid saved data is shown, but flagged.
 */
import { AlertTriangle, RefreshCw, WifiOff } from "lucide-react";
import type { AdminContentState } from "@/lib/common/state";
import { BTN_PRIMARY, PageHeader } from "../notion-ui";

/** Full-width notice replacing the form when the backend could not be read. */
export function ContentUnreachable({ what, title }: { what: string; title?: string }) {
  return (
    <>
    {title && <PageHeader icon={<WifiOff />} title={title} />}
    <div role="alert" className="mx-auto max-w-5xl px-5 pb-28 sm:px-10">
      <div className="rounded-xl border border-[#f0c5bf] bg-hub-coral-soft p-5 text-[#7a2418]">
        <p className="flex items-center gap-2 font-semibold">
          <WifiOff className="size-4" aria-hidden /> Chưa đọc được {what} từ hệ thống
        </p>
        <p className="mt-1 text-sm">
          Để tránh lưu đè nội dung thật bằng nội dung trống, màn hình chỉnh sửa tạm khoá. Kiểm tra kết nối rồi tải lại trang.
        </p>
        {/* a plain link = full reload, which reads the backend again */}
        <a href="" className={`${BTN_PRIMARY} mt-4`}>
          <RefreshCw /> Tải lại
        </a>
      </div>
    </div>
    </>
  );
}

/** Banner above a form for states that need the editor's attention ("invalid", "empty"). */
export function ContentStateNotice({ state }: { state: AdminContentState }) {
  if (state === "invalid")
    return (
      <p role="alert" className="mb-4 flex gap-2 rounded-lg bg-[#fff4d6] px-3 py-2 text-sm text-[#7a5300]">
        <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
        Nội dung đã lưu trên hệ thống không còn hợp lệ với website, nên website đang hiện bản hợp lệ gần nhất. Form bên dưới bắt đầu từ bản đó: sửa rồi bấm Lưu để thay, hoặc khôi phục một phiên bản cũ ở mục Lịch sử.
      </p>
    );
  if (state === "empty")
    return <p className="mb-4 rounded-lg bg-hub-canvas px-3 py-2 text-sm text-hub-ink/70">Nhóm này đang được lưu là trống (null): website hiện “Chưa có nội dung”.</p>;
  return null;
}

const fmt = (iso: string) => new Date(iso).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Asia/Ho_Chi_Minh" });

/** "Phiên bản 3 · cập nhật 10/12/2026 10:00 · Admin #1" – or the default-content line when not stored. */
export function ContentVersionLine({ version, updatedAt, updatedBy }: { version: number | null; updatedAt: string | null; updatedBy?: number | null }) {
  if (version === null || !updatedAt) return <span>Chưa có nội dung trên hệ thống – website đang để trống</span>;
  return (
    <span>
      Đã lưu trên hệ thống · phiên bản {version} · cập nhật {fmt(updatedAt)}
      {updatedBy != null && ` · Admin #${updatedBy}`}
    </span>
  );
}

export { fmt as formatContentTime };

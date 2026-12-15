import { Toaster } from "@/components/ui/sonner";
import { ImageKeyProvider } from "@/components/shared/image-key-context";

/**
 * Whole admin (login, preview, protected screens): the toast viewport is mounted at once here – admin screens can
 * report an error while they load, and sonner drops toasts raised before its viewport exists. Public pages load
 * the viewport lazily instead (components/ui/lazy-toaster.tsx). ImageKeyProvider: see components/shared/image-key-context.tsx.
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {/* image fields may hold a Thư viện ảnh key: thumbnails and previews resolve them in one batched request */}
      <ImageKeyProvider>{children}</ImageKeyProvider>
      <Toaster />
    </>
  );
}

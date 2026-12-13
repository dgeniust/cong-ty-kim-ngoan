import { Toaster } from "@/components/ui/sonner";

/**
 * Whole admin (login, preview, protected screens): the toast viewport is mounted at once here – admin screens can
 * report an error while they load, and sonner drops toasts raised before its viewport exists. Public pages load
 * the viewport lazily instead (components/ui/lazy-toaster.tsx).
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <Toaster />
    </>
  );
}

import type { Metadata } from "next";
import { AdminAuthGate } from "@/components/admin/admin-auth-gate";
import { AdminShell } from "@/components/admin/admin-shell";
import { QueryProvider } from "@/components/providers/query-provider";

export const metadata: Metadata = { title: { absolute: "Quản trị · Kim Ngoan" }, robots: { index: false, follow: false } };

/**
 * Protected admin area. The website keeps no session: `AdminAuthGate` (browser) checks the admin's
 * token with the backend before showing anything, and every admin API call is authorised by the backend.
 * Sidebar counts (products and articles) are read by the shell in the browser from the backend (drafts included),
 * so they follow every change at once; this layout reads nothing and never waits on the backend.
 */
export default function ProtectedLayout({ children }: { children: React.ReactNode }) {
  return (
    <QueryProvider>
      <AdminAuthGate>
        <AdminShell>
          {children}
        </AdminShell>
      </AdminAuthGate>
    </QueryProvider>
  );
}

import type { Metadata } from "next";
import { AdminAuthGate } from "@/components/admin/admin-auth-gate";
import { AdminShell } from "@/components/admin/admin-shell";
import { QueryProvider } from "@/components/providers/query-provider";
import { countArticles } from "@/lib/articles/server";

export const metadata: Metadata = { title: { absolute: "Quản trị · Kim Ngoan" }, robots: { index: false, follow: false } };

/**
 * Protected admin area. The website keeps no session: `AdminAuthGate` (browser) checks the admin's
 * token with the backend before showing anything, and every admin API call is authorised by the backend.
 * This server layout only reads PUBLIC data (article counts); product counts are read by the shell from the
 * admin API in the browser (drafts included).
 */
export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  // Sidebar counts must never take the whole admin down when the backend fails (the pages show the error).
  const zero = () => ({ published: 0, drafts: 0, total: 0 });
  const [apb, alx, ast] = await Promise.all([
    countArticles("phanbon").catch(zero),
    countArticles("lopxe").catch(zero),
    countArticles("satthep").catch(zero),
  ]);
  return (
    <QueryProvider>
      <AdminAuthGate>
        <AdminShell articleCounts={{ phanbon: apb.total, lopxe: alx.total, satthep: ast.total }}>
          {children}
        </AdminShell>
      </AdminAuthGate>
    </QueryProvider>
  );
}

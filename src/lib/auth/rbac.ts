/**
 * Role-based access control helpers.
 *
 * The backend currently has a single principal type (active admin) and no role matrix
 * (§6.2: "chưa có hợp đồng ma trận nhiều role cho FE"). We still model roles explicitly so
 * that adding EDITOR/VIEWER later only means extending `AdminRole` and `PERMISSIONS`.
 */
import type { AdminRole } from "@/types/api";

export type Permission = "content:read" | "content:write" | "account:manage";

const PERMISSIONS: Record<AdminRole, readonly Permission[]> = {
  ADMIN: ["content:read", "content:write", "account:manage"],
};

/** `true` when the session exists and has exactly `role`. */
export function hasRole(session: { role: string } | null | undefined, role: AdminRole): boolean {
  return session?.role === role;
}

/** `true` when the session's role grants `permission` (see PERMISSIONS above). */
export function can(session: { role: string } | null | undefined, permission: Permission): boolean {
  if (!session) return false;
  return (PERMISSIONS[session.role as AdminRole] ?? []).includes(permission);
}

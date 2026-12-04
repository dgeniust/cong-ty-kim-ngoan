"use client";

/**
 * React view of the admin session kept in this tab (lib/auth/admin-auth.ts).
 * `status`: "unknown" during server render / first paint, then "signed-in" | "signed-out".
 */
import { useSyncExternalStore } from "react";
import { authStatus, currentUsername, onAuthChange, type AuthStatus } from "@/lib/auth/admin-auth";

const serverSnapshot = (): AuthStatus => "unknown";

export function useAdminAuth() {
  const status = useSyncExternalStore(onAuthChange, authStatus, serverSnapshot);
  const username = useSyncExternalStore(onAuthChange, currentUsername, () => "");
  return { status, username };
}

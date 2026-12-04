"use client";

import { useAdminAuth } from "@/hooks/use-admin-auth";

/** "Chào buổi sáng, <username>" — the username lives in this tab's session (lib/auth/admin-auth.ts). */
export function AdminGreeting({ greet, className }: { greet: string; className?: string }) {
  const { username } = useAdminAuth();
  return (
    <p className={className}>
      {greet}
      {username ? `, ${username}` : ""}
    </p>
  );
}

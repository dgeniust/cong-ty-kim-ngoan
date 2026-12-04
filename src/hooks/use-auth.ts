"use client";

/** Admin account hooks (change password, login history) — browser → backend with the bearer token. */
import { useMutation, useQuery } from "@tanstack/react-query";
import { browserApi } from "@/lib/api/browser";
import type { ChangePasswordRequest } from "@/types/api";
import { queryKeys } from "./query-keys";

/** `GET /api/v1/admin/auth/login-history` — 20 latest successful logins. */
export function useLoginHistory() {
  return useQuery({
    queryKey: queryKeys.auth.loginHistory,
    queryFn: ({ signal }) => browserApi.auth.loginHistory(signal),
    staleTime: 30_000,
  });
}

/** `POST /api/v1/admin/auth/change-password`. Existing tokens remain valid afterwards (§4). */
export function useChangePassword() {
  return useMutation({ meta: { silent: true }, mutationFn: (body: ChangePasswordRequest) => browserApi.auth.changePassword(body) });
}

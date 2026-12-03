"use client";

import { useState } from "react";
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { toast } from "sonner";
import { getErrorMessage, isAbortError } from "@/lib/api/errors";
import { isRetryableError } from "@/lib/api/retry";

/**
 * React Query client for the admin area.
 * - Request de-duplication: identical query keys share one in-flight request.
 * - Retries: the transport already retries idempotent GETs; React Query adds none on top
 *   (avoids multiplicative retries) except one more for transient errors. Mutations never retry.
 * - Background query errors surface as toasts; aborted requests are silent.
 */
export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: (count, error) => count < 1 && isRetryableError(error),
            refetchOnWindowFocus: true,
            staleTime: 15_000,
          },
          mutations: { retry: false },
        },
        queryCache: new QueryCache({
          onError: (error, query) => {
            if (isAbortError(error) || query.state.data !== undefined) return;
            if (query.queryKey[0] === "slug-check") return;
            toast.error(getErrorMessage(error));
          },
        }),
        mutationCache: new MutationCache({
          onError: (error, _vars, _ctx, mutation) => {
            // Forms that render the error inline opt out via `meta: { silent: true }`.
            if (mutation.meta?.silent || isAbortError(error)) return;
            toast.error(getErrorMessage(error));
          },
        }),
      })
  );
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

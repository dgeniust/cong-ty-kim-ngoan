"use client";

/**
 * Contact-message queries & mutations for the admin inbox (browser → backend, bearer token).
 *
 * - List: `GET /api/v1/admin/contact-messages` (newest first), polled every 60 s ONLY while the inbox page
 *   (/admin/lien-he) is open – no other admin page calls the contact API in a loop.
 * - Detail: `GET …/{id}` when a message is opened (the list copy may be stale, or the message deleted → 404).
 * - Read state: `PATCH …/{id} { is_read }`. The UI changes only AFTER the backend confirmed it (contract §10.3):
 *   on error the previous state simply stays.
 * - Delete: `DELETE …/{id}`, removed optimistically and rolled back on error.
 * Every change also fires `CONTACT_CHANGED_EVENT`, so the sidebar's unread badge refreshes at once.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { browserApi } from "@/lib/api/browser";
import { isApiError } from "@/lib/api/errors";
import type { ContactMessage, ContactMessageListQuery, ContactMessagePage } from "@/types/api";
import { queryKeys } from "./query-keys";

/** Window event telling the sidebar badge to refetch the unread count. */
export const CONTACT_CHANGED_EVENT = "kn-contact-changed";
export const announceContactChange = () => window.dispatchEvent(new Event(CONTACT_CHANGED_EVENT));
const announce = announceContactChange;

export function useContactMessages(query: ContactMessageListQuery) {
  return useQuery({
    queryKey: queryKeys.contact.list(query),
    queryFn: async ({ signal }) => {
      const page = await browserApi.contact.adminList(query, signal);
      announce(); // keep the sidebar badge in step with what the inbox just loaded
      return page;
    },
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    staleTime: 15_000,
  });
}

type Snapshot = [readonly unknown[], ContactMessagePage | undefined][];

/** Apply `fn` to every cached list page; returns the previous values for rollback. */
function patchLists(qc: ReturnType<typeof useQueryClient>, fn: (page: ContactMessagePage) => ContactMessagePage): Snapshot {
  const snapshot = qc.getQueriesData<ContactMessagePage>({ queryKey: queryKeys.contact.lists });
  qc.setQueriesData<ContactMessagePage>({ queryKey: queryKeys.contact.lists }, (old) => (old ? fn(old) : old));
  return snapshot;
}

/** One message, read fresh when it is opened. A 404 (deleted, or removed after the 6-month retention) is not retried. */
export function useContactMessage(id: number | null) {
  return useQuery({
    queryKey: queryKeys.contact.detail(id ?? 0),
    queryFn: ({ signal }) => browserApi.contact.getAdmin(id!, signal),
    enabled: id !== null,
    retry: (count, error) => !(isApiError(error) && error.status === 404) && count < 1,
    staleTime: 15_000,
  });
}

/** `true` when the message no longer exists on the backend. */
export const isGoneError = (error: unknown) => isApiError(error) && error.status === 404;

export function useSetContactRead() {
  const qc = useQueryClient();
  return useMutation({
    meta: { silent: true },
    mutationFn: ({ id, isRead }: { id: number; isRead: boolean }) => browserApi.contact.setRead(id, isRead),
    // no optimistic change: lists and the opened message take the backend's answer
    onSuccess: (msg: ContactMessage) => {
      patchLists(qc, (p) => ({ ...p, items: p.items.map((m) => (m.id === msg.id ? msg : m)) }));
      qc.setQueryData(queryKeys.contact.detail(msg.id), msg);
    },
    onSettled: () => {
      announce();
      // A status filter ("Chưa xem") may no longer match: refresh lists in the background.
      void qc.invalidateQueries({ queryKey: queryKeys.contact.lists, refetchType: "inactive" });
    },
  });
}

export function useDeleteContact() {
  const qc = useQueryClient();
  return useMutation({
    meta: { silent: true },
    mutationFn: (id: number) => browserApi.contact.remove(id),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: queryKeys.contact.lists });
      return { snapshot: patchLists(qc, (p) => ({ ...p, total: Math.max(0, p.total - 1), items: p.items.filter((m) => m.id !== id) })) };
    },
    onError: (_e, _id, ctx) => ctx?.snapshot.forEach(([key, data]) => qc.setQueryData(key, data)),
    onSettled: () => {
      announce();
      void qc.invalidateQueries({ queryKey: queryKeys.contact.lists });
    },
  });
}

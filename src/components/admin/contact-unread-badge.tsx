"use client";

/**
 * Unread counter next to "Lời nhắn liên hệ" in the admin sidebar.
 * Reads `GET /api/v1/admin/contact-messages?is_read=false&per_page=1` → `total`, every 60 s, when the tab
 * regains focus, and right after the inbox changes something (`CONTACT_CHANGED_EVENT`). Errors are
 * silent: the badge simply hides (the inbox itself shows the error).
 */
import { useEffect, useState } from "react";
import { browserApi } from "@/lib/api/browser";
import { CONTACT_CHANGED_EVENT } from "@/hooks/use-contact-messages";

/** Unread count, polled once per admin shell (the sidebar is rendered twice: desktop + mobile drawer). */
export function useContactUnread() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let alive = true;
    let ctrl: AbortController | null = null;
    const load = async () => {
      ctrl?.abort();
      ctrl = new AbortController();
      try {
        const page = await browserApi.contact.adminList({ is_read: false, per_page: 1 }, ctrl.signal);
        if (alive) setCount(page.total);
      } catch {
        /* hidden on error */
      }
    };
    void load();
    const timer = window.setInterval(load, 60_000);
    const onFocus = () => document.visibilityState === "visible" && load();
    window.addEventListener(CONTACT_CHANGED_EVENT, load);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      alive = false;
      ctrl?.abort();
      window.clearInterval(timer);
      window.removeEventListener(CONTACT_CHANGED_EVENT, load);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, []);

  return count;
}

export function ContactUnreadBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span
      className="ml-auto min-w-5 rounded-full bg-hub-blue px-1.5 text-center text-[11px] font-semibold leading-5 text-white tabular-nums"
      aria-label={`${count} lời nhắn chưa xem`}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

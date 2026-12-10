"use client";

/**
 * Admin inbox for the public contact forms ("Lời nhắn liên hệ").
 *
 * Backend: GET /api/v1/admin/contact-messages (filters: site_id, is_read, period, phone_number — exact),
 *          PATCH …/{id} { is_read }, DELETE …/{id}; called by the browser with the bearer token.
 *
 * Layout: filters on top; list (left) + reading pane (right) on wide screens, list then a full-width
 * reading sheet on phones. Opening an unread message marks it as read (the backend GET never does);
 * "Đánh dấu chưa xem" undoes it. The list refreshes every 60 s, so new messages show up on their own.
 */
import { ContactRetention } from "./contact-retention";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Copy, Inbox, Loader2, Mail, MailOpen, MessageCircle, Phone, RefreshCw, Search, Trash2, X } from "lucide-react";
import { isGoneError, useContactMessage, useContactMessages, useDeleteContact, useSetContactRead } from "@/hooks/use-contact-messages";
import { useNotify } from "@/hooks/use-notify";
import { getErrorMessage } from "@/lib/api/errors";
import { SITE_TYPE_OF } from "@/lib/api/site-map";
import { cn } from "@/lib/utils";
import { SECTOR_DOT, type VerticalId } from "@/lib/verticals";
import { SITE_TYPE_LABELS, type ContactMessage, type ContactMessageListQuery, type SiteType } from "@/types/api";
import { BTN_DANGER, BTN_PRIMARY, BTN_TEXT, PageHeader } from "./notion-ui";

const PER_PAGE = 20;
const SITES: { id: VerticalId | "all"; label: string }[] = [
  { id: "all", label: "Tất cả" },
  { id: "phanbon", label: "Phân bón" },
  { id: "lopxe", label: "Lốp xe" },
  { id: "satthep", label: "Sắt thép" },
];
const SITE_OF: Record<SiteType, VerticalId> = { 1: "phanbon", 2: "satthep", 3: "lopxe" };
type Status = "all" | "unread" | "read";
type Period = "all" | "today" | "last_7_days";

const CHIP = (on: boolean) => cn("h-8 shrink-0 rounded-md px-3 text-sm font-medium transition-colors", on ? "bg-hub-ink text-white" : "text-hub-ink/70 hover:bg-hub-ink/5");
const INPUT =
  "h-9 w-full rounded-lg border border-hub-line bg-hub-paper px-3 text-[15px] text-hub-ink outline-none placeholder:text-hub-ink/35 focus:border-hub-blue focus:shadow-[0_0_0_3px_var(--color-hub-blue-tint)]";

const fullTime = (iso: string) =>
  new Date(iso).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Asia/Ho_Chi_Minh" });

/** "5 phút trước", "Hôm qua 14:20", "03/12" … short enough for a list row. */
function shortTime(iso: string, now = Date.now()) {
  const t = new Date(iso).getTime();
  const min = Math.round((now - t) / 60_000);
  if (min < 1) return "Vừa xong";
  if (min < 60) return `${min} phút trước`;
  if (min < 24 * 60) return `${Math.round(min / 60)} giờ trước`;
  const parts = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "2-digit", timeZone: "Asia/Ho_Chi_Minh" }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("day")}/${get("month")}`;
}

/** Message body without the "———" details block the site appends (shown separately). */
function splitContent(content: string) {
  const i = content.indexOf("\n———\n");
  if (i < 0) return { body: content.trim(), details: [] as [string, string][] };
  const details = content
    .slice(i + 5)
    .split("\n")
    .map((l) => l.split(/:\s(.+)/) as [string, string])
    .filter(([k, v]) => k && v);
  return { body: content.slice(0, i).trim(), details };
}

/** Zalo deep link: Vietnamese numbers in local form (0…). */
const zaloHref = (phone: string) => `https://zalo.me/${phone.replace(/\D/g, "").replace(/^84/, "0")}`;

export function ContactInbox() {
  const [site, setSite] = useState<VerticalId | "all">("all");
  const [status, setStatus] = useState<Status>("all");
  const [period, setPeriod] = useState<Period>("all");
  const [phoneInput, setPhoneInput] = useState("");
  const [phone, setPhone] = useState("");
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<number | null>(null);

  const query = useMemo<ContactMessageListQuery>(
    () => ({
      page,
      per_page: PER_PAGE,
      ...(site !== "all" && { site_id: SITE_TYPE_OF[site] }),
      ...(status !== "all" && { is_read: status === "read" }),
      ...(period !== "all" && { period }),
      ...(phone && { phone_number: phone }),
    }),
    [page, site, status, period, phone],
  );
  const { data, isLoading, isError, error, refetch, isFetching } = useContactMessages(query);
  const setRead = useSetContactRead();
  const detail = useContactMessage(openId);
  const del = useDeleteContact();
  const n = useNotify();

  const items = data?.items ?? [];
  const pages = Math.max(1, data?.pages ?? 1);
  // Keep the open message even when a filter hides it from the current page (e.g. "Chưa xem" after reading).
  const [pinned, setPinned] = useState<ContactMessage | null>(null);
  // fresh copy first, then the list copy, then the copy kept when a filter hides it
  const open = (detail.data?.id === openId ? detail.data : null) ?? items.find((m) => m.id === openId) ?? (pinned?.id === openId ? pinned : null);
  const gone = openId !== null && isGoneError(detail.error);
  const filtered = site !== "all" || status !== "all" || period !== "all" || !!phone;

  const resetPage = <T,>(fn: (v: T) => void) => (v: T) => {
    fn(v);
    setPage(1);
  };

  function select(m: ContactMessage) {
    setOpenId(m.id);
    setPinned(m); // shown while the fresh copy loads
    // Phones show one pane at a time: bring the reading pane into view.
    if (window.matchMedia("(max-width: 1023px)").matches) requestAnimationFrame(() => document.getElementById("contact-reading-pane")?.scrollIntoView({ block: "start" }));
  }

  // Opening = reading: once the fresh copy is loaded and still unread, mark it read (once per message).
  const autoRead = useRef(new Set<number>());
  useEffect(() => {
    const m = detail.data;
    if (!m || m.is_read || autoRead.current.has(m.id)) return;
    autoRead.current.add(m.id);
    setRead.mutate({ id: m.id, isRead: true }, { onSuccess: setPinned, onError: (e) => n.error("Chưa đánh dấu đã xem được", { description: getErrorMessage(e) }) });
  }, [detail.data, setRead, n]);

  function toggleRead(m: ContactMessage) {
    const next = !m.is_read;
    setRead.mutate(
      { id: m.id, isRead: next },
      {
        onSuccess: (msg) => {
          setPinned(msg);
          n.success(next ? "Đã đánh dấu đã xem" : "Đã đánh dấu chưa xem");
        },
        onError: (e) => n.error(isGoneError(e) ? "Lời nhắn này không còn trên hệ thống" : "Chưa cập nhật được trạng thái", { description: getErrorMessage(e) }),
      },
    );
  }

  async function remove(m: ContactMessage) {
    if (!confirm(`Xoá lời nhắn của "${m.full_name}" (${m.phone_number})? Thao tác này không hoàn tác được.`)) return;
    try {
      await del.mutateAsync(m.id);
      n.success("Đã xoá lời nhắn");
      if (openId === m.id) setOpenId(null);
    } catch (e) {
      n.error("Chưa xoá được lời nhắn", { description: getErrorMessage(e) });
    }
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      n.success("Đã sao chép số điện thoại");
    } catch {
      n.warning("Trình duyệt không cho sao chép", { description: text });
    }
  }

  return (
    <>
      <PageHeader
        icon={<Inbox />}
        title="Lời nhắn liên hệ"
        description="Khách gửi từ form liên hệ ở trang chủ và ba chuyên trang. Mở một lời nhắn sẽ tự đánh dấu đã xem; danh sách tự làm mới mỗi phút."
        actions={
          <button type="button" className={BTN_TEXT} onClick={() => refetch()} disabled={isFetching} aria-label="Làm mới danh sách">
            <RefreshCw className={cn(isFetching && "animate-spin")} /> Làm mới
          </button>
        }
      >
        <ContactRetention />
        <div data-tour="contact-filters" className="mt-6 space-y-3">
          <div role="tablist" aria-label="Chuyên trang" className="-mx-1 flex gap-1 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {SITES.map((s) => (
              <button key={s.id} type="button" role="tab" aria-selected={site === s.id} className={CHIP(site === s.id)} onClick={() => resetPage(setSite)(s.id)}>
                {s.id !== "all" && <span className={cn("mr-1.5 inline-block size-2 rounded-full", SECTOR_DOT[s.id])} aria-hidden />}
                {s.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div role="group" aria-label="Trạng thái" className="flex gap-1">
              {(
                [
                  ["all", "Mọi trạng thái"],
                  ["unread", "Chưa xem"],
                  ["read", "Đã xem"],
                ] as const
              ).map(([v, l]) => (
                <button key={v} type="button" aria-pressed={status === v} className={CHIP(status === v)} onClick={() => resetPage(setStatus)(v)}>
                  {l}
                </button>
              ))}
            </div>
            <div role="group" aria-label="Thời gian" className="flex gap-1">
              {(
                [
                  ["all", "Mọi lúc"],
                  ["today", "Hôm nay"],
                  ["last_7_days", "7 ngày qua"],
                ] as const
              ).map(([v, l]) => (
                <button key={v} type="button" aria-pressed={period === v} className={CHIP(period === v)} onClick={() => resetPage(setPeriod)(v)}>
                  {l}
                </button>
              ))}
            </div>
            <form
              role="search"
              className="flex min-w-[240px] flex-1 items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                resetPage(setPhone)(phoneInput.trim());
              }}
            >
              <label htmlFor="contact-phone-search" className="sr-only">
                Tìm theo số điện thoại
              </label>
              <input id="contact-phone-search" className={INPUT} inputMode="tel" placeholder="Số điện thoại (đúng như khách nhập)" value={phoneInput} onChange={(e) => setPhoneInput(e.target.value)} />
              <button type="submit" className={BTN_TEXT} aria-label="Tìm">
                <Search />
              </button>
              {phone && (
                <button
                  type="button"
                  className={BTN_TEXT}
                  aria-label="Xoá tìm kiếm"
                  onClick={() => {
                    setPhoneInput("");
                    resetPage(setPhone)("");
                  }}
                >
                  <X />
                </button>
              )}
            </form>
          </div>
        </div>
      </PageHeader>

      <div className="mx-auto grid max-w-5xl gap-6 px-5 pb-24 sm:px-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        {/* ── List ─────────────────────────────────────────────── */}
        <section aria-label="Danh sách lời nhắn" className={cn("overflow-hidden rounded-xl border border-hub-line bg-hub-paper", open && "hidden lg:block")}>
          <header className="flex items-center justify-between border-b border-hub-line px-4 py-2.5 text-sm text-hub-ink-soft">
            <span>{data ? `${data.total} lời nhắn${filtered ? " khớp bộ lọc" : ""}` : "Đang tải…"}</span>
            {isFetching && !isLoading && <Loader2 className="size-4 animate-spin" aria-label="Đang làm mới" />}
          </header>
          {isLoading ? (
            <div className="space-y-2 p-4" aria-busy="true">
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="h-14 animate-pulse rounded-md bg-hub-canvas" />
              ))}
            </div>
          ) : isError ? (
            <div className="space-y-3 p-5">
              <p role="alert" className="rounded-lg bg-hub-coral-soft px-3 py-2 text-sm text-[#9b2c1f]">
                {getErrorMessage(error)}
              </p>
              <button type="button" className={BTN_TEXT} onClick={() => refetch()}>
                Thử lại
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <Inbox className="mx-auto size-8 text-hub-ink/25" aria-hidden />
              <p className="mt-3 text-sm text-hub-ink/55">{filtered ? "Không có lời nhắn nào khớp bộ lọc." : "Chưa có lời nhắn nào. Lời nhắn khách gửi từ website sẽ hiện ở đây."}</p>
            </div>
          ) : (
            <ul className="divide-y divide-hub-line">
              {items.map((m) => {
                const s = SITE_OF[m.site_id];
                return (
                  <li key={m.id}>
                    <button
                      type="button"
                      onClick={() => select(m)}
                      aria-current={openId === m.id || undefined}
                      className={cn("flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-hub-canvas/70", openId === m.id && "bg-hub-blue-tint/60 hover:bg-hub-blue-tint/60")}
                    >
                      <span className={cn("mt-2 size-2 shrink-0 rounded-full", m.is_read ? "bg-transparent" : "bg-hub-blue")} aria-label={m.is_read ? undefined : "Chưa xem"} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className={cn("truncate text-[15px] text-hub-ink", !m.is_read && "font-semibold")}>{m.full_name}</span>
                          <time dateTime={m.created_at} title={fullTime(m.created_at)} className="shrink-0 text-xs text-hub-ink/50">
                            {shortTime(m.created_at)}
                          </time>
                        </span>
                        <span className="mt-0.5 flex items-center gap-2 text-xs text-hub-ink-soft">
                          <span className="tabular-nums">{m.phone_number}</span>
                          <span className="inline-flex items-center gap-1">
                            <span className={cn("size-1.5 rounded-full", SECTOR_DOT[s])} aria-hidden />
                            {SITE_TYPE_LABELS[m.site_id]}
                          </span>
                        </span>
                        <span className={cn("mt-1 line-clamp-1 text-sm", m.is_read ? "text-hub-ink/55" : "text-hub-ink/80")}>{splitContent(m.content).body}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {data && pages > 1 && (
            <nav aria-label="Phân trang" className="flex items-center justify-between border-t border-hub-line px-3 py-2 text-sm text-hub-ink-soft">
              <button type="button" className={BTN_TEXT} disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                <ChevronLeft /> Trước
              </button>
              <span>
                Trang {page}/{pages}
              </span>
              <button type="button" className={BTN_TEXT} disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
                Sau <ChevronRight />
              </button>
            </nav>
          )}
        </section>

        {/* ── Reading pane ─────────────────────────────────────── */}
        <section id="contact-reading-pane" aria-label="Nội dung lời nhắn" className={cn("rounded-xl border border-hub-line bg-hub-paper scroll-mt-16 lg:sticky lg:top-6 lg:self-start", !open && "hidden lg:block")}>
          {gone ? (
            <div role="alert" className="px-6 py-20 text-center text-sm text-hub-ink/60">
              <MailOpen className="mx-auto mb-3 size-8 text-hub-ink/25" aria-hidden />
              Lời nhắn này không còn trên hệ thống (đã bị xoá hoặc đã quá thời hạn lưu 6 tháng).
              <button type="button" className="mt-3 block w-full underline" onClick={() => { setOpenId(null); void refetch(); }}>
                Đóng và tải lại danh sách
              </button>
            </div>
          ) : !open ? (
            <div className="px-6 py-20 text-center text-sm text-hub-ink/50">
              <MailOpen className="mx-auto mb-3 size-8 text-hub-ink/25" aria-hidden />
              Chọn một lời nhắn để xem chi tiết.
            </div>
          ) : (
            <MessageDetail
              m={open}
              busyRead={setRead.isPending}
              busyDelete={del.isPending}
              onBack={() => setOpenId(null)}
              onToggleRead={() => toggleRead(open)}
              onDelete={() => remove(open)}
              onCopy={() => copy(open.phone_number)}
            />
          )}
        </section>
      </div>
    </>
  );
}

function MessageDetail({
  m,
  busyRead,
  busyDelete,
  onBack,
  onToggleRead,
  onDelete,
  onCopy,
}: {
  m: ContactMessage;
  busyRead: boolean;
  busyDelete: boolean;
  onBack: () => void;
  onToggleRead: () => void;
  onDelete: () => void;
  onCopy: () => void;
}) {
  const { body, details } = splitContent(m.content);
  const s = SITE_OF[m.site_id];
  const tel = m.phone_number.replace(/[^\d+]/g, "");
  return (
    <article className="flex flex-col">
      <header className="border-b border-hub-line px-5 py-4 sm:px-6">
        <button type="button" className={cn(BTN_TEXT, "-ml-2 mb-2 lg:hidden")} onClick={onBack}>
          <ArrowLeft /> Danh sách
        </button>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-xl font-semibold tracking-tight text-hub-ink">{m.full_name}</h2>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-hub-ink-soft">
              <span className="inline-flex items-center gap-1.5">
                <span className={cn("size-2 rounded-full", SECTOR_DOT[s])} aria-hidden />
                {SITE_TYPE_LABELS[m.site_id]}
              </span>
              <time dateTime={m.created_at}>{fullTime(m.created_at)}</time>
              <span className={cn("rounded px-1.5 py-0.5 text-xs font-medium", m.is_read ? "bg-hub-canvas text-hub-ink/60" : "bg-hub-blue-tint text-hub-blue")}>{m.is_read ? "Đã xem" : "Chưa xem"}</span>
              <span className="text-xs text-hub-ink/40">#{m.id}</span>
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <a href={`tel:${tel}`} className={BTN_PRIMARY}>
            <Phone /> Gọi {m.phone_number}
          </a>
          <a href={zaloHref(m.phone_number)} target="_blank" rel="noopener noreferrer" className={cn(BTN_TEXT, "border border-hub-line")}>
            <MessageCircle /> Zalo
          </a>
          <button type="button" className={cn(BTN_TEXT, "border border-hub-line")} onClick={onCopy}>
            <Copy /> Sao chép số
          </button>
        </div>
      </header>

      <div className="px-5 py-5 sm:px-6">
        <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed text-hub-ink">{body}</p>
        {details.length > 0 && (
          <dl className="mt-5 grid gap-x-4 gap-y-1.5 rounded-lg bg-hub-canvas px-4 py-3 text-sm sm:grid-cols-[auto_1fr]">
            {details.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-hub-ink/55">{k}</dt>
                <dd className="min-w-0 break-words text-hub-ink">
                  {k === "Email" ? (
                    <a className="text-hub-blue hover:underline" href={`mailto:${v}`}>
                      <Mail className="mr-1 inline size-3.5" aria-hidden />
                      {v}
                    </a>
                  ) : k === "Gửi từ trang" && v.startsWith("/") ? (
                    <a className="text-hub-blue hover:underline" href={v} target="_blank" rel="noopener">
                      {v}
                    </a>
                  ) : (
                    v
                  )}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-hub-line px-4 py-3 sm:px-5">
        <button type="button" className={BTN_TEXT} onClick={onToggleRead} disabled={busyRead}>
          {m.is_read ? <Mail /> : <Check />} {m.is_read ? "Đánh dấu chưa xem" : "Đánh dấu đã xem"}
        </button>
        <button type="button" className={BTN_DANGER} onClick={onDelete} disabled={busyDelete}>
          {busyDelete ? <Loader2 className="animate-spin" /> : <Trash2 />} Xoá
        </button>
      </footer>
    </article>
  );
}

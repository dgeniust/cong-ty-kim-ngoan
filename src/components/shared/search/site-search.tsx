"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "@/components/shared/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, Newspaper, Package, Search, X } from "lucide-react";
import { SmartImage } from "@/components/shared/smart-image";
import { liveSearch, type LiveHit, type LiveResult, type SearchScope } from "@/lib/search/live";
import { SEARCH_MAX_LENGTH } from "@/lib/search/text";
import { cn } from "@/lib/utils";

const DEBOUNCE_MS = 250;
const MIN_CHARS = 2;

/** Where "see all" goes for each scope. */
function resultPages(scope: SearchScope, q: string) {
  const e = encodeURIComponent(q);
  if (scope === "phanbon") return { all: `/phanbon/tim-kiem?q=${e}`, products: `/phanbon/tim-kiem?q=${e}&loai=san-pham`, news: `/phanbon/tim-kiem?q=${e}&loai=bai-viet` };
  if (scope === "all") return { all: `/tim-kiem?q=${e}`, products: `/tim-kiem?q=${e}`, news: `/tim-kiem?q=${e}` };
  return { all: `/${scope}/san-pham?q=${e}`, products: `/${scope}/san-pham?q=${e}`, news: `/${scope}/tin-tuc?q=${e}` };
}

/**
 * Header search: a search button that opens a search panel with results AS YOU TYPE (products + news, straight
 * from the backend search API – lib/search/live.ts). Enter or "Xem tất cả" opens the full results page.
 * Keyboard: Ctrl/⌘+K or "/" opens it, ↑/↓ moves through results, Enter opens, Esc closes.
 * Input: `scope` = which site to search ("all" = the three sites, hub); `buttonClassName` styles the trigger.
 */
export function SiteSearch({ scope, placeholder, buttonClassName, label = "Tìm kiếm" }: { scope: SearchScope; placeholder?: string; buttonClassName?: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName));
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    triggerRef.current?.focus();
  }, []);

  return (
    <>
      <button ref={triggerRef} type="button" aria-label={label} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)} className={buttonClassName}>
        <Search className="size-5" aria-hidden />
      </button>
      {open && <SearchPanel scope={scope} placeholder={placeholder} onClose={close} />}
    </>
  );
}

type State = { q: string; status: "idle" | "loading" | "done" | "error"; result?: LiveResult };

function SearchPanel({ scope, placeholder, onClose }: { scope: SearchScope; placeholder?: string; onClose: () => void }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const [text, setText] = useState("");
  const [state, setState] = useState<State>({ q: "", status: "idle" });
  const [active, setActive] = useState(-1);
  const q = text.replace(/\s+/g, " ").trim();
  const hits: LiveHit[] = state.result ? [...state.result.products, ...state.result.news] : [];
  const pages = resultPages(scope, q);

  // focus the box, lock page scroll while open
  useEffect(() => {
    inputRef.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // debounced search; a newer text aborts the older request
  useEffect(() => {
    if (q.length < MIN_CHARS) return;
    const ctrl = new AbortController();
    const t = window.setTimeout(() => {
      setState((s) => ({ ...s, q, status: "loading" }));
      liveSearch(q, scope, ctrl.signal)
        .then((result) => {
          setState({ q, status: "done", result });
          setActive(-1);
        })
        .catch((e: unknown) => {
          if (!(e instanceof DOMException && e.name === "AbortError")) setState({ q, status: "error" });
        });
    }, DEBOUNCE_MS);
    return () => {
      window.clearTimeout(t);
      ctrl.abort();
    };
  }, [q, scope]);

  const go = (href: string) => {
    onClose();
    router.push(href);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    } else if (e.key === "ArrowDown" && hits.length) {
      e.preventDefault();
      setActive((i) => (i + 1) % hits.length);
    } else if (e.key === "ArrowUp" && hits.length) {
      e.preventDefault();
      setActive((i) => (i <= 0 ? hits.length - 1 : i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (active >= 0 && hits[active]) go(hits[active].href);
      else if (q) go(pages.all);
    }
  };

  const short = q.length > 0 && q.length < MIN_CHARS;
  const showResults = q.length >= MIN_CHARS && state.q === q && state.status === "done" && state.result;
  const busy = q.length >= MIN_CHARS && (state.q !== q || state.status === "loading");

  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center bg-black/45 px-3 pt-[8vh] backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Tìm kiếm" className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white text-[#14241b] shadow-2xl ring-1 ring-black/10">
        <div className="flex items-center gap-3 border-b border-black/10 px-4">
          {busy ? <Loader2 className="size-5 shrink-0 animate-spin text-black/40" aria-hidden /> : <Search className="size-5 shrink-0 text-black/40" aria-hidden />}
          <input
            ref={inputRef}
            type="search"
            role="combobox"
            aria-expanded={!!showResults}
            aria-controls={listId}
            aria-activedescendant={active >= 0 && hits[active] ? `${listId}-${hits[active].key}` : undefined}
            aria-autocomplete="list"
            value={text}
            maxLength={SEARCH_MAX_LENGTH}
            enterKeyHint="search"
            autoComplete="off"
            placeholder={placeholder ?? "Tìm sản phẩm, bài viết…"}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            className="h-14 min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-black/40 [&::-webkit-search-cancel-button]:hidden"
          />
          <button type="button" onClick={onClose} aria-label="Đóng tìm kiếm" className="grid size-9 shrink-0 place-items-center rounded-full text-black/50 hover:bg-black/5">
            <X className="size-5" aria-hidden />
          </button>
        </div>

        <div id={listId} role="listbox" aria-label="Kết quả tìm kiếm" className="max-h-[65vh] overflow-y-auto overscroll-contain p-2">
          {!q && <p className="px-3 py-6 text-center text-[14px] text-black/50">Gõ tên sản phẩm hoặc tiêu đề bài viết. Mẹo: nhấn <kbd className="rounded border px-1">/</kbd> để mở nhanh.</p>}
          {short && <p className="px-3 py-6 text-center text-[14px] text-black/50">Gõ thêm ít nhất {MIN_CHARS} ký tự…</p>}
          {state.status === "error" && state.q === q && <p className="px-3 py-6 text-center text-[14px] text-[#b42318]">Chưa tìm được lúc này. Nhấn Enter để mở trang kết quả.</p>}
          {showResults && (
            <>
              <Group icon={Package} title="Sản phẩm" total={state.result!.productTotal} more={pages.products} onGo={go}>
                {state.result!.products.map((h) => (
                  <Hit key={h.key} id={`${listId}-${h.key}`} hit={h} active={hits[active]?.key === h.key} onGo={go} />
                ))}
              </Group>
              <Group icon={Newspaper} title="Bài viết" total={state.result!.newsTotal} more={pages.news} onGo={go}>
                {state.result!.news.map((h) => (
                  <Hit key={h.key} id={`${listId}-${h.key}`} hit={h} active={hits[active]?.key === h.key} onGo={go} />
                ))}
              </Group>
              {!hits.length && (
                <p className="px-3 py-6 text-center text-[14px] text-black/60">
                  Không có tên nào chứa “{q}”. Thử gõ có dấu, hoặc nhấn Enter để xem kết quả gần đúng.
                </p>
              )}
            </>
          )}
        </div>

        {q.length >= MIN_CHARS && (
          <Link href={pages.all} onClick={onClose} className="flex items-center justify-between border-t border-black/10 px-4 py-3 text-[14px] font-semibold hover:bg-black/[0.03]">
            Xem tất cả kết quả cho “{q}” <ArrowRight className="size-4" aria-hidden />
          </Link>
        )}
      </div>
    </div>
  );
}

function Group({ icon: Icon, title, total, more, onGo, children }: { icon: typeof Package; title: string; total: number; more: string; onGo: (href: string) => void; children: React.ReactNode[] }) {
  if (!children.length) return null;
  return (
    <section className="mb-1">
      <div className="flex items-center justify-between px-3 pb-1 pt-2 text-[12px] font-semibold uppercase tracking-wide text-black/50">
        <span className="inline-flex items-center gap-1.5">
          <Icon className="size-3.5" aria-hidden /> {title}
        </span>
        {total > children.length && (
          <button type="button" onClick={() => onGo(more)} className="normal-case tracking-normal text-[#1a6b46] hover:underline">
            Xem cả {total}
          </button>
        )}
      </div>
      <ul>{children}</ul>
    </section>
  );
}

function Hit({ id, hit, active, onGo }: { id: string; hit: LiveHit; active: boolean; onGo: (href: string) => void }) {
  return (
    <li id={id} role="option" aria-selected={active}>
      <Link
        href={hit.href}
        onClick={(e) => {
          e.preventDefault();
          onGo(hit.href);
        }}
        className={cn("flex items-center gap-3 rounded-xl px-3 py-2 transition-colors hover:bg-black/[0.04]", active && "bg-black/[0.06]")}
      >
        <span className="relative size-11 shrink-0 overflow-hidden rounded-lg bg-[#eef4ef]">
          <SmartImage src={hit.image} alt="" fill sizes="44px" className="object-contain p-0.5" />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[15px] font-medium">{hit.title}</span>
          {hit.meta && <span className="block truncate text-[12px] text-black/50">{hit.meta}</span>}
        </span>
      </Link>
    </li>
  );
}

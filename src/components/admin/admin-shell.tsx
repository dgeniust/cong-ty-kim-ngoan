"use client";

import { useAdminPathname } from "@/hooks/use-admin-pathname";
import { useEffect, useState } from "react";
import Link from "next/link";
import { PUBLIC_HOME } from "@/lib/site";
import { useAdminProductTotals } from "@/hooks/use-admin-products";
import {
  ExternalLink,
  FileText,
  FolderTree,
  Home,
  LayoutList,
  KeyRound,
  LogOut,
  Menu,
  Newspaper,
  Package,
  Settings2,
  X,
} from "lucide-react";
import { logout } from "@/lib/auth/admin-auth";
import { useAdminAuth } from "@/hooks/use-admin-auth";
import { cn } from "@/lib/utils";
import { SECTOR_DOT } from "@/lib/verticals";
import { GuideButton, GuideProvider } from "./guide/guide-provider";
import { NotifyCenter } from "./notify-center";
// CONTACT FORM PAUSED: customers call the hotline now, so the "Lời nhắn liên hệ" inbox is hidden.
// To bring it back, restore this import, `useContactUnread()`, the nav item and the badge below.
// import { ContactUnreadBadge, useContactUnread } from "./contact-unread-badge";
import { BrandText } from "@/components/shared/brand-text";
import { BrandMark } from "@/components/shared/brand-mark";
import { useAdminArticleCounts } from "@/hooks/use-admin-articles";



/** Notion-style admin shell with a sidebar: workspace · pages · product databases. */
export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = useAdminPathname();
  const [open, setOpen] = useState(false);
  // const unread = useContactUnread(); // CONTACT FORM PAUSED – stops polling the inbox
  // product totals from the admin API (drafts included) – the public list is published-only and cached
  const counts = useAdminProductTotals();
  // article totals from the same browser query as the article screens (drafts included): a delete or a new
  // article updates them at once – no cached server count that stays behind until the next full reload
  const articleCounts = useAdminArticleCounts();
  const { username: user } = useAdminAuth();
  // eslint-disable-next-line react-hooks/set-state-in-effect -- close the mobile menu on navigation
  useEffect(() => setOpen(false), [pathname]);

  const pages = [
    { href: "/admin", label: "Tổng quan", icon: Home },
    // CONTACT FORM PAUSED: { href: "/admin/lien-he", label: "Lời nhắn liên hệ", icon: Inbox, badge: true },
    // saved in the backend (common key "web.settings")
    { href: "/admin/thong-tin-chung", label: "Thông tin chung", icon: Settings2 },
    { href: "/admin/noi-dung-web", label: "Nội dung website", icon: LayoutList },
    { href: "/admin/danh-muc", label: "Danh mục sản phẩm", icon: FolderTree },
    { href: "/admin/tai-khoan", label: "Tài khoản", icon: KeyRound },
  ];
  const contents = [
    { href: "/admin/noi-dung-phanbon", label: "Phân bón", id: "phanbon" as const },
    { href: "/admin/noi-dung/lopxe", label: "Lốp xe", id: "lopxe" as const },
    { href: "/admin/noi-dung/satthep", label: "Sắt thép", id: "satthep" as const },
  ];
  const dbs = [
    {
      href: "/admin/san-pham/phanbon",
      label: "Phân bón",
      id: "phanbon" as const,
    },
    { href: "/admin/san-pham/lopxe", label: "Lốp xe", id: "lopxe" as const },
    {
      href: "/admin/san-pham/satthep",
      label: "Sắt thép",
      id: "satthep" as const,
    },
  ];
  const articleDbs = [
    { href: "/admin/bai-viet/phanbon", label: "Phân bón", id: "phanbon" as const },
    { href: "/admin/bai-viet/lopxe", label: "Lốp xe", id: "lopxe" as const },
    { href: "/admin/bai-viet/satthep", label: "Sắt thép", id: "satthep" as const },
  ];
  const isActive = (href: string) =>
    href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
  const item = (active: boolean) =>
    cn(
      "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[14px] transition-colors duration-150",
      active
        ? "bg-hub-ink/[0.06] font-medium text-hub-ink"
        : "text-hub-ink/65 hover:bg-hub-ink/[0.04] hover:text-hub-ink",
    );

  const sidebar = (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-1">
        <Link
          href="/admin"
          className="flex min-w-0 flex-1 items-center gap-2.5 rounded-md px-2.5 py-2 hover:bg-hub-ink/[0.04]"
        >
          <BrandMark className="h-7" />
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-[14px] font-semibold text-hub-ink">
              Kim Ngoan
            </span>
            <span className="block truncate text-[12px] text-hub-ink/50">
              {user}
            </span>
          </span>
        </Link>
        <NotifyCenter />
      </div>

      {/* menu scrolls on its own; the guide, "Xem website" and "Đăng xuất" stay pinned at the bottom (short screens) */}
      <div className="-mx-1 mt-1 min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 pb-2 [scrollbar-width:thin]">
        <nav
          aria-label="Trang quản trị"
          data-tour="nav-pages"
          className="mt-4 space-y-0.5"
        >
          {pages.map((p) => (
            <Link
              key={p.href}
              href={p.href}
              aria-current={isActive(p.href) ? "page" : undefined}
              className={item(isActive(p.href))}
            >
              <p.icon className="size-4 shrink-0" strokeWidth={1.8} aria-hidden />{" "}
              {p.label}
              {/* CONTACT FORM PAUSED: {"badge" in p && p.badge && <ContactUnreadBadge count={unread} />} */}
            </Link>
          ))}
        </nav>

        <div data-tour="nav-content" className="mt-6">
          <p className="px-2.5 text-[12px] font-medium text-hub-ink/45">Nội dung chuyên trang</p>
          <nav aria-label="Nội dung chuyên trang" className="mt-1 space-y-0.5">
            {contents.map((c) => (
              <Link key={c.href} href={c.href} aria-current={isActive(c.href) ? "page" : undefined} className={item(isActive(c.href))}>
                <FileText className="size-4 shrink-0" strokeWidth={1.8} aria-hidden />
                <span className="flex-1">{c.label}</span>
                <span aria-hidden className={cn("size-1.5 rounded-full", SECTOR_DOT[c.id])} />
              </Link>
            ))}
          </nav>
        </div>

        <div data-tour="nav-products" className="mt-6">
          <p className="px-2.5 text-[12px] font-medium text-hub-ink/45">
            Cơ sở dữ liệu sản phẩm
          </p>
          <nav aria-label="Sản phẩm" className="mt-1 space-y-0.5">
            {dbs.map((d) => (
              <Link
                key={d.href}
                href={d.href}
                aria-current={isActive(d.href) ? "page" : undefined}
                className={item(isActive(d.href))}
              >
                <Package
                  className="size-4 shrink-0"
                  strokeWidth={1.8}
                  aria-hidden
                />
                <span className="flex-1">{d.label}</span>
                <span
                  aria-hidden
                  className={cn("size-1.5 rounded-full", SECTOR_DOT[d.id])}
                />
                <span className="text-[12px] tabular-nums text-hub-ink/45">
                  {counts[d.id] ?? ""}
                </span>
              </Link>
            ))}
          </nav>
        </div>

        <div data-tour="nav-articles" className="mt-6">
          <p className="px-2.5 text-[12px] font-medium text-hub-ink/45">Bài viết</p>
          <nav aria-label="Bài viết" className="mt-1 space-y-0.5">
            {articleDbs.map((d) => (
              <Link key={d.href} href={d.href} aria-current={isActive(d.href) ? "page" : undefined} className={item(isActive(d.href))}>
                <Newspaper className="size-4 shrink-0" strokeWidth={1.8} aria-hidden />
                <span className="flex-1">{d.label}</span>
                <span aria-hidden className={cn("size-1.5 rounded-full", SECTOR_DOT[d.id])} />
                <span className="text-[12px] tabular-nums text-hub-ink/45">{articleCounts[d.id]?.total ?? ""}</span>
              </Link>
            ))}
          </nav>
        </div>

      </div>

      <div className="shrink-0 pt-2">
        <GuideButton className="mb-2 bg-hub-paper shadow-[0_0_0_1px_var(--color-hub-line)]" />
      </div>
      <div
        data-tour="nav-footer"
        className="shrink-0 space-y-0.5 border-t border-hub-line pt-3"
      >
        {/* absolute: on admin.kimngoan.com "/" is the admin overview */}
        <a href={PUBLIC_HOME} target="_blank" rel="noopener" className={item(false)}>
          <ExternalLink className="size-4" strokeWidth={1.8} aria-hidden /> Xem
          website
        </a>
        {/* Logout = forget the tokens of this tab (the backend has no logout endpoint), then a full page load */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            logout("manual");
            // full navigation on purpose: clears every in-memory cache (React Query, previews) of the session
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination
            window.location.assign("/admin/login");
          }}
        >
          <button type="submit" className={cn(item(false), "w-full")}>
            <LogOut className="size-4" strokeWidth={1.8} aria-hidden /> Đăng
            xuất
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <GuideProvider>
      <div className="theme-hub min-h-screen bg-hub-paper text-hub-ink">
        {/* top bar on phones */}
        <div className="sticky top-0 z-40 flex h-12 items-center gap-2 border-b border-hub-line bg-hub-paper/95 px-3 backdrop-blur lg:hidden">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Đóng menu" : "Mở menu"}
            aria-expanded={open}
            className="grid size-9 place-items-center rounded-md hover:bg-hub-ink/5"
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
          <span className="flex-1 text-sm font-semibold">
            Quản trị <BrandText text="Kim Ngoan" />
          </span>
          <NotifyCenter variant="icon" />
        </div>

        <aside
          className={cn(
            "fixed inset-y-0 left-0 z-30 flex h-dvh w-64 flex-col overflow-hidden border-r border-hub-line bg-hub-canvas p-3 transition-transform duration-200 lg:translate-x-0",
            open ? "translate-x-0 pt-14" : "-translate-x-full",
          )}
        >
          {sidebar}
        </aside>
        {open && (
          <button
            type="button"
            aria-label="Đóng menu"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-20 bg-black/20 lg:hidden"
          />
        )}

        <div className="lg:pl-64">{children}</div>
      </div>
    </GuideProvider>
  );
}

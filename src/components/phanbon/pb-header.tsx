"use client";

import { isHiddenHref } from "@/constants/hidden-pages";
import { telHref } from "@/lib/verticals";
import { useCallback, useState } from "react";
import Link from "@/components/shared/link";
import { usePathname } from "next/navigation";
import { Menu, Phone, X } from "lucide-react";
import { SiteSearch } from "@/components/shared/search/site-search";
import { Button, buttonVariants } from "@/components/ui/button";
import { Container } from "@/components/shared/container";
import { Logo } from "@/components/shared/logo";
import type { SiteContent } from "@/lib/content/schema";
import { resolveHref } from "@/lib/site";
import { cn } from "@/lib/utils";
import { useHideOnScroll } from "@/hooks/use-hide-on-scroll";
import { useModalMenu } from "@/hooks/use-modal-menu";
import { useScrolled } from "@/hooks/use-scrolled";
import { MenuPanel } from "@/components/shared/menu-panel";

export function PbHeader({ site, nav }: Pick<SiteContent, "site" | "nav">) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const scrolled = useScrolled({ on: 8, off: 8 });
  const close = useCallback(() => setOpen(false), []);

  useModalMenu(open, close);

  // links to temporarily hidden pages (constants/hidden-pages.ts) are dropped even if saved in the content
  const links = nav.filter((item) => !isHiddenHref(item.href)).map((item) => ({ ...item, href: resolveHref(item.href) }));
  const isActive = (href: string) => (href === "/phanbon" ? pathname === "/phanbon" : !href.includes("#") && pathname.startsWith(href));

  // Scrolling down slides the header away; scrolling up brings it back (always shown while the menu is open)
  const hidden = useHideOnScroll({ lock: open });

  return (
    <>
      <a
        href="#noi-dung"
        className="sr-only z-[60] rounded-md bg-brand-900 px-5 py-3 text-small font-semibold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Bỏ qua đến nội dung chính
      </a>
      <header data-site-header data-hidden={hidden || undefined} className={cn(
          "sticky top-0 z-50 before:absolute before:inset-0 before:-z-10 before:bg-mv-ivory/85 before:backdrop-blur-md transition-[translate,box-shadow] duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none",
          scrolled ? "shadow-[0_1px_0_rgb(24_24_27/0.08),0_8px_24px_-16px_rgb(24_24_27/0.25)]" : "shadow-[0_1px_0_rgb(24_24_27/0.08)]",
          hidden && "-translate-y-full",
        )}>
        <div className="px-4 sm:px-6 lg:pl-6 lg:pr-8 2xl:pl-8">
          <div className="flex h-16 items-center justify-between gap-2 sm:gap-4 md:h-[72px] lg:gap-3 xl:gap-4">
            {/* brand → company home page (the "Trang chủ" menu item covers the fertilizer home) */}
            <Link href="/" className="shrink-0 rounded-lg">
              <Logo
                prefix={site.companyPrefix}
                name={site.companyName}
                slogan=""
                logo={site.logo}
                compact
                eager
              />
              <span className="sr-only"> – Trang chủ</span>
            </Link>

            <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Điều hướng chính">
              {links.map((item) => {
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href + item.label}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative whitespace-nowrap px-2 py-2 text-body font-medium transition-colors after:absolute after:inset-x-2 xl:px-4 xl:after:inset-x-4 after:-bottom-0.5 after:h-[2px] after:origin-left after:bg-brand-700 after:transition-transform after:duration-300 after:ease-soft",
                      active ? "text-ink after:scale-x-100" : "text-ink-muted after:scale-x-0 hover:text-ink",
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div className="flex items-center gap-0.5 sm:gap-1.5">
              {/* search as you type (backend search API), Enter → /phanbon/tim-kiem */}
              <SiteSearch scope="phanbon" placeholder="Tìm phân bón, thuốc BVTV, bài viết…" buttonClassName={buttonVariants({ variant: "ghost", size: "icon" })} />
              <Button asChild variant="sun" className="hidden shrink-0 whitespace-nowrap lg:inline-flex lg:px-3.5 xl:px-5">
                <a href={telHref(site.phone)} aria-label={`Gọi ${site.phone}`}>
                  <Phone className="size-4" />
                  <span className="tabular-nums">{site.phone}</span>
                </a>
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden"
                aria-label={open ? "Đóng menu" : "Mở menu"}
                aria-expanded={open}
                aria-controls="menu-di-dong"
                onClick={() => setOpen((v) => !v)}
              >
                {open ? <X className="size-5" /> : <Menu className="size-5" />}
              </Button>
            </div>
          </div>
        </div>

        {open && (
          <MenuPanel id="menu-di-dong" className="bg-paper">
            <Container className="flex flex-col py-6">
              <nav aria-label="Điều hướng di động" className="flex flex-col">
                {links.map((item) => {
                  const active = isActive(item.href);
                  return (
                    <Link
                      key={item.href + item.label}
                      href={item.href}
                      onClick={() => setOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "rounded-md px-4 py-4 text-title font-medium transition-colors",
                        active ? "bg-white text-brand-900" : "text-ink hover:bg-white",
                      )}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
              <Button asChild variant="sun" size="lg" className="mt-6">
                <a href={telHref(site.phone)}>
                  <Phone /> Gọi {site.phone}
                </a>
              </Button>
            </Container>
          </MenuPanel>
        )}
      </header>
    </>
  );
}

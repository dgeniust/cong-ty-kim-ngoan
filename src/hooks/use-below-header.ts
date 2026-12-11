"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * Places a full-screen mobile menu panel right UNDER the site header, wherever the header actually is.
 *
 * A fixed `top-16` is wrong as soon as anything sits above the header (the sector switcher bar on /phanbon,
 * /lopxe, /satthep), when the header is taller than 64 px (72 px from `md`), or while it slides on scroll – the
 * panel then covers the header. This hook measures the bottom edge of the `[data-site-header]` element when the
 * panel mounts and again on resize/scroll/orientation change/header transition, before paint (no jump), and
 * writes it straight to the panel's `top` (no React re-render).
 *
 *   const ref = useBelowHeader<HTMLDivElement>();
 *   <div ref={ref} className="fixed inset-x-0 bottom-0 top-16 …">
 */
export function useBelowHeader<T extends HTMLElement>() {
  const ref = useRef<T>(null);

  useLayoutEffect(() => {
    const panel = ref.current;
    const header = document.querySelector<HTMLElement>("[data-site-header]");
    if (!panel || !header) return;
    const measure = () => {
      // never above the viewport (header slid away): the panel then starts at the top of the screen
      panel.style.top = `${Math.max(0, Math.round(header.getBoundingClientRect().bottom))}px`;
    };
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("orientationchange", measure);
    header.addEventListener("transitionend", measure); // header slides back in when the menu opens
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure);
      window.removeEventListener("orientationchange", measure);
      header.removeEventListener("transitionend", measure);
    };
  }, []);

  return ref;
}

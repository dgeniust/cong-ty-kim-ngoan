"use client";

import dynamic from "next/dynamic";

/**
 * The toast viewport, loaded AFTER the page is interactive: toasts only follow a visitor's action (copy a link,
 * send a quote…), so the viewport never has to be in the first download. Saves the sonner library (~14 KB gz)
 * on every page that shows no toast before the first paint. Pages that call `toast()` still bundle it with that code.
 */
export const LazyToaster = dynamic(() => import("./sonner").then((m) => m.Toaster), { ssr: false });

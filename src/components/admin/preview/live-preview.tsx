"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Eye, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Building blocks of the admin "live preview" (articles and products):
 *  - {@link useWide}: is the screen wide enough for the editor and the preview side by side;
 *  - {@link Segmented}: the small toggle used for "Soạn / Chia đôi / Xem trước" and desktop / phone;
 *  - {@link DevicePreview}: an iframe at a REAL viewport width (1280 px desktop, 390 px phone) scaled down
 *    to fit its pane, so the public page's responsive layout is exactly what visitors get.
 *
 * Protocol between the editor (parent) and the frame (an admin page such as /admin/xem-truoc/san-pham):
 *  1. the frame posts `{ type: "kn-preview-ready" }` once it listens;
 *  2. the parent then posts `message` (and again every time it changes, debounced 120 ms);
 *  3. both sides only accept messages from the same origin and from the expected window.
 */

export const WIDE = 1200;
const wideQuery = `(min-width: ${WIDE}px)`;
const subscribeWide = (cb: () => void) => {
  const mq = window.matchMedia(wideQuery);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

/** True on screens wide enough for the editor and the preview side by side. */
export function useWide() {
  return useSyncExternalStore(subscribeWide, () => window.matchMedia(wideQuery).matches, () => false);
}

export type PreviewMode = "edit" | "split" | "preview";
export type PreviewDevice = "desktop" | "mobile";

/** Small segmented control (radio group). `iconOnly` keeps the label for screen readers and the tooltip. */
export function Segmented<T extends string>({ label, value, onChange, options, iconOnly }: { label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string; icon: LucideIcon }[]; iconOnly?: boolean }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-md bg-hub-canvas p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          aria-label={iconOnly ? o.label : undefined}
          title={iconOnly ? o.label : undefined}
          onClick={() => onChange(o.value)}
          className={cn("inline-flex h-7 items-center gap-1.5 rounded px-2 text-[13px] transition-colors", value === o.value ? "bg-hub-paper font-medium text-hub-ink shadow-[0_1px_2px_rgb(0_0_0/0.08)]" : "text-hub-ink/55 hover:text-hub-ink")}
        >
          <o.icon className="size-3.5" aria-hidden />
          {!iconOnly && <span className="hidden sm:inline">{o.label}</span>}
        </button>
      ))}
    </div>
  );
}

const FRAME_WIDTH = { desktop: 1280, mobile: 390 } as const;

/**
 * Scaled iframe preview pane.
 *
 * Input: `src` (admin preview page), `title`, `message` (any serialisable data – posted to the frame),
 * `device`, `caption` (left part of the info bar), optional `extra` messages to post after `message`
 * (e.g. "scroll to block 3"). Output: a pane that fills its flex parent.
 */
export function DevicePreview({ src, title, message, device, caption, extra }: { src: string; title: string; message: unknown; device: PreviewDevice; caption: React.ReactNode; extra?: unknown }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const width = FRAME_WIDTH[device];
  const pad = device === "mobile" ? 48 : 32;
  const scale = box.w ? Math.min(1, (box.w - pad) / width) : 0;
  const height = device === "mobile" ? Math.min(844, (box.h - pad) / Math.max(scale, 0.01)) : (box.h - pad) / Math.max(scale, 0.01);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // the frame says when it is listening
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin === window.location.origin && e.source === frameRef.current?.contentWindow && e.data?.type === "kn-preview-ready") setReady(true);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  // send the data (lightly debounced while typing)
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => frameRef.current?.contentWindow?.postMessage(message, window.location.origin), 120);
    return () => clearTimeout(t);
  }, [message, ready]);

  useEffect(() => {
    if (ready && extra) frameRef.current?.contentWindow?.postMessage(extra, window.location.origin);
  }, [extra, ready]);

  return (
    <section aria-label={title} className="flex min-w-0 flex-1 flex-col bg-hub-canvas">
      <p className="flex items-center justify-between gap-3 border-b border-hub-line px-4 py-2 text-[12px] text-hub-ink/50">
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <Eye className="size-3.5 shrink-0" aria-hidden /> <span className="truncate">{caption}</span>
        </span>
        <span className="shrink-0 tabular-nums">
          {width}px{scale && scale < 1 ? ` · thu nhỏ ${Math.round(scale * 100)}%` : ""}
        </span>
      </p>
      <div ref={boxRef} className="relative min-h-0 flex-1 overflow-hidden">
        {scale > 0 && (
          <div
            className={cn("absolute left-1/2 top-4 -translate-x-1/2 overflow-hidden bg-white", device === "mobile" ? "rounded-[28px] shadow-[0_0_0_8px_#1f1f1f,0_20px_50px_rgb(0_0_0/0.25)]" : "rounded-md shadow-[0_0_0_1px_var(--color-hub-line),0_12px_32px_rgb(0_0_0/0.10)]")}
            style={{ width: width * scale, height: height * scale }}
          >
            <iframe ref={frameRef} src={src} title={title} className="origin-top-left border-0" style={{ width, height, transform: `scale(${scale})` }} />
          </div>
        )}
      </div>
    </section>
  );
}

/**
 * Frame side of the protocol: subscribe to the parent's messages and announce readiness.
 * Returns the last message of type `type`. Messages from other origins/windows are ignored.
 */
export function usePreviewData<T extends { type: string }>(type: T["type"], onOther?: (data: unknown) => void): T | null {
  const [data, setData] = useState<T | null>(null);
  const onOtherRef = useRef(onOther);
  useEffect(() => {
    onOtherRef.current = onOther;
  }, [onOther]);
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== window.parent) return;
      if (e.data?.type === type) setData(e.data as T);
      else onOtherRef.current?.(e.data);
    };
    window.addEventListener("message", onMessage);
    window.parent.postMessage({ type: "kn-preview-ready" }, window.location.origin);
    return () => window.removeEventListener("message", onMessage);
  }, [type]);
  return data;
}

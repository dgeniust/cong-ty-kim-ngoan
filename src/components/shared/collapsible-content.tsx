"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Long content shown collapsed with "Xem thêm" / "Thu gọn" (e.g. a product's long description).
 *
 * - Collapsed by default to `collapsedHeight` px (also in the server HTML, so long content never jumps on load);
 *   short content is left untouched and gets no button.
 * - The whole text stays in the HTML (Google reads it); only the visible height changes.
 * - Accessible: the button has `aria-expanded` / `aria-controls`; collapsing scrolls back to the block if needed.
 */
export function CollapsibleContent({
  children,
  collapsedHeight = 520,
  className,
  buttonClassName,
  moreLabel = "Xem thêm",
  lessLabel = "Thu gọn",
}: {
  children: React.ReactNode;
  collapsedHeight?: number;
  className?: string;
  buttonClassName?: string;
  moreLabel?: string;
  lessLabel?: string;
}) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  /** null = not measured yet (server render): stay collapsed. */
  const [overflows, setOverflows] = useState<boolean | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // a little slack: content only slightly taller than the limit is simply shown in full
    const measure = () => setOverflows(el.scrollHeight > collapsedHeight + 80);
    measure();
    const ro = new ResizeObserver(measure); // images loading, fonts, window resize
    ro.observe(el);
    return () => ro.disconnect();
  }, [collapsedHeight]);

  const clamped = !open && overflows !== false;

  function toggle() {
    if (open) {
      const top = ref.current?.getBoundingClientRect().top ?? 0;
      if (top < 0) ref.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    }
    setOpen((o) => !o);
  }

  return (
    <div className={className}>
      <div
        id={id}
        ref={ref}
        style={clamped ? { maxHeight: collapsedHeight } : undefined}
        className={cn("scroll-mt-28", clamped && "overflow-hidden [mask-image:linear-gradient(to_bottom,black_65%,transparent)]")}
      >
        {children}
      </div>
      {overflows && (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={toggle}
          className={cn(
            "mt-4 inline-flex h-11 items-center gap-2 rounded-full border border-current/20 px-5 text-small font-semibold transition-colors hover:bg-current/5",
            buttonClassName,
          )}
        >
          {open ? lessLabel : moreLabel}
          <ChevronDown className={cn("size-4 transition-transform duration-200", open && "rotate-180")} aria-hidden />
        </button>
      )}
    </div>
  );
}

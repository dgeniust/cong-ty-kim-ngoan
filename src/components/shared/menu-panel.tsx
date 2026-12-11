"use client";

import { useBelowHeader } from "@/hooks/use-below-header";
import { cn } from "@/lib/utils";

/**
 * Full-screen mobile menu panel of every site header (hub, /phanbon, /lopxe, /satthep): fixed, starts at the
 * measured bottom of the header (`useBelowHeader`) so it never covers it, scrolls on its own, hidden from `lg`.
 * `top-16` is only the first-paint fallback before the measurement.
 */
export function MenuPanel({ id, className, children }: { id: string; className?: string; children: React.ReactNode }) {
  const ref = useBelowHeader<HTMLDivElement>();
  return (
    <div id={id} ref={ref} className={cn("fixed inset-x-0 bottom-0 top-16 overflow-y-auto overscroll-contain lg:hidden", className)}>
      {children}
    </div>
  );
}

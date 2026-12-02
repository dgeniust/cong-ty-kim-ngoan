import { HIGHLIGHT_NON_BE, NON_BE_TITLE } from "@/lib/non-be";

/**
 * Wraps UI that renders data NOT provided by the backend (local JSON / sample data).
 * When highlighting is on, the wrapped text is painted red (see `[data-non-be]` in globals.css) and
 * carries a tooltip; otherwise it renders its children untouched, so the visual design is unchanged.
 * `as="div"` for block content (lists, tables, sections).
 */
export function NonBe({ children, as = "span", className }: { children: React.ReactNode; as?: "span" | "div"; className?: string }) {
  if (!HIGHLIGHT_NON_BE) return <>{children}</>;
  const Tag = as;
  return (
    <Tag data-non-be="" title={NON_BE_TITLE} className={className}>
      {children}
    </Tag>
  );
}

/** Small red pill for whole sections/pages/menu items that do not use the backend at all. */
export function NonBeBadge({ label = "Chưa dùng BE" }: { label?: string }) {
  if (!HIGHLIGHT_NON_BE) return null;
  return (
    <span data-non-be="" title={NON_BE_TITLE} className="ml-1.5 inline-flex items-center rounded-full border border-current px-1.5 py-px align-middle text-[10px] font-semibold uppercase tracking-wide">
      {label}
    </span>
  );
}

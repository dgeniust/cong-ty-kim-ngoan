import { cn } from "@/lib/utils";

/**
 * "Chưa có nội dung" – shown where a block's content (Admin → Nội dung website) is empty.
 * The website shows only what the backend holds (no content in code), so empty blocks say so instead of crashing or showing mock text.
 */
export function EmptyNotice({ text = "Chưa có nội dung.", tone = "light", className }: { text?: string; tone?: "light" | "dark"; className?: string }) {
  return (
    <p
      role="note"
      className={cn(
        "rounded-xl border border-dashed px-4 py-6 text-center text-small",
        tone === "dark" ? "border-white/25 text-white/70" : "border-current/20 text-muted-foreground opacity-80",
        className,
      )}
    >
      {text}
    </p>
  );
}

/** Inline variant for an empty title (safe inside <h2>/<span>): a quiet "Chưa có nội dung". */
export function EmptyText({ text = "Chưa có nội dung" }: { text?: string }) {
  return <span className="text-small font-normal tracking-normal opacity-50">{text}</span>;
}

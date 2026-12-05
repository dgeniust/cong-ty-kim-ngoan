import { cn } from "@/lib/utils";

/**
 * Suggested labels for the backend `flag` field (free text, max 100 chars). Short, familiar shop words that
 * fit on a card corner. Admin can still type any other label.
 */
export const FLAG_SUGGESTIONS = ["Bán chạy", "Hàng mới", "Nổi bật", "Khuyến mãi", "Chính hãng", "Sắp hết hàng"] as const;

/** Recommended maximum length: longer labels are cut with "…" on cards. */
export const FLAG_MAX_RECOMMENDED = 20;

/** Colour by meaning, so the same word always looks the same on every site. */
function tone(flag: string): string {
  const f = flag.toLowerCase();
  if (/bán chạy|hot|best/.test(f)) return "bg-[#c2410c] text-white"; // orange: popular
  if (/mới|new/.test(f)) return "bg-[#15803d] text-white"; // green: new
  if (/khuyến mãi|giảm|sale|giá tốt|ưu đãi/.test(f)) return "bg-[#b91c1c] text-white"; // red: promotion
  if (/sắp hết|hết hàng|số lượng có hạn/.test(f)) return "bg-[#fbbf24] text-[#3b2f00]"; // amber: scarcity
  return "bg-[#0f3d2a] text-white"; // dark brand green: anything else ("Nổi bật", "Chính hãng"…)
}

/**
 * Product label badge ("Bán chạy", "Hàng mới"…) from the backend `flag`.
 * Input: the label text (nothing is drawn when empty). `size="sm"` for tables and small cards.
 * Placed by the caller – on cards and photos it goes in the TOP-LEFT corner.
 */
export function ProductFlag({ flag, size = "md", className }: { flag?: string | null; size?: "sm" | "md"; className?: string }) {
  const text = flag?.trim();
  if (!text) return null;
  return (
    <span
      title={text.length > FLAG_MAX_RECOMMENDED ? text : undefined}
      className={cn(
        "inline-block max-w-[14rem] truncate rounded-full font-semibold leading-tight shadow-sm",
        size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-[12px]",
        tone(text),
        className,
      )}
    >
      {text}
    </span>
  );
}

"use client";

/**
 * Product labels in the admin (PRODUCT_FLAG_FRONTEND_INTEGRATION.md):
 *  - `FlagPicker`: the product form's "Nhãn sản phẩm" – one label of the site's catalog, or none;
 *  - `FlagManagerDialog`: create / rename / delete the labels of one site (button "Quản lý nhãn").
 * A label belongs to one site; renaming keeps its id (every product shows the new name), deleting removes it from
 * every product that used it. The catalog comes from GET /api/v1/product-flags?site_type= (hooks/use-product-flags.ts).
 */
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Check, Loader2, PencilLine, Plus, Tag, Trash2, X } from "lucide-react";
import { ProductFlag, FLAG_MAX_RECOMMENDED, FLAG_SUGGESTIONS } from "@/components/shared/product-flag";
import { useCreateProductFlag, useDeleteProductFlag, useProductFlags, useRenameProductFlag } from "@/hooks/use-product-flags";
import { useNotify } from "@/hooks/use-notify";
import { isApiError } from "@/lib/api/errors";
import { SITE_TYPE_OF } from "@/lib/api/site-map";
import { cn } from "@/lib/utils";
import type { ProductFlagCatalogItem } from "@/types/api";
import { BTN_DANGER, BTN_PRIMARY, BTN_TEXT } from "./notion-ui";

type FlagSite = "phanbon" | "lopxe" | "satthep";

/** Backend limit of a label name (after trimming). */
const NAME_MAX = 100;

/** Readable message of a label write error. */
function flagError(e: unknown): string {
  if (isApiError(e)) {
    if (e.code === "PRODUCT_FLAG_EXISTS") return "Nhãn này đã có trong chuyên trang.";
    if (e.code === "PRODUCT_FLAG_NOT_FOUND") return "Nhãn không còn trên hệ thống – danh sách đã được tải lại.";
    if (e.status === 422) return "Tên nhãn dài 1–100 ký tự.";
    return e.message;
  }
  return "Mất kết nối tới máy chủ. Kiểm tra mạng rồi thử lại.";
}

/* --------------------------------- picker --------------------------------- */

/**
 * "Nhãn sản phẩm" of the product form. `value` = label id (`null` = none); `onChange(id, name)` also gives the name
 * for the live preview badge. A label deleted meanwhile is shown as such so the admin picks again.
 */
export function FlagPicker({ site, value, name, onChange, error }: { site: FlagSite; value: number | null; name?: string; onChange: (id: number | null, name?: string) => void; error?: string }) {
  const flags = useProductFlags(SITE_TYPE_OF[site]);
  const [managing, setManaging] = useState(false);
  const list = flags.data ?? [];
  const current = value !== null ? list.find((f) => f.id === value) : undefined;
  const missing = value !== null && flags.isSuccess && !current;
  const shown = current?.name ?? name;

  return (
    <div data-tour="peek-flags" className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor="product-flag" className="text-[13px] font-medium text-hub-ink/80">Nhãn sản phẩm</label>
        <button type="button" onClick={() => setManaging(true)} className={cn(BTN_TEXT, "h-7 px-2 text-[12px]")}>
          <Tag className="size-3.5" /> Quản lý nhãn
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <select
          id="product-flag"
          value={value ?? ""}
          disabled={flags.isPending}
          onChange={(e) => {
            const id = e.target.value ? Number(e.target.value) : null;
            onChange(id, id === null ? undefined : list.find((f) => f.id === id)?.name);
          }}
          aria-invalid={!!error || missing}
          className={cn("h-9 min-w-56 rounded-md border bg-hub-paper px-2 text-sm outline-none focus:shadow-[0_0_0_1px_var(--color-hub-blue)]", error || missing ? "border-[#d1242f]" : "border-hub-line")}
        >
          <option value="">— Không gắn nhãn —</option>
          {missing && <option value={value!}>{name ?? "Nhãn đã bị xoá"} (đã xoá)</option>}
          {list.map((f) => (
            <option key={f.id} value={f.id}>{f.name}</option>
          ))}
        </select>
        {flags.isPending && <Loader2 className="size-4 animate-spin text-hub-ink/40" aria-label="Đang tải nhãn" />}
        {shown && !missing && (
          <span className="inline-flex items-center gap-2 text-[12px] text-hub-ink/50">
            Xem trước <ProductFlag flag={shown} size="sm" />
          </span>
        )}
      </div>
      {flags.isError && <p className="text-[12px] text-[#d1242f]">Không tải được danh sách nhãn. <button type="button" className="underline" onClick={() => flags.refetch()}>Thử lại</button></p>}
      {(error || missing) && <p className="text-[12px] text-[#d1242f]">{error ?? "Nhãn này đã bị xoá – hãy chọn nhãn khác hoặc bỏ nhãn."}</p>}
      <p className="text-[12px] text-hub-ink/50">Hiện ở góc trên bên trái ảnh sản phẩm. Thêm, đổi tên hoặc xoá nhãn ở “Quản lý nhãn”.</p>
      {managing && (
        <FlagManagerDialog
          site={site}
          onClose={() => setManaging(false)}
          onCreated={(f) => onChange(f.id, f.name)}
          onDeleted={(id) => id === value && onChange(null)}
        />
      )}
    </div>
  );
}

/* --------------------------------- manager -------------------------------- */

/**
 * Labels of one site: add, rename (Enter to save, Esc to cancel), delete (confirmed – removed from every product).
 * `onCreated` lets the product form select a label just created; `onDeleted` clears a deleted selection.
 */
export function FlagManagerDialog({ site, onClose, onCreated, onDeleted }: { site: FlagSite; onClose: () => void; onCreated?: (f: ProductFlagCatalogItem) => void; onDeleted?: (id: number) => void }) {
  const siteType = SITE_TYPE_OF[site];
  const flags = useProductFlags(siteType);
  const create = useCreateProductFlag(siteType);
  const rename = useRenameProductFlag(siteType);
  const del = useDeleteProductFlag(siteType);
  const n = useNotify({ record: true });
  const [draft, setDraft] = useState("");
  const [addError, setAddError] = useState("");
  const [editing, setEditing] = useState<{ id: number; name: string; error?: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const list = flags.data ?? [];
  const taken = new Set(list.map((f) => f.name.trim()));

  // focus the "new label" box once, when the dialog opens (not on every rename keystroke)
  useEffect(() => inputRef.current?.focus(), []);

  // Esc: cancel a rename, else close the dialog – never the product form under it (capture + stop)
  const onEscape = useEffectEvent(() => {
    if (editing) setEditing(null);
    else onClose();
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onEscape();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  async function add(name: string) {
    const clean = name.trim();
    if (!clean) return setAddError("Nhập tên nhãn.");
    if (taken.has(clean)) return setAddError("Nhãn này đã có trong chuyên trang.");
    setAddError("");
    try {
      const f = await create.mutateAsync(clean);
      setDraft("");
      onCreated?.(f);
      n.success("Đã thêm nhãn", { description: f.name, record: false });
    } catch (e) {
      setAddError(flagError(e));
    }
  }

  async function saveRename() {
    if (!editing) return;
    const clean = editing.name.trim();
    const before = list.find((f) => f.id === editing.id);
    if (!clean) return setEditing({ ...editing, error: "Nhập tên nhãn." });
    if (clean === before?.name) return setEditing(null);
    try {
      await rename.mutateAsync({ id: editing.id, name: clean });
      setEditing(null);
      n.success("Đã đổi tên nhãn", { description: `${before?.name ?? ""} → ${clean} (mọi sản phẩm đang dùng nhãn này đổi theo)`, record: false });
    } catch (e) {
      setEditing({ ...editing, error: flagError(e) });
    }
  }

  async function remove(f: ProductFlagCatalogItem) {
    if (!confirm(`Xoá nhãn “${f.name}”?\nNhãn sẽ được gỡ khỏi mọi sản phẩm đang dùng. Không hoàn tác được.`)) return;
    try {
      await del.mutateAsync(f.id);
      onDeleted?.(f.id);
      n.success("Đã xoá nhãn", { description: f.name, record: false });
    } catch (e) {
      n.error("Chưa xoá được nhãn", { description: flagError(e), record: false });
    }
  }

  const suggestions = FLAG_SUGGESTIONS.filter((s) => !taken.has(s));

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center p-4">
      <button type="button" aria-label="Đóng" onClick={onClose} className="absolute inset-0 bg-black/30" />
      <div role="dialog" aria-modal="true" aria-label="Quản lý nhãn sản phẩm" className="relative flex max-h-[85vh] w-full max-w-lg flex-col rounded-xl bg-hub-paper shadow-2xl">
        <div className="flex items-center justify-between border-b border-hub-line px-5 py-3">
          <div>
            <p className="font-medium text-hub-ink">Nhãn sản phẩm</p>
            <p className="text-[12px] text-hub-ink/50">Chỉ dùng cho chuyên trang này. Đổi tên/xoá áp dụng cho mọi sản phẩm đang dùng nhãn.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Đóng" className="grid size-8 place-items-center rounded-md hover:bg-hub-ink/5">
            <X className="size-4" />
          </button>
        </div>

        <form
          className="space-y-2 border-b border-hub-line px-5 py-4"
          onSubmit={(e) => {
            e.preventDefault();
            void add(draft);
          }}
        >
          <div className="flex gap-2">
            <input
              ref={inputRef}
              value={draft}
              maxLength={NAME_MAX}
              onChange={(e) => {
                setDraft(e.target.value);
                setAddError("");
              }}
              placeholder="Tên nhãn mới, VD: Bán chạy"
              aria-label="Tên nhãn mới"
              aria-invalid={!!addError}
              className="h-9 flex-1 rounded-md border border-hub-line bg-hub-paper px-3 text-sm outline-none focus:shadow-[0_0_0_1px_var(--color-hub-blue)]"
            />
            <button type="submit" disabled={create.isPending} className={BTN_PRIMARY}>
              {create.isPending ? <Loader2 className="animate-spin" /> : <Plus />} Thêm
            </button>
          </div>
          {draft.trim().length > FLAG_MAX_RECOMMENDED && !addError && <p className="text-[12px] text-hub-ink/50">Nhãn dài hơn {FLAG_MAX_RECOMMENDED} ký tự sẽ bị cắt “…” trên thẻ sản phẩm.</p>}
          {addError && <p className="text-[12px] text-[#d1242f]">{addError}</p>}
          {suggestions.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Nhãn gợi ý">
              <span className="text-[12px] text-hub-ink/50">Gợi ý:</span>
              {suggestions.map((s) => (
                <button key={s} type="button" disabled={create.isPending} onClick={() => void add(s)} className="rounded-full border border-hub-line px-2.5 py-1 text-[12px] text-hub-ink/70 hover:bg-hub-canvas">
                  + {s}
                </button>
              ))}
            </div>
          )}
        </form>

        <ul className="min-h-24 flex-1 divide-y divide-hub-line overflow-y-auto px-2 py-1">
          {flags.isPending && <li className="flex items-center gap-2 px-3 py-4 text-sm text-hub-ink/50"><Loader2 className="size-4 animate-spin" /> Đang tải…</li>}
          {flags.isError && <li className="px-3 py-4 text-sm text-[#d1242f]">Không tải được danh sách nhãn.</li>}
          {flags.isSuccess && list.length === 0 && <li className="px-3 py-4 text-sm text-hub-ink/50">Chưa có nhãn nào – thêm ở ô phía trên.</li>}
          {list.map((f) => (
            <li key={f.id} className="flex items-center gap-2 px-3 py-2">
              {editing?.id === f.id ? (
                <form
                  className="flex flex-1 flex-col gap-1"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void saveRename();
                  }}
                >
                  <div className="flex items-center gap-2">
                    <input
                      autoFocus
                      value={editing.name}
                      maxLength={NAME_MAX}
                      onChange={(e) => setEditing({ id: f.id, name: e.target.value })}
                      aria-label={`Tên mới cho nhãn ${f.name}`}
                      className="h-8 flex-1 rounded-md border border-hub-line px-2 text-sm outline-none focus:shadow-[0_0_0_1px_var(--color-hub-blue)]"
                    />
                    <button type="submit" disabled={rename.isPending} aria-label="Lưu tên" className={cn(BTN_TEXT, "h-8 px-2")}>
                      {rename.isPending ? <Loader2 className="animate-spin" /> : <Check />}
                    </button>
                    <button type="button" onClick={() => setEditing(null)} aria-label="Huỷ đổi tên" className={cn(BTN_TEXT, "h-8 px-2")}>
                      <X />
                    </button>
                  </div>
                  {editing.error && <p className="text-[12px] text-[#d1242f]">{editing.error}</p>}
                </form>
              ) : (
                <>
                  <span className="flex-1"><ProductFlag flag={f.name} size="sm" /></span>
                  <button type="button" onClick={() => setEditing({ id: f.id, name: f.name })} aria-label={`Đổi tên nhãn ${f.name}`} className={cn(BTN_TEXT, "h-8 px-2 text-[12px]")}>
                    <PencilLine className="size-3.5" /> Đổi tên
                  </button>
                  <button type="button" onClick={() => void remove(f)} disabled={del.isPending} aria-label={`Xoá nhãn ${f.name}`} className={cn(BTN_DANGER, "h-8 px-2 text-[12px]")}>
                    <Trash2 className="size-3.5" /> Xoá
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

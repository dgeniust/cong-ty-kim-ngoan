"use client";

/**
 * Backend category management (new screen – categories were fixed in code before).
 * Reads:  GET /api/v1/categories?site_type= (flat, id asc) – indented into a tree client-side.
 * Writes: POST /api/v1/admin/categories, PUT/DELETE /api/v1/admin/categories/{id} (browser → backend, bearer token).
 * Delete is optimistic and rolled back on 409 CATEGORY_HAS_DEPENDENTS.
 */
import { useMemo, useState } from "react";
import { FolderTree, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { useCategories, useCreateCategory, useDeleteCategory, useUpdateCategory } from "@/hooks/use-categories";
import { useSlugCheck } from "@/hooks/use-slug-check";
import { useNotify } from "@/hooks/use-notify";
import { SLUG_MAX_LENGTH } from "@/lib/api/constants";
import { getErrorMessage, isApiError, SLUG_CONFLICT_CODES } from "@/lib/api/errors";
import { SITE_TYPE_OF } from "@/lib/api/site-map";
import { cn } from "@/lib/utils";
import type { VerticalId } from "@/lib/verticals";
import type { Category, SiteType } from "@/types/api";
import { categoryFormSchema } from "@/validations/category.schema";
import { fieldErrors, slugify } from "@/validations/common.schema";
import { BTN_PRIMARY, BTN_TEXT, PageHeader } from "./notion-ui";

const SITES: { id: VerticalId; label: string }[] = [
  { id: "phanbon", label: "Phân bón" },
  { id: "lopxe", label: "Lốp xe" },
  { id: "satthep", label: "Sắt thép" },
];

const INPUT =
  "w-full rounded-lg border border-hub-line bg-hub-paper px-3 py-2 text-[15px] text-hub-ink outline-none focus:border-hub-blue focus:shadow-[0_0_0_3px_var(--color-hub-blue-tint)] aria-[invalid=true]:border-[#d1242f]";

type Row = Category & { depth: number };

/** Depth-first order (parents before children); orphans are shown as roots. */
function toRows(list: Category[]): Row[] {
  const ids = new Set(list.map((c) => c.id));
  const kids = new Map<number | null, Category[]>();
  for (const c of list) {
    const key = c.parent_id !== null && ids.has(c.parent_id) ? c.parent_id : null;
    kids.set(key, [...(kids.get(key) ?? []), c]);
  }
  const rows: Row[] = [];
  const seen = new Set<number>();
  const walk = (parent: number | null, depth: number) => {
    for (const c of kids.get(parent) ?? []) {
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      rows.push({ ...c, depth });
      walk(c.id, depth + 1);
    }
  };
  walk(null, 0);
  return rows;
}

/** A category and all its descendants (cannot be chosen as its parent). */
function subtree(id: number, list: Category[]) {
  const out = new Set([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const c of list) {
      if (c.parent_id !== null && out.has(c.parent_id) && !out.has(c.id)) {
        out.add(c.id);
        grew = true;
      }
    }
  }
  return out;
}

type Form = { id: number | null; originalSlug?: string; site_type: SiteType; name: string; slug: string; parent_id: number | null };

export function BeCategoryManager() {
  const [site, setSite] = useState<VerticalId>("phanbon");
  const siteType = SITE_TYPE_OF[site];
  const [form, setForm] = useState<Form | null>(null);
  const { data, isLoading, isError, error, refetch } = useCategories(siteType);
  const del = useDeleteCategory();
  const n = useNotify();
  const rows = useMemo(() => toRows(data ?? []), [data]);

  async function remove(c: Category) {
    if (!confirm(`Xoá danh mục "${c.name}"? Không xoá được nếu còn danh mục con hoặc sản phẩm.`)) return;
    try {
      await del.mutateAsync(c.id);
      n.success("Đã xoá danh mục");
      if (form?.id === c.id) setForm(null);
    } catch {
      /* toast shown by the query client */
    }
  }

  return (
    <>
      <PageHeader
        icon={<FolderTree />}
        title="Danh mục sản phẩm"
        description="Danh mục lưu trên backend, dùng chung cho website và trang quản trị. Sản phẩm chỉ gán được vào danh mục cùng chuyên trang."
        actions={
          <button type="button" className={BTN_PRIMARY} onClick={() => setForm({ id: null, site_type: siteType, name: "", slug: "", parent_id: null })}>
            <Plus className="size-4" /> Thêm danh mục
          </button>
        }
      >
        <div role="tablist" aria-label="Chuyên trang" className="mt-6 flex gap-1">
          {SITES.map((s) => (
            <button
              key={s.id}
              role="tab"
              aria-selected={site === s.id}
              onClick={() => {
                setSite(s.id);
                setForm(null);
              }}
              className={cn("h-8 rounded-md px-3 text-sm font-medium", site === s.id ? "bg-hub-ink text-white" : "text-hub-ink/70 hover:bg-hub-ink/5")}
            >
              {s.label}
            </button>
          ))}
        </div>
      </PageHeader>

      <div className="mx-auto grid max-w-5xl gap-6 px-5 pb-24 sm:px-10 lg:grid-cols-[1fr_340px]">
        <div className="overflow-hidden rounded-xl border border-hub-line bg-hub-paper">
          {isLoading ? (
            <div className="space-y-2 p-4" aria-busy="true">
              {Array.from({ length: 5 }, (_, i) => (
                <div key={i} className="h-8 animate-pulse rounded-md bg-hub-canvas" />
              ))}
            </div>
          ) : isError ? (
            <div className="space-y-3 p-5">
              <p role="alert" className="rounded-lg bg-hub-coral-soft px-3 py-2 text-sm text-[#9b2c1f]">{getErrorMessage(error)}</p>
              <button type="button" className={BTN_TEXT} onClick={() => refetch()}>Thử lại</button>
            </div>
          ) : rows.length === 0 ? (
            <p className="p-10 text-center text-sm text-hub-ink/50">Chưa có danh mục cho chuyên trang này.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-hub-line text-left text-[12px] text-hub-ink/50">
                  <th className="px-4 py-2 font-medium">Tên</th>
                  <th className="px-4 py-2 font-medium">Đường dẫn</th>
                  <th className="w-24 px-4 py-2" />
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.id} className="border-b border-hub-line last:border-0 hover:bg-hub-ink/[0.02]">
                    <td className="px-4 py-2" style={{ paddingLeft: 16 + c.depth * 20 }}>
                      {c.depth > 0 && <span className="mr-1 text-hub-ink/30">└</span>}
                      <span className={c.depth === 0 ? "font-semibold text-hub-ink" : "text-hub-ink/85"}>{c.name}</span>
                    </td>
                    <td className="px-4 py-2 font-mono text-[12px] text-hub-ink/50">{c.slug}</td>
                    <td className="px-2 py-1 text-right">
                      <button type="button" aria-label={`Sửa ${c.name}`} onClick={() => setForm({ id: c.id, originalSlug: c.slug, site_type: c.site_type, name: c.name, slug: c.slug, parent_id: c.parent_id })} className="grid size-8 place-items-center rounded-md text-hub-ink/60 hover:bg-hub-ink/5 hover:text-hub-ink inline-grid">
                        <Pencil className="size-4" />
                      </button>
                      <button type="button" aria-label={`Xoá ${c.name}`} onClick={() => remove(c)} className="inline-grid size-8 place-items-center rounded-md text-hub-ink/60 hover:bg-[#d1242f]/10 hover:text-[#d1242f]">
                        <Trash2 className="size-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        {form && <CategoryForm key={`${form.id ?? "new"}-${site}`} initial={form} categories={data ?? []} onDone={() => setForm(null)} />}
      </div>
    </>
  );
}

function CategoryForm({ initial, categories, onDone }: { initial: Form; categories: Category[]; onDone: () => void }) {
  const [f, setF] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const create = useCreateCategory();
  const update = useUpdateCategory();
  const n = useNotify();
  const pending = create.isPending || update.isPending;
  const slugStatus = useSlugCheck("categories", f.slug, initial.originalSlug);
  const blocked = useMemo(() => (f.id ? subtree(f.id, categories) : new Set<number>()), [f.id, categories]);
  const parents = toRows(categories).filter((c) => !blocked.has(c.id));
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const parsed = categoryFormSchema.safeParse(f);
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    if (slugStatus === "taken") return setErrors({ slug: "Đường dẫn đã tồn tại, hãy chọn đường dẫn khác" });
    setErrors({});
    try {
      if (f.id) await update.mutateAsync({ id: f.id, body: parsed.data });
      else await create.mutateAsync(parsed.data);
      n.success(f.id ? "Đã cập nhật danh mục" : "Đã tạo danh mục");
      onDone();
    } catch (err) {
      if (isApiError(err) && SLUG_CONFLICT_CODES.has(err.code)) setErrors({ slug: err.message });
      else if (isApiError(err) && err.code.startsWith("CATEGORY_")) setErrors({ parent_id: err.message });
      else setFormError(getErrorMessage(err));
    }
  }

  const slugHint = { idle: "Chữ thường a-z, số 0-9, dấu - đơn giữa các phần", checking: "Đang kiểm tra…", available: "Có thể sử dụng", taken: "Đã tồn tại", error: "Không kiểm tra được" }[slugStatus];

  return (
    <form onSubmit={submit} noValidate className="h-fit space-y-4 rounded-xl border border-hub-line bg-hub-paper p-5 lg:sticky lg:top-6">
      <div className="flex items-center justify-between">
        <h2 className="text-[17px] font-semibold text-hub-ink">{f.id ? "Sửa danh mục" : "Thêm danh mục"}</h2>
        <button type="button" onClick={onDone} aria-label="Đóng" className="grid size-8 place-items-center rounded-md hover:bg-hub-ink/5">
          <X className="size-4" />
        </button>
      </div>
      <label className="block">
        <span className="mb-1.5 block text-[13px] font-medium text-hub-ink/75">Tên danh mục *</span>
        <input className={INPUT} value={f.name} maxLength={160} aria-invalid={!!errors.name} onChange={(e) => set("name", e.target.value)} />
        {errors.name && <span className="mt-1 block text-[13px] text-[#d1242f]">{errors.name}</span>}
      </label>
      <label className="block">
        <span className="mb-1.5 flex items-center justify-between text-[13px] font-medium text-hub-ink/75">
          Đường dẫn *
          <button type="button" className="text-[12px] font-medium text-hub-blue hover:underline" onClick={() => set("slug", slugify(f.name, SLUG_MAX_LENGTH.category))}>Tạo từ tên</button>
        </span>
        <input className={cn(INPUT, "font-mono text-sm")} value={f.slug} maxLength={SLUG_MAX_LENGTH.category} spellCheck={false} aria-invalid={!!errors.slug || slugStatus === "taken"} onChange={(e) => set("slug", e.target.value)} />
        <span className={cn("mt-1 block text-[12px]", errors.slug || slugStatus === "taken" ? "text-[#d1242f]" : slugStatus === "available" ? "text-[#1a6b46]" : "text-hub-ink/45")}>
          {errors.slug ?? slugHint}
        </span>
      </label>
      <label className="block">
        <span className="mb-1.5 block text-[13px] font-medium text-hub-ink/75">Danh mục cha</span>
        <select className={INPUT} value={f.parent_id ?? ""} aria-invalid={!!errors.parent_id} onChange={(e) => set("parent_id", e.target.value ? Number(e.target.value) : null)}>
          <option value="">— Danh mục gốc —</option>
          {parents.map((c) => (
            <option key={c.id} value={c.id}>
              {"— ".repeat(c.depth)}
              {c.name}
            </option>
          ))}
        </select>
        {errors.parent_id && <span className="mt-1 block text-[13px] text-[#d1242f]">{errors.parent_id}</span>}
      </label>
      {formError && <p role="alert" className="rounded-lg bg-hub-coral-soft px-3 py-2 text-sm text-[#9b2c1f]">{formError}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className={BTN_TEXT} onClick={onDone}>Huỷ</button>
        <button type="submit" disabled={pending} className={BTN_PRIMARY}>
          {pending && <Loader2 className="size-4 animate-spin" />} Lưu
        </button>
      </div>
    </form>
  );
}


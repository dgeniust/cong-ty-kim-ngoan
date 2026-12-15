"use client";

import { MAX_PRODUCT_IMAGES } from "@/lib/api/constants";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { ArrowDownWideNarrow, ArrowUpNarrowWide, ArrowUpRight, Columns2, Copy, Eye, EyeOff, FileSpreadsheet, Loader2, Monitor, Package, PencilLine, Plus, Search, Send, Smartphone, Trash2, X } from "lucide-react";
import type { SortOrder } from "@/types/api";
import Link from "next/link";
import { Segmented, useWide, WIDE, type PreviewDevice, type PreviewMode } from "./preview/live-preview";
import { ProductPreviewPane, type ProductPreviewData } from "./product-preview-pane";
import type { FieldErrors } from "@/app/admin/actions";
import { copyProductImages, deleteProduct, loadProductForEdit, saveProduct, setProductsPublished, type ProductCore } from "@/lib/admin/backend-writes";
import { useNotify } from "@/hooks/use-notify";
import { failure } from "./notify-helpers";
import { ProductArt } from "@/components/shared/product-art";
import { SmartImage } from "@/components/shared/smart-image";
import { FLAG_MAX_RECOMMENDED, FLAG_SUGGESTIONS, ProductFlag } from "@/components/shared/product-flag";
import type { ArtKind } from "@/types/catalog";
import { catalogProductSchema, fertilizerProductSchema } from "@/lib/products/schema";
import { cn } from "@/lib/utils";
import { usePagination } from "@/hooks/use-pagination";
import { PER_PAGE } from "@/lib/pagination/core";
import { useAdminProductCounts, useAdminProductIndex, useAdminProductPage, useRefreshAdminProducts } from "@/hooks/use-admin-products";
import { useCategories } from "@/hooks/use-categories";
import { SITE_TYPE_OF } from "@/lib/api/site-map";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { AdminPager } from "./admin-pager";
import { useSlugCheck } from "@/hooks/use-slug-check";
import { BTN_DANGER, BTN_PRIMARY, BTN_TEXT, ImagesField, PageHeader, RichTextField, SlugHint, TextField, WIDE_PAGE } from "./notion-ui";

export type AdminSite = "phanbon" | "lopxe" | "satthep";
type Pair = { name: string; value: string };
/** Shared shape for both product kinds – unused fields are dropped before submitting. */
export type AdminProduct = {
  /** Backend id (bulk publish / duplicate). */
  beId?: number;
  /** `false` = draft: hidden on the website (Excel imports start as drafts). */
  published?: boolean;
  /** Backend `updated_at` (ISO) – "Cập nhật" column of the list. */
  updatedAt?: string;
  slug: string;
  name: string;
  categorySlug: string;
  sku: string;
  shortDescription: string;
  /** Long description: rich-text HTML (see components/shared/rich-text). */
  description: string;
  images?: string[];
  /** Badge label (backend `flag`, max 100 chars, "" = none) – e.g. "Bán chạy", "Hàng mới". */
  flag?: string;
  featured?: boolean;
  isNew?: boolean;
  // fertilizer
  packing?: string[];
  origin?: string;
  ingredients?: Pair[];
  uses?: string[];
  usage?: string[];
  crops?: string[];
  // tyres / steel
  brand?: string;
  keySpec?: string;
  specs?: Pair[];
  highlights?: string[];
  art?: ArtKind;
};

/** Recommended maximum length of the short description (fits two lines on a product card). */
const SHORT_MAX = 160;

const META: Record<AdminSite, { title: string; noun: string; path: string; description: string; dot: string }> = {
  phanbon: { title: "Phân bón", noun: "sản phẩm phân bón", path: "/phanbon/san-pham", description: "Phân bón, thuốc BVTV hiển thị ở chuyên trang /phanbon và khối sản phẩm trên landing tổng.", dot: "bg-sector-phanbon" },
  lopxe: { title: "Lốp xe", noun: "mẫu lốp", path: "/lopxe/san-pham", description: "Các mẫu lốp hiển thị ở chuyên trang /lopxe: danh mục, bộ lọc thương hiệu, khối bán chạy.", dot: "bg-sector-lopxe" },
  satthep: { title: "Sắt thép", noun: "sản phẩm thép", path: "/satthep/san-pham", description: "Thép xây dựng, thép hình, ống, tôn hiển thị ở chuyên trang /satthep.", dot: "bg-sector-satthep" },
};

/* TODO(BE): restore together with the commented-out art picker that uses it
const ART_LABEL: Record<ArtKind, string> = {
  tyre: "Lốp du lịch", "tyre-at": "Lốp địa hình", "tyre-truck": "Lốp tải", rebar: "Thép cây", ibeam: "Thép hình", pipe: "Ống thép", box: "Thép hộp", roofing: "Tôn lợp", coil: "Cuộn", plate: "Tấm",
};
*/

// Flat Notion-style label colours, assigned stably per category.
const TAG_TONES = ["bg-hub-sky-soft text-[#0b5394]", "bg-hub-mint-soft text-[#1a6b46]", "bg-hub-marigold-soft text-[#7a5200]", "bg-hub-coral-soft text-[#9b2c1f]", "bg-[#efe6fb] text-[#5b2a86]", "bg-hub-canvas text-hub-ink/70"];

function slugify(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}

const blank = (site: AdminSite): AdminProduct =>
  site === "phanbon"
    ? { published: true, slug: "", name: "", categorySlug: "", sku: "", shortDescription: "", description: "", images: [], packing: [], origin: "", ingredients: [], uses: [], usage: [], crops: [] }
    : { published: true, slug: "", name: "", categorySlug: "", sku: "", shortDescription: "", description: "", images: [], brand: "", keySpec: "", specs: [], highlights: [], art: site === "lopxe" ? "tyre" : "rebar" };

/** Keeps only the fields of the right product kind before validating / submitting. */
function payload(site: AdminSite, p: AdminProduct) {
  const common = { slug: p.slug, name: p.name, categorySlug: p.categorySlug, sku: p.sku, shortDescription: p.shortDescription, description: p.description, featured: p.featured || undefined, isNew: p.isNew || undefined, published: p.published !== false, flag: (p.flag ?? "").trim() };

  if (site === "phanbon") return { ...common, images: p.images ?? [], packing: p.packing ?? [], origin: p.origin ?? "", ingredients: p.ingredients ?? [], uses: p.uses ?? [], usage: p.usage ?? [], crops: p.crops ?? [] };
  return { ...common, brand: p.brand ?? "", keySpec: p.keySpec ?? "", specs: p.specs ?? [], highlights: p.highlights ?? [], art: p.art, images: p.images?.length ? p.images : undefined };
}

function validate(site: AdminSite, p: AdminProduct): FieldErrors {
  const body = payload(site, p);
  const r = site === "phanbon" ? fertilizerProductSchema.safeParse(body) : catalogProductSchema.safeParse({ ...body, site });
  if (r.success) return {};
  const out: FieldErrors = {};
  for (const i of r.error.issues) out[i.path.map(String).join(".")] ??= i.message;
  return out;
}

function Thumb({ p, className }: { p: AdminProduct; className?: string }) {
  const img = p.images?.[0];
  return (
    <span className={cn("relative grid shrink-0 place-items-center overflow-hidden rounded-md bg-hub-canvas", className)}>
      {img ? <SmartImage src={img} alt={p.name} fill sizes="48px" className="object-cover" /> : p.art ? <ProductArt kind={p.art} className="!size-[80%]" /> : <Package className="size-4 text-hub-ink/30" />}
    </span>
  );
}

/**
 * Product database of one site (list + editor). `preview` carries what the live preview needs besides the
 * form (company settings, categories with their parents) – see product-preview-pane.tsx.
 */
const FILTER_SELECT = "h-8 max-w-44 truncate rounded-md bg-hub-canvas px-2 text-sm text-hub-ink/80 outline-none focus:shadow-[0_0_0_1px_var(--color-hub-blue)]";

/** Vietnam time: "15/12/2026" (`"date"`, the list column) or "20:13:05 15/12/2026" (`true`, the tooltip). */
const formatUpdated = (iso: string, full: boolean | "date" = false) =>
  new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...(full === "date" ? {} : { hour: "2-digit", minute: "2-digit" }),
    ...(full === true ? { second: "2-digit" } : {}),
  }).format(new Date(iso));

/** Sort fields of the admin list = the backend's `sort_by` values (FRONTEND_API_INTEGRATION.md §1.6). */
type AdminSortBy = "updated_at" | "created_at" | "name" | "id";
const ADMIN_SORTS: { value: AdminSortBy; label: string }[] = [
  { value: "created_at", label: "Mới nhất (ngày tạo)" },
  { value: "updated_at", label: "Ngày cập nhật" },
  { value: "name", label: "Tên" },
  { value: "id", label: "Mã (ID)" },
];
/** Default list order: newest product first. */
const DEFAULT_SORT: AdminSortBy = "created_at";
const orderLabel = (by: AdminSortBy, order: SortOrder) => (by === "name" ? (order === "asc" ? "A → Z" : "Z → A") : by === "id" ? (order === "asc" ? "Nhỏ → lớn" : "Lớn → nhỏ") : order === "asc" ? "Cũ → mới" : "Mới → cũ");

export function ProductManager({ site, categories, brands, preview, initialView = "all" }: { site: AdminSite; categories: { slug: string; name: string }[]; brands: string[]; preview: ProductPreviewData; initialView?: "all" | "draft" }) {
  const meta = META[site];
  const refresh = useRefreshAdminProducts();
  const [view, setView] = useState<"all" | "published" | "draft">(initialView);
  /** Selected rows (backend ids) for the bulk "Đăng / Chuyển về nháp" bar. */
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulk, setBulk] = useState<{ done: number; total: number } | null>(null);
  const [duplicating, setDuplicating] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  // label filter: "" = every product, NO_FLAG = products without a label, otherwise one label (case-insensitive)
  const [flagFilter, setFlagFilter] = useState("");
  const [sortBy, setSortBy] = useState<AdminSortBy>(DEFAULT_SORT);
  const [order, setOrder] = useState<SortOrder>("desc");
  const [editing, setEditing] = useState<{ original: string | null; data: AdminProduct } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<AdminProduct | null>(null);
  const [deleting, startDelete] = useTransition();
  const [opening, setOpening] = useState<string | null>(null);
  const n = useNotify({ record: true });

  const catName = useMemo(() => new Map(categories.map((c) => [c.slug, c.name])), [categories]);
  const catTone = useMemo(() => new Map(categories.map((c, i) => [c.slug, TAG_TONES[i % TAG_TONES.length]])), [categories]);

  // All data from the ADMIN API (GET /admin/products, drafts included, never cached by Next) – the public
  // /products list is published-only and cached for visitors. Filters, sort and pages are done by the backend.
  const index = useAdminProductIndex(site); // whole set: label options, taken slugs, preview "related"
  const products = useMemo(() => index.data ?? [], [index.data]);
  const counts = useAdminProductCounts(site);
  const beCategories = useCategories(SITE_TYPE_OF[site]);
  const categoryId = cat ? beCategories.data?.find((c) => c.slug === cat)?.id : undefined;
  const name = useDebouncedValue(q.trim(), 300);

  // label options: labels in use, with counts (case-insensitive)
  const flags = useMemo(() => {
    const m = new Map<string, { flag: string; n: number }>();
    for (const p of products) {
      const f = p.flag?.trim();
      if (!f) continue;
      const k = f.toLocaleLowerCase("vi");
      const hit = m.get(k);
      if (hit) hit.n++;
      else m.set(k, { flag: f, n: 1 });
    }
    return [...m.values()].sort((a, b) => b.n - a.n || a.flag.localeCompare(b.flag, "vi"));
  }, [products]);

  // backend pagination: 15 per page; the hook only tracks the page (back to 1 when a filter/tab changes)
  const [pageInfo, setPageInfo] = useState({ pages: 1, total: 0 });
  const pager = usePagination({ ...pageInfo, perPage: PER_PAGE.admin, resetKey: [view, name, cat, flagFilter, sortBy, order] });
  const list = useAdminProductPage(site, {
    page: pager.page,
    perPage: PER_PAGE.admin,
    view,
    name,
    categoryId,
    flag: flagFilter,
    sortBy,
    order,
  });
  const pageRows = useMemo(() => list.data?.items ?? [], [list.data]);
  if (list.data && (list.data.pages !== pageInfo.pages || list.data.total !== pageInfo.total)) setPageInfo({ pages: list.data.pages, total: list.data.total });
  const loading = list.isPending || (cat !== "" && beCategories.isPending);

  const views = [
    { id: "all" as const, label: "Tất cả", n: counts.all },
    { id: "published" as const, label: "Đã đăng", n: counts.published },
    { id: "draft" as const, label: "Nháp", n: counts.draft },
  ];

  const selectable = pageRows.filter((p) => p.beId !== undefined);
  // selection survives page changes: rows of other pages come from the index (drafts included)
  const selectedRows = [...new Map([...products, ...pageRows].filter((p) => p.beId !== undefined && selected.has(p.beId)).map((p) => [p.beId, p])).values()];
  const selectedDrafts = selectedRows.filter((p) => p.published === false);
  const selectedPublished = selectedRows.filter((p) => p.published !== false);
  const allShownSelected = selectable.length > 0 && selectable.every((p) => selected.has(p.beId!));
  const toggle = (id: number) => setSelected((s) => { const n2 = new Set(s); if (n2.has(id)) n2.delete(id); else n2.add(id); return n2; });
  const toggleAll = () => setSelected(allShownSelected ? new Set() : new Set(selectable.map((p) => p.beId!)));

  /** Bulk publish / unpublish the selected products (one request each, one cache refresh at the end). */
  async function bulkPublish(publish: boolean) {
    const targets = publish ? selectedDrafts : selectedPublished;
    if (!targets.length || bulk) return;
    setBulk({ done: 0, total: targets.length });
    const res = await setProductsPublished(targets.map((p) => p.beId!), publish, (done, total) => setBulk({ done, total }));
    setBulk(null);
    if (res.ok) n.success(publish ? `Đã đăng ${res.ok} sản phẩm` : `Đã chuyển ${res.ok} sản phẩm về nháp`, { description: publish ? `Đã hiện trên chuyên trang ${meta.title}.` : "Đã ẩn khỏi website." });
    if (res.failed.length) n.error(`${res.failed.length} sản phẩm chưa cập nhật được`, { description: res.failed[0].error });
    setSelected(new Set());
    refresh();
  }

  /**
   * Duplicate a product: same category, descriptions (images inside the description included) and photos, a new
   * name/slug, saved as a DRAFT. Opens the editor so the admin changes what differs before saving.
   */
  async function duplicate(p: AdminProduct) {
    if (duplicating || opening) return;
    setDuplicating(p.slug);
    try {
      const res = await loadProductForEdit(site, p.beId!);
      if (!res.ok) {
        n.error("Chưa nhân bản được", { description: res.error, record: false });
        if (res.gone) refresh();
        return;
      }
      const photos = await copyProductImages(res.product.images);
      const taken = new Set(products.map((x) => x.slug));
      const base = `${p.slug}-ban-sao`.slice(0, 200);
      let slug = base;
      for (let i = 2; taken.has(slug); i++) slug = `${base}-${i}`;
      setEditing({
        original: null,
        data: { ...structuredClone(p), ...res.product, beId: undefined, published: false, name: `${p.name} (bản sao)`, slug, images: photos.images },
      });
      if (photos.skipped) n.warning(`${photos.skipped} ảnh chưa sao chép được`, { description: "Hãy tải lại ảnh đó trong bản sao trước khi lưu.", record: false });
    } finally {
      setDuplicating(null);
    }
  }

  /**
   * Open the editor with the FULL backend product. The list (`GET /products`) only has `short_description`;
   * the long description is read from the detail API first, otherwise the form would open with an empty
   * long description and saving would erase it on the backend.
   */
  async function openEdit(p: AdminProduct) {
    if (opening) return;
    setOpening(p.slug);
    try {
      const res = await loadProductForEdit(site, p.beId!);
      if (res.ok) setEditing({ original: p.slug, data: { ...structuredClone(p), ...res.product } });
      else {
        n.error("Chưa mở được sản phẩm", { description: res.error, record: false });
        if (res.gone) refresh(); // deleted elsewhere: drop the stale row
      }
    } catch {
      n.error("Chưa mở được sản phẩm", { description: "Mất kết nối tới máy chủ. Kiểm tra mạng rồi thử lại.", record: false });
    } finally {
      setOpening(null);
    }
  }

  function remove() {
    if (!confirmDelete) return;
    const target = confirmDelete;
    startDelete(async () => {
      // No "undo": the backend deletes the product together with its images in the bucket (doc §4 DELETE),
      // so a re-created product could neither get its images nor (from the list) its long description back.
      const res = await n.promise(deleteProduct(site, target.beId!), {
        loading: { title: "Đang xoá sản phẩm…", description: target.name },
        success: { title: "Đã xoá sản phẩm", description: `“${target.name}” đã gỡ khỏi chuyên trang ${meta.title}` },
        error: failure("Chưa xoá được sản phẩm"),
      });
      setConfirmDelete(null);
      if (res?.ok) setEditing(null);
      if (res?.ok || (res && !res.ok && res.code === "GONE")) {
        setEditing(null);
        setSelected((sel) => { const next = new Set(sel); next.delete(target.beId!); return next; });
        refresh();
      }
    });
  }

  return (
    <>
      <PageHeader wide
        icon={<Package />}
        title={meta.title}
        description={meta.description}
        actions={
          <>
            <Link href={`/admin/san-pham/nhap-excel?nganh=${site}`} className={BTN_TEXT}>
              <FileSpreadsheet /> Nhập từ Excel
            </Link>
            <button type="button" data-tour="product-add" onClick={() => setEditing({ original: null, data: blank(site) })} className={BTN_PRIMARY}>
              <Plus /> Thêm sản phẩm
            </button>
          </>
        }
      />

      {/* full table width (no horizontal scrolling on a laptop/desktop screen) */}
      <div className={cn("mx-auto px-5 pb-24 sm:px-10", WIDE_PAGE)}>
        {/* view bar + tools, Notion-database style */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hub-line pb-2">
          <div role="tablist" aria-label="Chế độ xem" data-tour="db-views" className="flex gap-1">
            {views.map((v) => (
              <button
                key={v.id}
                type="button"
                role="tab"
                aria-selected={view === v.id}
                onClick={() => { setView(v.id); setSelected(new Set()); }}
                className={cn("relative inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-sm transition-colors", view === v.id ? "font-medium text-hub-ink after:absolute after:inset-x-2 after:-bottom-2 after:h-0.5 after:rounded-full after:bg-hub-ink" : "text-hub-ink/55 hover:bg-hub-ink/5 hover:text-hub-ink")}
              >
                {v.label} <span className="text-[12px] tabular-nums text-hub-ink/40">{v.n ?? "…"}</span>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative" data-tour="db-search">
              <span className="sr-only">Tìm sản phẩm</span>
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-hub-ink/40" aria-hidden />
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm theo tên sản phẩm…" className="h-8 w-56 rounded-md bg-hub-canvas pl-8 pr-2 text-sm outline-none placeholder:text-hub-ink/40 focus:bg-hub-paper focus:shadow-[0_0_0_1px_var(--color-hub-blue),0_0_0_4px_var(--color-hub-blue-tint)]" />
            </label>
            <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Lọc theo danh mục" data-tour="db-filter" className={FILTER_SELECT}>
              <option value="">Mọi danh mục</option>
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>{c.name}</option>
              ))}
            </select>
            <select value={flagFilter} onChange={(e) => setFlagFilter(e.target.value)} aria-label="Lọc theo nhãn" className={FILTER_SELECT}>
              <option value="">Mọi nhãn</option>
              {flags.map((f) => (
                <option key={f.flag} value={f.flag}>{f.flag} ({f.n})</option>
              ))}
            </select>
            <span className="mx-1 hidden h-5 w-px bg-hub-line sm:block" aria-hidden />
            <select value={sortBy} onChange={(e) => { const v = e.target.value as AdminSortBy; setSortBy(v); setOrder(v === "name" ? "asc" : "desc"); }} aria-label="Sắp xếp theo" className={FILTER_SELECT}>
              {ADMIN_SORTS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
            <button type="button" onClick={() => setOrder((o) => (o === "asc" ? "desc" : "asc"))} className={cn(FILTER_SELECT, "inline-flex items-center gap-1.5 px-2.5 hover:bg-hub-ink/5")} aria-label={`Thứ tự ${orderLabel(sortBy, order)} – bấm để đảo`}>
              {order === "desc" ? <ArrowDownWideNarrow className="size-4" aria-hidden /> : <ArrowUpNarrowWide className="size-4" aria-hidden />}
              {orderLabel(sortBy, order)}
            </button>
            {(cat || flagFilter || q || sortBy !== DEFAULT_SORT || order !== "desc") && (
              <button type="button" onClick={() => { setCat(""); setFlagFilter(""); setQ(""); setSortBy(DEFAULT_SORT); setOrder("desc"); }} className={cn(BTN_TEXT, "h-8 px-2 text-[13px]")}>
                Xoá lọc
              </button>
            )}
          </div>
        </div>

        {/* bulk actions on the selected rows */}
        {selected.size > 0 && (
          <div role="region" aria-label="Thao tác hàng loạt" className="sticky top-2 z-10 mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-hub-line bg-hub-paper px-3 py-2 text-sm shadow-[0_6px_20px_rgb(0_0_0/0.08)]">
            <span className="font-medium text-hub-ink">Đã chọn {selected.size}</span>
            <button type="button" onClick={() => setSelected(new Set())} className={cn(BTN_TEXT, "h-8 px-2")}>Bỏ chọn</button>
            <span className="flex-1" />
            {bulk ? (
              <span className="inline-flex items-center gap-2 text-hub-ink/70" aria-live="polite">
                <Loader2 className="size-4 animate-spin" /> Đang cập nhật {bulk.done}/{bulk.total}…
              </span>
            ) : (
              <>
                {selectedPublished.length > 0 && (
                  <button type="button" onClick={() => bulkPublish(false)} className={cn(BTN_TEXT, "h-8")}>
                    <EyeOff /> Chuyển về nháp ({selectedPublished.length})
                  </button>
                )}
                <button type="button" onClick={() => bulkPublish(true)} disabled={!selectedDrafts.length} className={cn(BTN_PRIMARY, "h-8")}>
                  <Send /> Đăng công khai ({selectedDrafts.length})
                </button>
              </>
            )}
          </div>
        )}

        {/* table */}
        <div className="relative mt-2 overflow-x-auto">
          <table aria-busy={list.isFetching} className={cn("w-full min-w-[720px] table-fixed border-collapse text-left text-sm transition-opacity", list.isPlaceholderData && "opacity-60")}>
            <thead>
              <tr className="border-b border-hub-line text-[12px] text-hub-ink/50">
                <th scope="col" className="w-8 py-2 pl-1 font-normal">
                  <input type="checkbox" checked={allShownSelected} onChange={toggleAll} disabled={!selectable.length || !!bulk} aria-label="Chọn tất cả sản phẩm đang hiện" className="size-4 cursor-pointer accent-[var(--color-hub-blue)]" />
                </th>
                <th scope="col" className="py-2 pl-1 pr-3 font-normal">Tên</th>
                <th scope="col" className="w-[5.75rem] px-3 py-2 font-normal">Trạng thái</th>
                <th scope="col" className="w-[9.5rem] px-3 py-2 font-normal">Danh mục</th>
                {site !== "phanbon" && <th scope="col" className="w-[6.5rem] px-3 py-2 font-normal">Thương hiệu</th>}
                <th scope="col" className="w-[6.5rem] px-3 py-2 font-normal">{site === "phanbon" ? "Mã SP" : "Thông số"}</th>
                <th scope="col" className="w-[6rem] px-3 py-2 font-normal">Nhãn</th>
                <th scope="col" aria-sort={sortBy === "updated_at" ? (order === "asc" ? "ascending" : "descending") : undefined} className="w-[6.5rem] px-3 py-2 font-normal">
                  <button
                    type="button"
                    onClick={() => (sortBy === "updated_at" ? setOrder((o) => (o === "asc" ? "desc" : "asc")) : (setSortBy("updated_at"), setOrder("desc")))}
                    title="Sắp xếp theo ngày cập nhật"
                    className="inline-flex items-center gap-1 whitespace-nowrap hover:text-hub-ink"
                  >
                    Cập nhật
                    {sortBy === "updated_at" && (order === "asc" ? <ArrowUpNarrowWide className="size-3.5" aria-hidden /> : <ArrowDownWideNarrow className="size-3.5" aria-hidden />)}
                  </button>
                </th>
                <th scope="col" className="w-[6.75rem] py-2 font-normal"><span className="sr-only">Thao tác</span></th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((p, i) => (
                <tr key={p.slug} data-tour={i === 0 ? "db-row" : undefined} className={cn("group border-b border-hub-line transition-colors hover:bg-hub-ink/[0.025]", p.beId !== undefined && selected.has(p.beId) && "bg-hub-blue-tint/40")}>
                  <td className="py-2 pl-1">
                    {p.beId !== undefined && (
                      <input type="checkbox" checked={selected.has(p.beId)} onChange={() => toggle(p.beId!)} disabled={!!bulk} aria-label={`Chọn ${p.name}`} className="size-4 cursor-pointer accent-[var(--color-hub-blue)]" />
                    )}
                  </td>
                  <td className="py-2 pl-1 pr-3">
                    <button type="button" onClick={() => openEdit(p)} disabled={opening !== null} aria-busy={opening === p.slug} className="flex w-full items-center gap-3 text-left disabled:cursor-wait">
                      <Thumb p={p} className="size-10" />
                      {/* fixed table layout: the name takes the space left by the other columns and wraps to 2 lines –
                          a long name used to stretch this column to ~550 px and force horizontal scrolling */}
                      <span className="min-w-0 flex-1" title={p.name}>
                        <span className="line-clamp-2 font-medium leading-snug text-hub-ink underline-offset-2 group-hover:underline">{p.name}</span>
                        <span className="block truncate text-[12px] text-hub-ink/45">/{p.slug}</span>
                      </span>
                      {opening === p.slug && <Loader2 className="size-4 shrink-0 animate-spin text-hub-ink/50" aria-label="Đang tải chi tiết" />}
                    </button>
                  </td>
                  <td className="px-3 py-2">
                    {p.published === false ? (
                      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded bg-hub-ink/[0.06] px-1.5 py-0.5 text-[12px] text-hub-ink/70"><span aria-hidden className="size-1.5 rounded-full bg-hub-ink/40" />Nháp</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded bg-hub-mint-soft px-1.5 py-0.5 text-[12px] text-[#1a6b46]"><span aria-hidden className="size-1.5 rounded-full bg-[#1a6b46]" />Đã đăng</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <span className={cn("inline-block max-w-full break-words rounded px-1.5 py-0.5 text-[12px] leading-snug", catTone.get(p.categorySlug) ?? TAG_TONES[5])}>{catName.get(p.categorySlug) ?? p.categorySlug}</span>
                  </td>
                  {site !== "phanbon" && <td className="break-words px-3 py-2 text-hub-ink/75">{p.brand}</td>}
                  <td className="break-words px-3 py-2 tabular-nums text-hub-ink/75">{site === "phanbon" ? p.sku : p.keySpec}</td>
                  <td className="px-3 py-2">
                    {p.flag && <ProductFlag flag={p.flag} size="sm" />}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-[12px] tabular-nums text-hub-ink/60">
                    {p.updatedAt ? (
                      <time dateTime={p.updatedAt} title={`Cập nhật lúc ${formatUpdated(p.updatedAt, true)}`}>
                        {formatUpdated(p.updatedAt, "date")}
                      </time>
                    ) : (
                      "–"
                    )}
                  </td>
                  <td className="py-2 pr-1">
                    <span data-tour={i === 0 ? "db-row-actions" : undefined} className="flex justify-end gap-0.5 opacity-60 transition-opacity group-hover:opacity-100">
                      <button type="button" onClick={() => duplicate(p)} disabled={duplicating !== null} aria-label={`Nhân bản ${p.name}`} title="Nhân bản (tạo bản nháp giống hệt)" className="grid size-8 place-items-center rounded-md text-hub-ink/60 hover:bg-hub-ink/5 hover:text-hub-ink disabled:cursor-wait">
                        {duplicating === p.slug ? <Loader2 className="size-4 animate-spin" /> : <Copy className="size-4" />}
                      </button>
                      {p.published === false ? (
                        <span title="Bản nháp chưa hiện trên website" className="grid size-8 place-items-center text-hub-ink/25">
                          <ArrowUpRight className="size-4" aria-hidden />
                        </span>
                      ) : (
                        <a href={`${meta.path}/${p.slug}`} target="_blank" rel="noopener" aria-label={`Xem ${p.name} trên website`} className="grid size-8 place-items-center rounded-md text-hub-ink/60 hover:bg-hub-ink/5 hover:text-hub-ink">
                          <ArrowUpRight className="size-4" />
                        </a>
                      )}
                      <button type="button" onClick={() => setConfirmDelete(p)} aria-label={`Xoá ${p.name}`} className="grid size-8 place-items-center rounded-md text-hub-ink/60 hover:bg-[#d1242f]/10 hover:text-[#d1242f]">
                        <Trash2 className="size-4" />
                      </button>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {loading && (
            <p className="flex items-center justify-center gap-2 py-16 text-[15px] text-hub-ink/55" aria-live="polite">
              <Loader2 className="size-4 animate-spin" /> Đang tải danh sách…
            </p>
          )}
          {list.isError && !list.data && (
            <div className="py-16 text-center" role="alert">
              <p className="text-[15px] text-hub-ink/70">Chưa tải được danh sách sản phẩm.</p>
              <button type="button" onClick={() => list.refetch()} className={cn(BTN_TEXT, "mt-2 text-hub-blue")}>Thử lại</button>
            </div>
          )}
          {!loading && list.data && pageRows.length === 0 && (
            <div className="py-16 text-center">
              <p className="text-[15px] text-hub-ink/60">Không có {meta.noun} nào khớp bộ lọc.</p>
              <button type="button" onClick={() => { setQ(""); setCat(""); setFlagFilter(""); setView("all"); }} className={cn(BTN_TEXT, "mt-2 text-hub-blue")}>
                Xoá bộ lọc
              </button>
            </div>
          )}
          <button type="button" onClick={() => setEditing({ original: null, data: blank(site) })} className="flex w-full items-center gap-2 border-b border-hub-line px-1 py-2.5 text-left text-sm text-hub-ink/45 transition-colors hover:bg-hub-ink/[0.025] hover:text-hub-ink">
            <Plus className="size-4" /> Mới
          </button>
          <AdminPager pager={pager} noun={meta.noun} all={view === "all" ? counts.all : view === "draft" ? counts.draft : counts.published} />
        </div>
      </div>

      {editing && (
        <ProductPeek
          key={editing.original ?? "new"}
          site={site}
          original={editing.original}
          initial={editing.data}
          categories={categories}
          brands={brands}
          others={products}
          preview={preview}
          onClose={() => setEditing(null)}
          onDelete={(p) => setConfirmDelete(p)}
          onSaved={() => {
            setEditing(null);
            refresh();
          }}
        />
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-black/30 p-4" onClick={() => !deleting && setConfirmDelete(null)}>
          <div role="alertdialog" aria-modal="true" aria-labelledby="del-title" aria-describedby="del-desc" onClick={(e) => e.stopPropagation()} className="w-full max-w-sm animate-pop rounded-xl bg-hub-paper p-6 shadow-[0_12px_40px_rgb(0_0_0/0.18)]">
            <h2 id="del-title" className="text-[17px] font-semibold text-hub-ink">Xoá sản phẩm này?</h2>
            <p id="del-desc" className="mt-2 text-sm leading-relaxed text-hub-ink-soft">
              “{confirmDelete.name}” sẽ bị gỡ khỏi website ngay lập tức. Không thể hoàn tác.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" autoFocus onClick={() => setConfirmDelete(null)} disabled={deleting} className={BTN_TEXT}>Huỷ</button>
              <button type="button" onClick={remove} disabled={deleting} className={cn(BTN_PRIMARY, "bg-[#d1242f] hover:bg-[#b01e28]")}>
                {deleting && <Loader2 className="animate-spin" />} Xoá
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/* ---------------- Side peek: edit / add a product ---------------- */

function PropRow({ label, children, error, tour }: { label: string; children: React.ReactNode; error?: string; tour?: string }) {
  return (
    <div data-tour={tour} className="grid grid-cols-[120px_1fr] items-start gap-3 sm:grid-cols-[150px_1fr]">
      <span className="pt-2 text-[13px] text-hub-ink/50">{label}</span>
      <div>
        {children}
        {error && <p className="mt-0.5 text-[12px] text-[#d1242f]">{error}</p>}
      </div>
    </div>
  );
}
const PROP_INPUT = "w-full rounded-md px-2 py-1.5 text-sm text-hub-ink outline-none transition-colors placeholder:text-hub-ink/30 hover:bg-hub-ink/[0.04] focus:bg-hub-paper focus:shadow-[0_0_0_1px_var(--color-hub-blue),0_0_0_4px_var(--color-hub-blue-tint)] aria-[invalid=true]:shadow-[0_0_0_1px_#d1242f]";

function ProductPeek({ site, original, initial, categories, brands: _brands /* TODO(BE): brand datalist */, others, preview, onClose, onDelete, onSaved }: { site: AdminSite; original: string | null; initial: AdminProduct; categories: { slug: string; name: string }[]; brands: string[]; others: AdminProduct[]; preview: ProductPreviewData; onClose: () => void; onDelete: (p: AdminProduct) => void; onSaved: () => void }) {
  // write / split (form + live preview) / preview only; split needs a wide screen, so it starts there on desktops
  const wide = useWide();
  const [mode, setMode] = useState<PreviewMode>(() => (typeof window !== "undefined" && window.innerWidth >= WIDE ? "split" : "edit"));
  const [device, setDevice] = useState<PreviewDevice>("desktop");
  const [focusAnchor, setFocusAnchor] = useState<{ anchor: string; at: number } | null>(null);
  const shown = mode === "split" && !wide ? "edit" : mode;
  const showEditor = shown !== "preview";
  const showPreview = shown !== "edit";
  const [p, setP] = useState(initial);
  const [slugTouched, setSlugTouched] = useState(original !== null);
  const [showErrors, setShowErrors] = useState(false);
  const [serverErrors, setServerErrors] = useState<FieldErrors>({});
  const [pending, start] = useTransition();
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const n = useNotify({ record: true });
  const meta = META[site];
  const dirty = JSON.stringify(p) !== JSON.stringify(initial);
  // advisory slug check (GET /admin/products/check-slug); skipped while the slug equals the original one
  const slugStatus = useSlugCheck("products", p.slug, original ?? undefined);
  const errors = showErrors ? { ...validate(site, p), ...serverErrors } : {};

  useEffect(() => {
    titleRef.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const set = <K extends keyof AdminProduct>(k: K) => (v: AdminProduct[K]) => {
    setServerErrors({});
    setP((d) => ({ ...d, [k]: v }));
  };

  function close() {
    if (dirty && !confirm("Bỏ các thay đổi chưa lưu?")) return;
    onClose();
  }


  function save() {
    const local = validate(site, p);
    if (slugStatus === "taken") local.slug = "Đường dẫn đã tồn tại – hãy chọn đường dẫn khác";
    const count = Object.keys(local).length;
    if (count) {
      setShowErrors(true);
      n.warning("Thiếu hoặc sai thông tin", { description: `Kiểm tra ${count} ô được viền đỏ rồi lưu lại.`, record: false });
      return;
    }
    start(async () => {
      const res = await n.promise(saveProduct(site, payload(site, p) as ProductCore, original ? (initial.beId ?? null) : null), {
        loading: { title: original ? "Đang lưu thay đổi…" : "Đang thêm sản phẩm…", description: p.name },
        success: {
          title: original ? "Đã lưu thay đổi" : "Đã thêm sản phẩm mới",
          description: p.published === false ? `“${p.name}” đã lưu dạng nháp – chưa hiện trên website` : `“${p.name}” đã cập nhật trên chuyên trang ${meta.title}`,
          ...(p.published === false ? {} : { link: { label: "Xem trên web", href: `${meta.path}/${p.slug}`, external: true } }),
        },
        error: failure(original ? "Chưa lưu được thay đổi" : "Chưa thêm được sản phẩm"),
      });
      if (res?.ok) onSaved();
      else if (res?.code === "GONE") onSaved(); // deleted meanwhile: close the form, reload the list
      else if (res) {
        setShowErrors(true);
        setServerErrors(res.fieldErrors ?? {});
      }
    });
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if ((e.metaKey || e.ctrlKey) && e.key === "s") {
        e.preventDefault();
        save();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const err = (k: string) => errors[k];
  // TODO(BE): restore together with the commented-out UI that uses it
  // const isCatalog = site !== "phanbon";

  return (
    <div className="fixed inset-0 z-50">
      <button type="button" aria-label="Đóng" onClick={close} className="absolute inset-0 animate-fade bg-black/20" />
      <aside data-tour="peek" data-mode={original ? "edit" : "new"} role="dialog" aria-modal="true" aria-label={original ? `Sửa ${initial.name}` : "Thêm sản phẩm"} className={cn("absolute inset-y-0 right-0 flex w-full animate-[peek_.24s_cubic-bezier(.2,.8,.2,1)] flex-col border-l border-hub-line bg-hub-paper shadow-[-8px_0_32px_rgb(0_0_0/0.08)] transition-[max-width] duration-300", showPreview ? "max-w-[1680px]" : "max-w-[680px]")}>
        {/* header bar */}
        <div data-tour="peek-head" className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-hub-line px-3">
          <div className="flex min-w-0 items-center gap-1.5 text-sm text-hub-ink/55">
            <button type="button" data-tour="peek-close" onClick={close} aria-label="Đóng" className="grid size-8 place-items-center rounded-md hover:bg-hub-ink/5">
              <X className="size-4" />
            </button>
            <span aria-hidden className={cn("size-1.5 rounded-full", meta.dot)} />
            <span>{meta.title}</span>
            <span aria-hidden>/</span>
            <span className="truncate text-hub-ink">{original ? "Sửa sản phẩm" : "Sản phẩm mới"}</span>
          </div>
          <div className="flex items-center gap-2">
            <Segmented
              label="Chế độ soạn"
              value={shown}
              onChange={setMode}
              options={[
                { value: "edit", label: "Soạn", icon: PencilLine },
                ...(wide ? [{ value: "split" as const, label: "Chia đôi", icon: Columns2 }] : []),
                { value: "preview", label: "Xem trước", icon: Eye },
              ]}
            />
            {showPreview && (
              <Segmented
                label="Khổ màn hình xem trước"
                value={device}
                onChange={setDevice}
                iconOnly
                options={[
                  { value: "desktop", label: "Máy tính", icon: Monitor },
                  { value: "mobile", label: "Điện thoại", icon: Smartphone },
                ]}
              />
            )}
            {original && initial.published !== false && (
              <a href={`${meta.path}/${original}`} target="_blank" rel="noopener" className={cn(BTN_TEXT, "hidden h-8 px-2.5 xl:inline-flex")}>
                Mở trên web <ArrowUpRight />
              </a>
            )}
          </div>
        </div>

        <div className="flex min-h-0 flex-1">
        {showEditor && (
        <div
          // tell the preview which part of the page is being edited (it scrolls there)
          onFocusCapture={(e) => setFocusAnchor({ anchor: (e.target as HTMLElement).closest("[data-preview-anchor]")?.getAttribute("data-preview-anchor") ?? "top", at: Date.now() })}
          className={cn("overflow-y-auto overscroll-contain px-6 pb-10 pt-8 sm:px-10", showPreview ? "w-[min(640px,42%)] shrink-0 border-r border-hub-line" : "flex-1")}
        >
          <Thumb p={p} className="size-16 rounded-xl" />
          <label className="sr-only" htmlFor="peek-title">Tên sản phẩm</label>
          <textarea
            id="peek-title"
            data-tour="peek-title"
            ref={titleRef}
            rows={1}
            value={p.name}
            placeholder="Tên sản phẩm"
            aria-invalid={err("name") ? true : undefined}
            onChange={(e) => {
              const name = e.target.value.replace(/\n/g, " ");
              setServerErrors({});
              setP((d) => ({ ...d, name, slug: slugTouched ? d.slug : slugify(name) }));
            }}
            className="mt-4 w-full resize-none bg-transparent text-[28px] font-bold leading-tight tracking-[-0.025em] text-hub-ink outline-none [field-sizing:content] placeholder:text-hub-ink/25"
          />
          {err("name") && <p className="text-[13px] text-[#d1242f]">{err("name")}</p>}

          {/* properties */}
          <div className="mt-5 space-y-1 border-b border-hub-line pb-5">
            <PropRow label="Đường dẫn" error={err("slug")} tour="peek-slug">
              <div className="flex items-center rounded-md">
                <span className="shrink-0 whitespace-nowrap pl-2 text-[13px] text-hub-ink/35">{meta.path}/</span>
                <input
                  value={p.slug}
                  aria-label="Đường dẫn"
                  aria-invalid={err("slug") ? true : undefined}
                  onChange={(e) => {
                    setSlugTouched(true);
                    set("slug")(slugify(e.target.value) + (e.target.value.endsWith("-") ? "-" : ""));
                  }}
                  className={cn(PROP_INPUT, "pl-0.5")}
                />
              </div>
              <SlugHint status={slugStatus} />
            </PropRow>
            <PropRow label="Trạng thái">
              <div role="radiogroup" aria-label="Trạng thái" className="flex gap-1 py-0.5">
                {([[true, "Đăng công khai"], [false, "Nháp (chưa hiện trên web)"]] as const).map(([v, label]) => (
                  <button
                    key={label}
                    type="button"
                    role="radio"
                    aria-checked={(p.published !== false) === v}
                    onClick={() => setP((d) => ({ ...d, published: v }))}
                    className={cn("h-8 rounded-md px-2.5 text-[13px]", (p.published !== false) === v ? (v ? "bg-hub-mint-soft font-medium text-[#1a6b46]" : "bg-hub-ink/[0.07] font-medium text-hub-ink") : "text-hub-ink/55 hover:bg-hub-ink/5")}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </PropRow>
            <div data-tour="peek-props" className="space-y-1">
            <PropRow label="Danh mục" error={err("categorySlug")}>
              <select value={p.categorySlug} aria-label="Danh mục" aria-invalid={err("categorySlug") ? true : undefined} onChange={(e) => set("categorySlug")(e.target.value)} className={PROP_INPUT}>
                <option value="">Chọn danh mục…</option>
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>{c.name}</option>
                ))}
              </select>
            </PropRow>
            {/* TODO(BE): SKU, brand, key spec (tyres/steel) and origin (fertilizer) are not stored by the backend yet
            <PropRow label="Mã sản phẩm" error={err("sku")}>
              <input value={p.sku} aria-label="Mã sản phẩm" aria-invalid={err("sku") ? true : undefined} onChange={(e) => set("sku")(e.target.value)} placeholder="VD: KN-001" className={PROP_INPUT} />
            </PropRow>
            {isCatalog ? (
              <>
                <PropRow label="Thương hiệu" error={err("brand")}>
                  <input list="brand-list" value={p.brand ?? ""} aria-label="Thương hiệu" aria-invalid={err("brand") ? true : undefined} onChange={(e) => set("brand")(e.target.value)} placeholder="Chọn hoặc gõ mới" className={PROP_INPUT} />
                  <datalist id="brand-list">{brands.map((b) => <option key={b} value={b} />)}</datalist>
                </PropRow>
                <PropRow label="Thông số chính" error={err("keySpec")}>
                  <input value={p.keySpec ?? ""} aria-label="Thông số chính" aria-invalid={err("keySpec") ? true : undefined} onChange={(e) => set("keySpec")(e.target.value)} placeholder={site === "lopxe" ? "VD: 205/55R16" : "VD: Ø10 – CB300"} className={PROP_INPUT} />
                </PropRow>
              </>
            ) : (
              <PropRow label="Xuất xứ">
                <input value={p.origin ?? ""} aria-label="Xuất xứ" onChange={(e) => set("origin")(e.target.value)} placeholder="VD: Việt Nam" className={PROP_INPUT} />
              </PropRow>
            )}
            */}
            </div>
          </div>

          <div className="mt-6 space-y-6">
            <FlagField value={p.flag ?? ""} onChange={set("flag")} error={err("flag")} />

            {/* two descriptions: SHORT (card + top of the detail page) and LONG (the "Chi tiết sản phẩm" block) */}
            <div data-tour="peek-short" className="space-y-6">
              <TextField
                label="Mô tả ngắn"
                required
                multiline
                value={p.shortDescription}
                onChange={set("shortDescription")}
                error={err("shortDescription")}
                hint={`${p.shortDescription.length}/${SHORT_MAX} ký tự · 1–2 câu, hiện trên thẻ sản phẩm và đầu trang chi tiết${p.shortDescription.length > SHORT_MAX ? " – nên rút gọn" : ""}`}
              />
              <div data-preview-anchor="description">
              <RichTextField
                label="Mô tả chi tiết (dài)"
                value={p.description}
                onChange={set("description")}
                error={err("description")}
                placeholder="Giới thiệu sản phẩm, công dụng, cách dùng, thông số… Dùng thanh công cụ để chèn tiêu đề, danh sách, bảng hoặc ảnh."
                hint="Hiện ở khối “Chi tiết sản phẩm” trên trang sản phẩm (mô tả dài tự thu gọn, khách bấm “Xem thêm” để đọc hết). Chèn ảnh: nút ảnh → Tải ảnh từ máy (tự nén, tối đa ~3 ảnh) hoặc dán link."
              />
              </div>
            </div>

            {/* TODO(BE): illustration kind is not stored by the backend yet (a default per site is used)
            {isCatalog && (
              <fieldset data-tour="peek-art">
                <legend className="mb-1.5 text-[13px] font-medium text-hub-ink/75">Hình minh hoạ (dùng khi chưa có ảnh chụp)</legend>
                <div className="grid grid-cols-5 gap-2">
                  {ART_KINDS.map((k) => (
                    <button key={k} type="button" aria-pressed={p.art === k} onClick={() => set("art")(k)} className={cn("flex flex-col items-center gap-1 rounded-lg border p-2 text-[11px] transition-colors", p.art === k ? "border-hub-blue bg-hub-blue-tint text-hub-blue" : "border-hub-line text-hub-ink/55 hover:bg-hub-ink/[0.03]")}>
                      <ProductArt kind={k} className="!size-9" />
                      <span className="truncate">{ART_LABEL[k]}</span>
                    </button>
                  ))}
                </div>
              </fieldset>
            )}
            */}

            <div data-tour="peek-images">
            <ImagesField upload max={MAX_PRODUCT_IMAGES} label={site === "phanbon" ? "Ảnh sản phẩm" : "Ảnh chụp thật (tuỳ chọn)"} value={p.images ?? []} onChange={set("images")} error={err("images")} />
            </div>

            {/* TODO(BE): specs, highlights (tyres/steel) and ingredients, packing, uses, usage, crops (fertilizer)
                are not stored by the backend yet
            {isCatalog ? (
              <>
                <div data-tour="peek-details">
                <PairsField label="Bảng thông số kỹ thuật" value={p.specs ?? []} onChange={set("specs")} namePlaceholder="Thông số" valuePlaceholder="Giá trị" error={Object.entries(errors).find(([k]) => k.startsWith("specs"))?.[1]} />
                </div>
                <LinesField label="Điểm nổi bật" value={p.highlights ?? []} onChange={set("highlights")} />
              </>
            ) : (
              <>
                <div data-tour="peek-details">
                <PairsField label="Thành phần" value={p.ingredients ?? []} onChange={set("ingredients")} namePlaceholder="Chất" valuePlaceholder="Hàm lượng" error={Object.entries(errors).find(([k]) => k.startsWith("ingredients"))?.[1]} />
                </div>
                <LinesField label="Quy cách đóng gói" value={p.packing ?? []} onChange={set("packing")} placeholder={"Bao 25kg\nBao 50kg"} />
                <LinesField label="Công dụng" value={p.uses ?? []} onChange={set("uses")} />
                <LinesField label="Hướng dẫn sử dụng" value={p.usage ?? []} onChange={set("usage")} />
                <LinesField label="Cây trồng phù hợp" value={p.crops ?? []} onChange={set("crops")} />
              </>
            )}
            */}
          </div>
        </div>

        )}
        {showPreview && <ProductPreviewPane site={site} draft={p} originalSlug={original} others={others} data={preview} device={device} focus={focusAnchor} />}
        </div>

        {/* footer bar */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-hub-line px-4 py-3">
          {original ? (
            <button type="button" data-tour="peek-delete" onClick={() => onDelete(initial)} className={BTN_DANGER}>
              <Trash2 /> Xoá
            </button>
          ) : (
            <span className="text-[12px] text-hub-ink/40">Ctrl/⌘ + S để lưu</span>
          )}
          <div data-tour="peek-save" className="flex gap-2">
            <button type="button" onClick={close} className={BTN_TEXT}>Huỷ</button>
            <button type="button" onClick={save} disabled={pending} className={BTN_PRIMARY}>
              {pending && <Loader2 className="animate-spin" />} {original ? "Lưu thay đổi" : "Thêm sản phẩm"}
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}

/**
 * Product label (backend `flag`): free text up to 100 chars, with one-click suggestions.
 * Shown as a badge in the top-left corner of the product card and photo. Empty = no badge.
 */
function FlagField({ value, onChange, error }: { value: string; onChange: (v: string) => void; error?: string }) {
  const current = value.trim();
  return (
    <div data-tour="peek-flags" className="space-y-2">
      <TextField
        label="Nhãn sản phẩm"
        value={value}
        onChange={(v) => onChange(v.slice(0, 100))}
        error={error}
        recommended={FLAG_MAX_RECOMMENDED}
        placeholder="Để trống nếu không cần nhãn"
        hint="Hiện ở góc trên bên trái ảnh sản phẩm (thẻ danh sách và trang chi tiết). Nên ngắn: 1–3 chữ."
      />
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Nhãn gợi ý">
        {FLAG_SUGGESTIONS.map((s) => {
          const on = current.toLowerCase() === s.toLowerCase();
          return (
            <button
              key={s}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? "" : s)}
              className={cn("rounded-full border px-2.5 py-1 text-[12px] transition-colors", on ? "border-hub-blue bg-hub-blue-tint text-hub-blue" : "border-hub-line text-hub-ink/70 hover:bg-hub-canvas")}
            >
              {s}
            </button>
          );
        })}
        {current && (
          <span className="ml-auto inline-flex items-center gap-2 text-[12px] text-hub-ink/50">
            Xem trước <ProductFlag flag={current} size="sm" />
          </span>
        )}
      </div>
    </div>
  );
}

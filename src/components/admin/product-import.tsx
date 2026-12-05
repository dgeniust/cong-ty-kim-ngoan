"use client";

/**
 * Admin → Sản phẩm → "Nhập từ Excel". Three steps on one page:
 *   1. download the standard file (built with the categories that exist right now),
 *   2. pick the filled file → every row is checked and shown (errors in red, nothing is created yet),
 *   3. "Thêm N sản phẩm dạng nháp" → created one by one with a progress bar, then a link to the drafts.
 * Logic lives in lib/admin/product-import.ts.
 */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowLeft, CheckCircle2, Download, FileSpreadsheet, Loader2, RotateCcw, Upload, XCircle } from "lucide-react";
import { useNotify } from "@/hooks/use-notify";
import { getErrorMessage } from "@/lib/api/errors";
import {
  IMPORT_COLUMNS,
  MAX_IMPORT_ROWS,
  SECTORS,
  buildTemplate,
  categoryLabel,
  createDrafts,
  loadImportCategories,
  parseImport,
  type CreateOutcome,
  type ImportCategories,
  type ImportRow,
} from "@/lib/admin/product-import";
import { downloadBlob } from "@/lib/admin/xlsx";
import type { VerticalId } from "@/lib/verticals";
import { cn } from "@/lib/utils";
import { BTN_PRIMARY, BTN_TEXT, PageHeader } from "./notion-ui";

const SECTOR_LABEL = Object.fromEntries(SECTORS.map((s) => [s.id, s.label])) as Record<VerticalId, string>;

export function ProductImport({ back }: { back: VerticalId }) {
  const n = useNotify();
  const input = useRef<HTMLInputElement>(null);
  const [categories, setCategories] = useState<ImportCategories | null>(null);
  const [loadError, setLoadError] = useState("");
  const [checking, setChecking] = useState(false);
  const [file, setFile] = useState<{ name: string; sheet: string } | null>(null);
  const [rows, setRows] = useState<ImportRow[] | null>(null);
  const [onlyErrors, setOnlyErrors] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<CreateOutcome[] | null>(null);

  useEffect(() => {
    loadImportCategories()
      .then(setCategories)
      .catch((e) => setLoadError(getErrorMessage(e)));
  }, []);

  function template() {
    if (!categories) return;
    downloadBlob(buildTemplate(categories), "mau-nhap-san-pham-kim-ngoan.xlsx");
  }

  async function pick(f: File | undefined) {
    if (!f || !categories) return;
    setChecking(true);
    setRows(null);
    setResult(null);
    try {
      const res = await parseImport(f, categories);
      setFile({ name: f.name, sheet: res.sheet });
      setRows(res.rows);
      setOnlyErrors(res.rows.some((r) => r.errors.length));
    } catch (e) {
      setFile(null);
      n.error("Chưa đọc được file", { description: e instanceof Error ? e.message : getErrorMessage(e), record: false });
    } finally {
      setChecking(false);
    }
  }

  async function run() {
    if (!rows) return;
    const valid = rows.filter((r) => !r.errors.length);
    setProgress({ done: 0, total: valid.length });
    try {
      const out = await createDrafts(rows, (done, total) => setProgress({ done, total }));
      setResult(out);
      const ok = out.filter((o) => o.ok).length;
      if (ok) n.success(`Đã thêm ${ok} sản phẩm dạng nháp`, { description: "Thêm ảnh, mô tả chi tiết rồi đăng công khai ở danh sách sản phẩm." });
      if (out.length - ok) n.error(`${out.length - ok} dòng chưa tạo được`, { description: "Xem lý do ở bảng kết quả." });
    } catch (e) {
      n.error("Nhập bị dừng", { description: getErrorMessage(e) });
    } finally {
      setProgress(null);
    }
  }

  function reset() {
    setRows(null);
    setFile(null);
    setResult(null);
    if (input.current) input.current.value = "";
  }

  const errorRows = rows?.filter((r) => r.errors.length) ?? [];
  const validRows = rows?.filter((r) => !r.errors.length) ?? [];
  const shown = onlyErrors ? errorRows : (rows ?? []);
  const createdBySector = (result ?? []).filter((o) => o.ok).reduce<Partial<Record<VerticalId, number>>>((acc, o) => ({ ...acc, [o.sector!]: (acc[o.sector!] ?? 0) + 1 }), {});

  return (
    <>
      <PageHeader
        icon={<FileSpreadsheet />}
        title="Nhập sản phẩm từ Excel"
        description={<>Thêm nhiều sản phẩm một lần. Sản phẩm được tạo ở dạng <strong>nháp</strong> (chưa hiện trên website) để bạn thêm ảnh, viết mô tả chi tiết rồi mới đăng.</>}
        actions={
          <Link href={`/admin/san-pham/${back}`} className={BTN_TEXT}>
            <ArrowLeft /> Về danh sách sản phẩm
          </Link>
        }
      />

      <div className="mx-auto max-w-5xl space-y-4 px-5 pb-32 sm:px-10">
        {/* step 1 */}
        <Step n={1} title="Tải file mẫu chuẩn" done={!!rows}>
          <p className="text-sm text-hub-ink-soft">
            File mẫu có sẵn danh sách <strong>ngành</strong> và <strong>danh mục</strong> đang có trên hệ thống để chọn, kèm trang “Hướng dẫn”. Mỗi dòng là 1 sản phẩm, tối đa {MAX_IMPORT_ROWS} dòng.
          </p>
          <div className="mt-3 overflow-x-auto rounded-lg border border-hub-line">
            <table className="w-full min-w-[640px] text-left text-[13px]">
              <thead className="bg-hub-canvas text-hub-ink/60">
                <tr>{IMPORT_COLUMNS.map((c) => <th key={c.key} scope="col" className="px-3 py-2 font-medium">{c.header}</th>)}</tr>
              </thead>
              <tbody>
                <tr className="align-top text-hub-ink/70">{IMPORT_COLUMNS.map((c) => <td key={c.key} className="px-3 py-2">{c.note}</td>)}</tr>
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button type="button" onClick={template} disabled={!categories} className={BTN_PRIMARY}>
              {categories ? <Download /> : <Loader2 className="animate-spin" />} Tải file mẫu (.xlsx)
            </button>
            {categories && (
              <span className="text-[13px] text-hub-ink/55">
                Danh mục hiện có: {SECTORS.map((s) => `${s.label} ${categories[s.id].length}`).join(" · ")}
              </span>
            )}
            {loadError && <span role="alert" className="text-[13px] text-[#d1242f]">Chưa tải được danh mục: {loadError}</span>}
          </div>
        </Step>

        {/* step 2 */}
        <Step n={2} title="Chọn file đã điền" done={!!rows && !errorRows.length}>
          <label
            className={cn(
              "flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-hub-line bg-hub-canvas/50 px-4 py-5 text-center text-sm text-hub-ink/70 hover:border-hub-blue hover:text-hub-ink",
              (checking || !categories || !!progress) && "pointer-events-none opacity-60",
            )}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void pick(e.dataTransfer.files[0]);
            }}
          >
            {checking ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Upload className="size-5" aria-hidden />}
            <span className="font-medium text-hub-ink">{checking ? "Đang đọc và kiểm tra…" : file ? `Đã chọn: ${file.name}` : "Bấm để chọn file, hoặc kéo thả vào đây"}</span>
            <span className="text-[12px] text-hub-ink/50">Excel (.xlsx) theo file mẫu · cũng nhận .csv (UTF-8)</span>
            <input ref={input} type="file" accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" className="sr-only" onChange={(e) => void pick(e.target.files?.[0])} />
          </label>

          {rows && (
            <div className="mt-4">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="inline-flex items-center gap-1.5 rounded-md bg-hub-mint-soft px-2 py-1 text-[#1a6b46]"><CheckCircle2 className="size-4" aria-hidden /> {validRows.length} dòng hợp lệ</span>
                {errorRows.length > 0 && <span className="inline-flex items-center gap-1.5 rounded-md bg-[#d1242f]/10 px-2 py-1 text-[#b01e28]"><XCircle className="size-4" aria-hidden /> {errorRows.length} dòng lỗi</span>}
                <span className="text-hub-ink/45">trang “{file?.sheet}”</span>
                <span className="flex-1" />
                {errorRows.length > 0 && (
                  <label className="inline-flex items-center gap-2 text-[13px] text-hub-ink/70">
                    <input type="checkbox" checked={onlyErrors} onChange={(e) => setOnlyErrors(e.target.checked)} className="size-4 accent-[var(--color-hub-blue)]" /> Chỉ xem dòng lỗi
                  </label>
                )}
              </div>
              <div className="mt-2 max-h-[28rem] overflow-auto rounded-lg border border-hub-line">
                <table className="w-full min-w-[760px] text-left text-[13px]">
                  <thead className="sticky top-0 bg-hub-canvas text-hub-ink/60">
                    <tr>
                      <th scope="col" className="w-14 px-3 py-2 font-medium">Dòng</th>
                      <th scope="col" className="px-3 py-2 font-medium">Sản phẩm</th>
                      <th scope="col" className="px-3 py-2 font-medium">Ngành / danh mục</th>
                      <th scope="col" className="px-3 py-2 font-medium">Kiểm tra</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((r) => (
                      <tr key={r.line} className={cn("border-t border-hub-line align-top", r.errors.length && "bg-[#d1242f]/[0.04]")}>
                        <td className="px-3 py-2 tabular-nums text-hub-ink/50">{r.line}</td>
                        <td className="px-3 py-2">
                          <span className="block font-medium text-hub-ink">{r.name || <em className="text-hub-ink/40">(trống)</em>}</span>
                          <span className="block text-hub-ink/45">/{r.slug}</span>
                        </td>
                        <td className="px-3 py-2 text-hub-ink/70">
                          {r.sector ? SECTOR_LABEL[r.sector] : r.sectorText || "—"}
                          <span className="block text-hub-ink/50">{r.category && r.sector && categories ? categoryLabel(r.category, categories[r.sector]) : r.categoryText || "—"}</span>
                        </td>
                        <td className="px-3 py-2">
                          {r.errors.length ? (
                            <ul className="space-y-0.5 text-[#b01e28]">{r.errors.map((e) => <li key={e} className="flex gap-1.5"><XCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />{e}</li>)}</ul>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-[#1a6b46]"><CheckCircle2 className="size-3.5" aria-hidden /> Sẵn sàng</span>
                          )}
                          {r.warnings.map((w) => <p key={w} className="mt-0.5 flex gap-1.5 text-[#9a6700]"><AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />{w}</p>)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {errorRows.length > 0 && <p className="mt-2 text-[13px] text-hub-ink/60">Sửa các dòng lỗi trong file rồi chọn lại file – hoặc bấm thêm ngay các dòng hợp lệ (dòng lỗi bị bỏ qua).</p>}
            </div>
          )}
        </Step>

        {/* step 3 */}
        <Step n={3} title="Thêm vào hệ thống dạng nháp" done={!!result}>
          {result ? (
            <div className="space-y-3 text-sm">
              <p className="text-hub-ink">
                Đã thêm <strong>{result.filter((o) => o.ok).length}</strong> sản phẩm dạng nháp
                {result.some((o) => !o.ok) && <>, <strong className="text-[#b01e28]">{result.filter((o) => !o.ok).length}</strong> dòng chưa tạo được</>}.
              </p>
              {result.some((o) => !o.ok) && (
                <ul className="space-y-1 rounded-lg bg-[#d1242f]/[0.05] p-3 text-[13px] text-[#b01e28]">
                  {result.filter((o) => !o.ok).map((o) => <li key={o.line}>Dòng {o.line} – {o.name}: {o.error}</li>)}
                </ul>
              )}
              <div className="flex flex-wrap gap-2">
                {(Object.keys(createdBySector) as VerticalId[]).map((s) => (
                  <Link key={s} href={`/admin/san-pham/${s}?xem=nhap`} className={BTN_PRIMARY}>
                    Mở {createdBySector[s]} bản nháp {SECTOR_LABEL[s]}
                  </Link>
                ))}
                <button type="button" onClick={reset} className={BTN_TEXT}><RotateCcw /> Nhập file khác</button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={run} disabled={!validRows.length || !!progress} className={BTN_PRIMARY}>
                {progress ? <Loader2 className="animate-spin" /> : <Upload />}
                {progress ? `Đang thêm ${progress.done}/${progress.total}…` : `Thêm ${validRows.length} sản phẩm dạng nháp`}
              </button>
              {progress && (
                <div className="h-2 w-48 overflow-hidden rounded-full bg-hub-ink/10" role="progressbar" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.done} aria-label="Tiến độ thêm sản phẩm">
                  <div className="h-full bg-hub-blue transition-[width]" style={{ width: `${(progress.done / Math.max(1, progress.total)) * 100}%` }} />
                </div>
              )}
              {!rows && <span className="text-[13px] text-hub-ink/50">Chọn file ở bước 2 trước.</span>}
            </div>
          )}
        </Step>
      </div>
    </>
  );
}

function Step({ n, title, done, children }: { n: number; title: string; done?: boolean; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`buoc-${n}`} className="rounded-xl border border-hub-line bg-hub-paper p-5 sm:p-6">
      <h2 id={`buoc-${n}`} className="flex items-center gap-3 text-[17px] font-semibold text-hub-ink">
        <span className={cn("grid size-7 place-items-center rounded-full text-[13px] font-bold", done ? "bg-[#1a6b46] text-white" : "bg-hub-ink/[0.07] text-hub-ink/70")}>
          {done ? <CheckCircle2 className="size-4" aria-hidden /> : n}
        </span>
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

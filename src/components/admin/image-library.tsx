"use client";

/**
 * Thư viện ảnh (Image Common): images uploaded from the computer and stored by KEY on R2.
 * Type the key (e.g. `web.phanbon.banner`) in any image field of the website content – the website shows that image.
 *
 *  - ImageLibraryManager: the admin page (upload, search, replace, copy key)
 *  - ImageLibraryPicker:  the same list inside an image field ("Chọn từ thư viện")
 *
 * Contract: docs/IMAGE_COMMON_FRONTEND_INTEGRATION.md. A replace gives the key a NEW url: the website pages that
 * use the key are rebuilt right after (browser transport → tag `image-common`).
 */
import { useId, useRef, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, ImagePlus, Images, Loader2, RefreshCw, Search, Trash2, Upload } from "lucide-react";
import { browserApi } from "@/lib/api/browser";
import { isApiError } from "@/lib/api/errors";
import { ACCEPTED_IMAGE_TYPES, MAX_IMAGE_BYTES } from "@/lib/api/constants";
import { IMAGE_KEY_PATTERN } from "@/lib/image-common/keys";
import { optimizeImage } from "@/services/upload.service";
import { rememberLocalPreview } from "@/lib/media/local-preview";
import { getAccessToken } from "@/lib/auth/admin-auth";
import { warmImagesAction } from "@/app/admin/actions";
import type { ImageCommon } from "@/types/api";
import { collectImageKeys } from "@/lib/image-common/keys";
import { isWebContentKey, WEB_CONTENT } from "@/lib/common/registry";
import { SmartImage } from "@/components/shared/smart-image";
import { useImageKeyResolver } from "@/components/shared/image-key-context";
import { useNotify } from "@/hooks/use-notify";
import { cn } from "@/lib/utils";
import { BTN_PRIMARY, BTN_TEXT, PageHeader } from "./notion-ui";

const PER_PAGE = 24;
const INPUT =
  "h-10 w-full rounded-lg border border-hub-line bg-hub-paper px-3 text-[15px] text-hub-ink outline-none transition-[border-color,box-shadow] placeholder:text-hub-ink/35 focus:border-hub-blue focus:shadow-[0_0_0_3px_var(--color-hub-blue-tint)]";
const ACCEPT = ACCEPTED_IMAGE_TYPES.join(",");
const queryKey = (prefix: string, page: number) => ["image-common", prefix, page] as const;

/** Vietnamese message for a failed upload (backend codes of the contract). */
function uploadError(e: unknown): string {
  if (!isApiError(e)) return "Không tải được ảnh lên. Kiểm tra mạng rồi thử lại.";
  if (e.status === 413) return "Ảnh lớn hơn 5 MB sau khi nén – chọn ảnh nhỏ hơn.";
  if (e.status === 415) return "Định dạng tải lên không đúng – hãy chọn lại tệp ảnh.";
  if (e.status === 422) return e.message || "Key hoặc tệp ảnh không hợp lệ.";
  if (e.status === 404) return "Key này chưa có ảnh – hãy tải lên như ảnh mới.";
  return e.message || "Không tải được ảnh lên.";
}

/** Same checks as the backend, before sending: type, then size after the optional downscale. */
async function prepare(file: File): Promise<File> {
  if (!(ACCEPTED_IMAGE_TYPES as readonly string[]).includes(file.type)) throw new Error("Chỉ nhận ảnh JPEG, PNG, GIF, WebP hoặc AVIF.");
  const small = await optimizeImage(file);
  if (small.size > MAX_IMAGE_BYTES) throw new Error("Ảnh lớn hơn 5 MB sau khi nén – chọn ảnh nhỏ hơn.");
  return small;
}

/**
 * After a successful upload / replace: show the new picture from the admin's own memory at once (no wait for the
 * first resize) and ask the website to resize it for every width in the background, so the first visitor of a
 * page using the key gets it ready-made too. Best effort – the image is saved either way.
 */
function afterImageSaved(saved: ImageCommon | undefined, file: File) {
  if (!saved?.image_url) return;
  rememberLocalPreview(saved.image_url, file);
  void getAccessToken()
    .then((token) => warmImagesAction(token, [saved.image_url]))
    .catch(() => {});
}

/**
 * Where a key is used in the website content (Admin → Nội dung website), by section name – read fresh from the
 * backend just before a delete, so the admin sees which pages would lose the picture. `null` = could not check.
 */
async function usagesOf(key: string): Promise<string[] | null> {
  try {
    const used: string[] = [];
    for (let page = 1; page <= 20; page++) {
      const res = await browserApi.common.list({ page, per_page: 100 }, { fresh: true });
      for (const it of res.items) {
        if (!collectImageKeys(it.value).has(key)) continue;
        used.push(isWebContentKey(it.key) ? WEB_CONTENT[it.key].label : it.key);
      }
      if (page >= res.pages) break;
    }
    return used;
  } catch {
    return null;
  }
}

function useImagePage(prefix: string, page: number) {
  return useQuery({
    queryKey: queryKey(prefix, page),
    queryFn: ({ signal }) => browserApi.imageCommon.list({ prefix: prefix || undefined, page, per_page: PER_PAGE }, { fresh: true, signal }),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  });
}

/** Upload a NEW image under a key (or, after confirmation, replace the image of an existing key). */
function UploadForm({ onUploaded, compact }: { onUploaded: (key: string) => void; compact?: boolean }) {
  const id = useId();
  const n = useNotify();
  const qc = useQueryClient();
  const keys = useImageKeyResolver();
  const [key, setKey] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const keyOk = IMAGE_KEY_PATTERN.test(key.trim());

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const k = key.trim();
    if (!keyOk) return setError("Key gồm chữ không dấu, số, dấu chấm, gạch ngang hoặc gạch dưới (tối đa 160 ký tự), VD: web.phanbon.banner");
    if (!file) return setError("Chọn một tệp ảnh từ máy.");
    setBusy(true);
    setError("");
    try {
      const img = await prepare(file);
      let saved: ImageCommon;
      try {
        saved = await browserApi.imageCommon.create(k, img);
      } catch (err) {
        if (!(isApiError(err) && err.status === 409)) throw err;
        if (!confirm(`Key “${k}” đã có ảnh. Thay ảnh đó bằng ảnh vừa chọn?\nMọi chỗ đang dùng key này trên website sẽ đổi theo.`)) return;
        saved = await browserApi.imageCommon.replace(k, img);
      }
      afterImageSaved(saved, img);
      keys?.forget(k);
      await qc.invalidateQueries({ queryKey: ["image-common"] });
      n.success("Đã lưu ảnh", { description: `Key: ${k} – điền key này vào ô ảnh để dùng.` });
      onUploaded(k);
      setKey("");
      setFile(null);
      if (fileRef.current) fileRef.current.value = "";
    } catch (err) {
      setError(err instanceof Error && !isApiError(err) ? err.message : uploadError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className={cn("rounded-xl border border-hub-line bg-hub-paper", compact ? "p-3" : "p-5")}>
      {!compact && <h2 className="mb-3 text-[15px] font-semibold text-hub-ink">Tải ảnh mới</h2>}
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div>
          <label htmlFor={`${id}-key`} className="mb-1 block text-[13px] font-medium text-hub-ink/75">
            Key
          </label>
          <input id={`${id}-key`} value={key} onChange={(e) => setKey(e.target.value)} placeholder="VD: web.phanbon.banner" className={INPUT} autoComplete="off" spellCheck={false} />
        </div>
        <div>
          <label htmlFor={`${id}-file`} className="mb-1 block text-[13px] font-medium text-hub-ink/75">
            Ảnh từ máy (JPEG, PNG, WebP, GIF, AVIF – tự nén, tối đa 5 MB)
          </label>
          <input id={`${id}-file`} ref={fileRef} type="file" accept={ACCEPT} onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block w-full text-[14px] text-hub-ink file:mr-3 file:rounded-md file:border-0 file:bg-hub-canvas file:px-3 file:py-2 file:text-hub-ink" />
        </div>
        <button type="submit" disabled={busy} className={cn(BTN_PRIMARY, "h-10")}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />} Tải lên
        </button>
      </div>
      {error && <p className="mt-2 text-[13px] text-[#d1242f]">{error}</p>}
    </form>
  );
}

/** Grid of stored images; `onPick` = picker mode (a "Chọn" button per image). */
function ImageGrid({ prefix, page, onPage, onPick, selected }: { prefix: string; page: number; onPage: (p: number) => void; onPick?: (key: string) => void; selected?: string }) {
  const q = useImagePage(prefix, page);
  const n = useNotify();
  const qc = useQueryClient();
  const keys = useImageKeyResolver();
  const [copied, setCopied] = useState("");
  const [replacing, setReplacing] = useState("");
  const [deleting, setDeleting] = useState("");

  async function replace(key: string, file: File | undefined) {
    if (!file) return;
    if (!confirm(`Thay ảnh của key “${key}”? Mọi chỗ đang dùng key này trên website sẽ đổi theo.`)) return;
    setReplacing(key);
    try {
      const img = await prepare(file);
      afterImageSaved(await browserApi.imageCommon.replace(key, img), img);
      keys?.forget(key);
      await qc.invalidateQueries({ queryKey: ["image-common"] });
      n.success("Đã thay ảnh", { description: key });
    } catch (err) {
      n.error("Chưa thay được ảnh", { description: err instanceof Error && !isApiError(err) ? err.message : uploadError(err) });
    } finally {
      setReplacing("");
    }
  }

  async function remove(key: string) {
    setDeleting(key);
    try {
      const used = await usagesOf(key);
      const where =
        used === null
          ? "\n\nKhông kiểm tra được key này đang dùng ở đâu – nếu trang nào đang dùng, chỗ đó sẽ hiện “Chưa có ảnh”."
          : used.length
            ? `\n\n⚠ Key đang được dùng ở: ${used.join(", ")}.\nCác chỗ này sẽ hiện “Chưa có ảnh” cho tới khi bạn chọn ảnh khác.`
            : "\n\nKey này không được dùng ở mục nào trong Nội dung website.";
      if (!confirm(`Xóa vĩnh viễn ảnh có key “${key}”?${where}\n\nKhông hoàn tác được.`)) return;
      try {
        await browserApi.imageCommon.remove(key);
      } catch (err) {
        if (!(isApiError(err) && err.status === 404)) throw err; // already gone = done
      }
      keys?.forget(key);
      // the last image of a page was deleted → show the previous page instead of an empty one
      if (q.data?.items.length === 1 && page > 1) onPage(page - 1);
      await qc.invalidateQueries({ queryKey: ["image-common"] });
      n.success("Đã xóa ảnh", { description: key });
    } catch (err) {
      n.error("Chưa xóa được ảnh", { description: isApiError(err) ? err.message || "Thử lại sau." : "Kiểm tra mạng rồi thử lại." });
    } finally {
      setDeleting("");
    }
  }

  function copy(key: string) {
    void navigator.clipboard?.writeText(key);
    setCopied(key);
    setTimeout(() => setCopied((c) => (c === key ? "" : c)), 1500);
  }

  if (q.isError) return <p className="rounded-lg bg-[#d1242f]/10 px-3 py-2 text-[14px] text-[#d1242f]">Không tải được thư viện ảnh. {q.error instanceof Error ? q.error.message : ""}</p>;
  if (q.isPending) return <p className="flex items-center gap-2 py-6 text-[14px] text-hub-ink/60"><Loader2 className="size-4 animate-spin" /> Đang tải thư viện ảnh…</p>;
  const data = q.data;
  if (!data.items.length) return <p className="py-6 text-[14px] text-hub-ink/60">{prefix ? `Không có ảnh nào có key bắt đầu bằng “${prefix}”.` : "Chưa có ảnh nào. Tải ảnh đầu tiên ở trên."}</p>;

  return (
    <div>
      <ul className={cn("grid gap-3", onPick ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4")}>
        {data.items.map((it) => (
          <li key={it.key} className={cn("overflow-hidden rounded-xl border bg-hub-paper", selected === it.key ? "border-hub-blue ring-2 ring-hub-blue-tint" : "border-hub-line")}>
            <div className="relative aspect-[4/3] bg-hub-canvas">
              <SmartImage src={it.image_url} alt={it.key} fill sizes="240px" className="object-contain" />
            </div>
            <div className="space-y-2 p-2.5">
              <p className="truncate font-mono text-[12.5px] text-hub-ink" title={it.key}>
                {it.key}
              </p>
              <div className="flex flex-wrap gap-1">
                {onPick && (
                  <button type="button" onClick={() => onPick(it.key)} className={cn(BTN_PRIMARY, "h-8 px-2.5 text-[13px]")}>
                    <Check className="size-3.5" /> Chọn
                  </button>
                )}
                <button type="button" onClick={() => copy(it.key)} className={cn(BTN_TEXT, "h-8 px-2 text-[13px]")} aria-label={`Sao chép key ${it.key}`}>
                  {copied === it.key ? <Check className="size-3.5" /> : <Copy className="size-3.5" />} {copied === it.key ? "Đã chép" : "Chép key"}
                </button>
                {!onPick && (
                  <label className={cn(BTN_TEXT, "h-8 cursor-pointer px-2 text-[13px]")}>
                    {replacing === it.key ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />} Thay ảnh
                    <input type="file" accept={ACCEPT} className="sr-only" disabled={!!replacing} onChange={(e) => replace(it.key, e.target.files?.[0])} />
                  </label>
                )}
                {!onPick && (
                  <button type="button" onClick={() => remove(it.key)} disabled={!!deleting} className={cn(BTN_TEXT, "h-8 px-2 text-[13px] text-[#d1242f] hover:bg-[#d1242f]/10")} aria-label={`Xóa ảnh có key ${it.key}`}>
                    {deleting === it.key ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />} Xóa
                  </button>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
      {data.pages > 1 && (
        <nav aria-label="Trang thư viện ảnh" className="mt-4 flex items-center justify-between gap-3 text-[13px] text-hub-ink/60">
          <span className="tabular-nums">
            Trang {data.page}/{data.pages} · {data.total} ảnh
          </span>
          <span className="flex gap-1">
            <button type="button" disabled={data.page <= 1} onClick={() => onPage(data.page - 1)} className={cn(BTN_TEXT, "h-8 px-3 text-[13px] disabled:opacity-40")}>
              Trước
            </button>
            <button type="button" disabled={data.page >= data.pages} onClick={() => onPage(data.page + 1)} className={cn(BTN_TEXT, "h-8 px-3 text-[13px] disabled:opacity-40")}>
              Sau
            </button>
          </span>
        </nav>
      )}
    </div>
  );
}

function SearchBox({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="relative block">
      <span className="sr-only">Tìm theo key</span>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-hub-ink/40" aria-hidden />
      <input value={value} onChange={(e) => onChange(e.target.value.trim())} placeholder="Lọc theo phần đầu key, VD: web.phanbon." className={cn(INPUT, "pl-9")} spellCheck={false} />
    </label>
  );
}

/** Admin page: Thư viện ảnh. */
export function ImageLibraryManager() {
  const [prefix, setPrefix] = useState("");
  const [page, setPage] = useState(1);
  return (
    <>
      <PageHeader
        icon={<Images />}
        title="Thư viện ảnh"
        description={
          <>
            Tải ảnh từ máy lên và đặt cho mỗi ảnh một <b>key</b> (VD: <code className="rounded bg-hub-canvas px-1">web.phanbon.banner</code>). Ở bất kỳ ô ảnh nào trong Nội dung website,
            gõ key đó (hoặc bấm “Chọn từ thư viện”) thay cho đường dẫn – website sẽ hiện ảnh này. Ô ảnh để đường dẫn như cũ thì vẫn dùng ảnh có sẵn.
          </>
        }
      />
      <div className="mx-auto max-w-5xl space-y-5 px-5 pb-16 sm:px-10">
        <UploadForm onUploaded={() => setPage(1)} />
        <SearchBox value={prefix} onChange={(v) => (setPrefix(v), setPage(1))} />
        <ImageGrid prefix={prefix} page={page} onPage={setPage} />
      </div>
    </>
  );
}

/** Inside an image field: pick an image of the library (sets the field to its key), or upload one. */
export function ImageLibraryPicker({ value, onPick }: { value: string; onPick: (key: string) => void }) {
  const [open, setOpen] = useState(false);
  const [prefix, setPrefix] = useState("");
  const [page, setPage] = useState(1);
  const [uploading, setUploading] = useState(false);
  return (
    <div>
      <div className="flex flex-wrap gap-1">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className={cn(BTN_TEXT, "h-8 px-2 text-[13px]")}>
          <Images className="size-3.5" /> {open ? "Đóng thư viện" : "Chọn từ thư viện ảnh"}
        </button>
        {open && (
          <button type="button" onClick={() => setUploading((u) => !u)} className={cn(BTN_TEXT, "h-8 px-2 text-[13px]")}>
            <ImagePlus className="size-3.5" /> Tải ảnh mới
          </button>
        )}
      </div>
      {open && (
        <div className="mt-2 space-y-3 rounded-xl border border-hub-line bg-hub-canvas/50 p-3">
          {uploading && (
            <UploadForm
              compact
              onUploaded={(k) => {
                setUploading(false);
                onPick(k);
                setOpen(false);
              }}
            />
          )}
          <SearchBox value={prefix} onChange={(v) => (setPrefix(v), setPage(1))} />
          <ImageGrid
            prefix={prefix}
            page={page}
            onPage={setPage}
            selected={value.trim()}
            onPick={(k) => {
              onPick(k);
              setOpen(false);
            }}
          />
        </div>
      )}
    </div>
  );
}

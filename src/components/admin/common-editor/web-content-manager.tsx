"use client";

/**
 * Admin → Nội dung website: every editable content group of the website (lib/common/registry.ts),
 * stored as key/value in the backend (`/api/v1/common`).
 *
 * - Left: the groups, by area, with their state ("Đã lưu trên hệ thống" / "Chưa có nội dung").
 * - Right: the generic form of the selected group (json-form.tsx), or a link to its dedicated screen
 *   (Thông tin chung, Nội dung Phân bón / Lốp xe / Sắt thép, Bài viết).
 * - "Tạo nhóm còn thiếu": creates every group that is not saved yet as an EMPTY group (never content from the code), so the
 *   whole website content lives in the backend database.
 * Saving / resetting is done by the browser with the admin token (lib/common/client.ts); the public pages
 * are refreshed right after.
 */
import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, CheckCircle2, CircleDashed, Database, LayoutList, Loader2, RotateCcw, UploadCloud } from "lucide-react";
import { useNotify } from "@/hooks/use-notify";
import { resetWebContent, saveWebContent, seedMissingWebContent } from "@/lib/common/client";
import { fallbackOf, WEB_CONTENT, WEB_CONTENT_KEYS, type WebContentKey } from "@/lib/common/registry";
import { cn } from "@/lib/utils";
import { failure } from "../notify-helpers";
import { BTN_DANGER, BTN_PRIMARY, PageHeader, SaveBar } from "../notion-ui";
import { JsonForm } from "./json-form";
import { ContentHistory } from "./content-history";
import { ContentStateNotice, ContentUnreachable, ContentVersionLine } from "./content-state";
import type { AdminContentState } from "@/lib/common/state";

type Json = Parameters<typeof JsonForm>[0]["value"];
export type ContentStatus = { reachable: boolean; revision: number | null; saved: Record<string, { id: number; version: number; updatedAt: string }> };
/** What the server read for one key (lib/common/server.ts getWebContentRecord). */
export type EditorRecord = { value: unknown; state: AdminContentState; version: number | null; updatedAt: string | null; updatedBy: number | null };

const GROUPS = ["Thông tin chung", "Trang chủ (hub)", "Phân bón", "Lốp xe", "Sắt thép", "Dùng chung"] as const;
export function WebContentManager({ status, records, initialKey }: { status: ContentStatus; records: Partial<Record<WebContentKey, EditorRecord>>; initialKey?: WebContentKey }) {
  const router = useRouter();
  const n = useNotify({ record: true });
  const firstEditable = WEB_CONTENT_KEYS.find((k) => !(WEB_CONTENT[k] as { editor?: string }).editor);
  const [selected, setSelected] = useState<WebContentKey>(initialKey ?? firstEditable!);
  const [seeding, startSeed] = useTransition();
  const missing = WEB_CONTENT_KEYS.filter((k) => !(k in status.saved));

  function seed() {
    if (!confirm(`Tạo ${missing.length} nhóm nội dung còn thiếu (để trống) trên hệ thống (backend)? Nhóm đã lưu sẽ giữ nguyên.`)) return;
    startSeed(async () => {
      const res = await n.promise(seedMissingWebContent(status.saved), {
        loading: "Đang tạo nhóm nội dung còn thiếu…",
        success: (r) => ({ title: r.failed.length ? `Đã lưu ${r.created.length} nhóm, ${r.failed.length} nhóm lỗi` : `Đã lưu ${r.created.length} nhóm nội dung lên hệ thống`, description: r.failed[0]?.error }),
        error: failure("Chưa tạo được nhóm nội dung"),
      });
      if (res) router.refresh();
    });
  }

  return (
    <>
      <PageHeader
        icon={<LayoutList />}
        title="Nội dung website"
        description="Mọi chữ, ảnh (đường dẫn), banner, slogan, menu và danh sách trên website. Lưu trên hệ thống (backend) theo dạng key – value; website cập nhật ngay sau khi bấm Lưu."
        actions={
          missing.length > 0 && status.reachable ? (
            <button type="button" className={BTN_PRIMARY} onClick={seed} disabled={seeding}>
              {seeding ? <Loader2 className="animate-spin" /> : <UploadCloud />} Tạo nhóm còn thiếu ({missing.length})
            </button>
          ) : null
        }
      >
      </PageHeader>

      {!status.reachable ? (
        <ContentUnreachable what="nội dung website" />
      ) : (

      <div className="mx-auto grid max-w-6xl gap-6 px-5 pb-28 sm:px-10 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <nav aria-label="Nhóm nội dung" className="space-y-5 lg:sticky lg:top-6 lg:self-start">
          {GROUPS.map((g) => (
            <div key={g}>
              <p className="mb-1 px-2 text-[12px] font-semibold uppercase tracking-wide text-hub-ink/45">{g}</p>
              <ul className="space-y-0.5">
                {WEB_CONTENT_KEYS.filter((k) => WEB_CONTENT[k].group === g).map((k) => {
                  const saved = k in status.saved;
                  return (
                    <li key={k}>
                      <button
                        type="button"
                        onClick={() => setSelected(k)}
                        aria-current={selected === k || undefined}
                        className={cn("flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors", selected === k ? "bg-hub-ink/[0.07] font-medium text-hub-ink" : "text-hub-ink/75 hover:bg-hub-ink/5")}
                      >
                        {saved ? <CheckCircle2 className="size-3.5 shrink-0 text-[#1a6b46]" aria-label="Đã lưu" /> : <CircleDashed className="size-3.5 shrink-0 text-hub-ink/35" aria-label="Mặc định" />}
                        <span className="truncate">{WEB_CONTENT[k].label}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* keyed by version: a save/restore elsewhere reloads the editor from the new version */}
        <GroupEditor key={`${selected}@${records[selected]?.version ?? 0}`} k={selected} record={records[selected]} onChanged={() => router.refresh()} />
      </div>
      )}
    </>
  );
}

function GroupEditor({ k, record, onChanged }: { k: WebContentKey; record?: EditorRecord; onChanged: () => void }) {
  const def = WEB_CONTENT[k] as { label: string; description: string; editor?: string; default: unknown };
  const n = useNotify({ record: true });
  const saved = record?.version != null;
  // the server already resolved the value (fallback when not stored); `fallbackOf` only covers keys with a dedicated editor
  const start = (record?.value ?? fallbackOf(k)) as Json;
  const [value, setValue] = useState<Json>(start);
  const [base, setBase] = useState(JSON.stringify(start));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [version, setVersion] = useState(0);
  const [pending, startTransition] = useTransition();
  const dirty = useMemo(() => JSON.stringify(value) !== base, [value, base]);

  const head = (
    <header className="mb-5 border-b border-hub-line pb-4">
      <h2 className="text-xl font-semibold tracking-tight text-hub-ink">{def.label}</h2>
      <p className="mt-1 text-sm text-hub-ink-soft">{def.description}</p>
      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-hub-ink/50">
        <span className="inline-flex items-center gap-1">
          <Database className="size-3.5" aria-hidden /> key <code className="rounded bg-hub-canvas px-1 text-hub-ink/70">{k}</code>
        </span>
        <ContentVersionLine version={record?.version ?? null} updatedAt={record?.updatedAt ?? null} updatedBy={record?.updatedBy} />
      </p>
    </header>
  );

  if (def.editor) {
    return (
      <section className="rounded-xl border border-hub-line bg-hub-paper p-5 sm:p-6">
        {head}
        <p className="text-sm text-hub-ink/75">Nhóm này có màn hình chỉnh sửa riêng, dễ dùng hơn.</p>
        <Link href={def.editor} className={cn(BTN_PRIMARY, "mt-4")}>
          Mở màn hình chỉnh sửa <ArrowUpRight />
        </Link>
      </section>
    );
  }

  function save() {
    startTransition(async () => {
      const res = await n.promise(saveWebContent(k, value), {
        loading: { title: "Đang lưu…", description: def.label },
        success: { title: `Đã lưu “${def.label}”`, description: "Website đã cập nhật.", link: { label: "Xem website", href: "/", external: true } },
        error: failure("Chưa lưu được nội dung"),
      });
      if (res?.ok) {
        setBase(JSON.stringify(value));
        setErrors({});
        onChanged();
      } else if (res && !res.ok) setErrors(res.fieldErrors ?? {});
    });
  }

  function reset() {
    if (!confirm(`Xoá toàn bộ nội dung “${def.label}”? Website sẽ hiện nhóm này trống cho tới khi nhập lại.`)) return;
    startTransition(async () => {
      const res = await n.promise(resetWebContent(k), {
        loading: "Đang xoá nội dung…",
        success: { title: "Đã xoá nội dung", description: def.label },
        error: failure("Chưa khôi phục được"),
      });
      if (res?.ok) {
        const v = res.value as Json;
        setValue(v);
        setBase(JSON.stringify(v));
        setErrors({});
        setVersion((x) => x + 1);
        onChanged();
      }
    });
  }

  return (
    <section className="min-w-0 rounded-xl border border-hub-line bg-hub-paper p-5 sm:p-6">
      {head}
      {record && <ContentStateNotice state={record.state} />}
      {Object.keys(errors).length > 0 && (
        <p role="alert" className="mb-4 rounded-lg bg-hub-coral-soft px-3 py-2 text-sm text-[#9b2c1f]">
          Có {Object.keys(errors).length} ô chưa hợp lệ (viền đỏ). Sửa lại rồi bấm Lưu.
        </p>
      )}
      <JsonForm key={version} value={value} onChange={setValue} errors={errors} />
      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-hub-line pt-4">
        <button type="button" className={BTN_DANGER} onClick={reset} disabled={pending || !saved}>
          <RotateCcw /> Xoá nội dung nhóm này
        </button>
        <button type="button" className={BTN_PRIMARY} onClick={save} disabled={pending || !dirty}>
          {pending && <Loader2 className="animate-spin" />} Lưu thay đổi
        </button>
      </div>
      <SaveBar dirty={dirty} pending={pending} onSave={save} onReset={() => { setValue(JSON.parse(base)); setVersion((x) => x + 1); }} />
      <ContentHistory k={k} currentVersion={record?.version ?? null} onRestored={onChanged} className="mt-6" />
    </section>
  );
}

"use client";

/**
 * Generic form for one website-content group (a JSON value of the backend key/value store).
 *
 * The form is built from the VALUE itself, so every text, link, number and list of a group is editable
 * without writing a form per group:
 *   text            → one-line input, or a text area for long text
 *   image link      → input + thumbnail (keys: src, image, poster, firstFrame, logo…)
 *   number / yes-no → number input / checkbox
 *   list            → items that can be added, removed and reordered (except lists of fixed items,
 *                     identified by an `id`, which can only be edited and reordered)
 *   group           → titled box
 * Technical keys (`id`, `icon`, `kind`, `zone`, `spy`) are shown read-only: the page code relies on them.
 * Validation happens on save (lib/common/client.ts); `errors` maps "a.b.0.c" paths to messages.
 */
import { useId, useState } from "react";
import { ChevronDown, ChevronUp, Lock, Plus, Trash2 } from "lucide-react";
import { SmartImage } from "@/components/shared/smart-image";
import { IMAGE_FIELD } from "@/lib/image-common/keys";
import { ImageLibraryPicker } from "../image-library";
import { cn } from "@/lib/utils";
import { BTN_TEXT } from "../notion-ui";
import { labelOf } from "./labels";

type Json = string | number | boolean | null | Json[] | { [k: string]: Json };
type Path = (string | number)[];

const READONLY = new Set(["id", "icon", "kind", "zone", "spy"]);
// image fields = the same names the website resolves Thư viện ảnh keys in (lib/image-common/keys.ts)
const IMAGE_KEY = IMAGE_FIELD;
const IMAGE_VALUE = /^(\/|https?:\/\/).+\.(jpe?g|png|webp|avif|gif|svg)(\?.*)?$/i;
const LONG_KEY = /^(lead|text|description|why|a|cause|note|caption|ctaNote|story|intro|body|quote|answer|content|alt)$/i;

const INPUT =
  "w-full rounded-lg border border-hub-line bg-hub-paper px-3 py-2 text-[15px] text-hub-ink outline-none transition-[border-color,box-shadow] placeholder:text-hub-ink/35 focus:border-hub-blue focus:shadow-[0_0_0_3px_var(--color-hub-blue-tint)]";

const isObj = (v: unknown): v is Record<string, Json> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Copy of `root` with `value` at `path` (immutable). */
export function setIn(root: Json, path: Path, value: Json): Json {
  if (!path.length) return value;
  const [head, ...rest] = path;
  if (Array.isArray(root)) {
    const next = [...root];
    next[head as number] = setIn(root[head as number], rest, value);
    return next;
  }
  const obj = (isObj(root) ? root : {}) as Record<string, Json>;
  return { ...obj, [head]: setIn(obj[head as string], rest, value) };
}

/** A new list item shaped like `sample`: texts emptied, technical keys and numbers kept. */
function blankLike(sample: Json): Json {
  if (typeof sample === "string") return "";
  if (Array.isArray(sample)) return [];
  if (isObj(sample)) return Object.fromEntries(Object.entries(sample).map(([k, v]) => [k, READONLY.has(k) ? v : blankLike(v)]));
  return sample;
}

/** Short title of a list item for its header. */
function itemTitle(v: Json, i: number): string {
  if (isObj(v)) {
    for (const k of ["title", "label", "name", "q", "tab", "crop", "eyebrow", "alt", "id"]) if (typeof v[k] === "string" && v[k]) return String(v[k]);
  }
  if (typeof v === "string") return v || `Mục ${i + 1}`;
  return `Mục ${i + 1}`;
}

type Props = { value: Json; onChange: (v: Json) => void; errors?: Record<string, string> };

export function JsonForm({ value, onChange, errors = {} }: Props) {
  return <Node value={value} path={[]} name="" errors={errors} onSet={(p, v) => onChange(setIn(value, p, v))} depth={0} />;
}

type NodeProps = { value: Json; path: Path; name: string; errors: Record<string, string>; onSet: (p: Path, v: Json) => void; depth: number };

function Node({ value, path, name, errors, onSet, depth }: NodeProps) {
  const key = path.join(".");
  const error = errors[key];
  const label = labelOf(name, path);

  if (READONLY.has(name) && !isObj(value) && !Array.isArray(value)) {
    return (
      <div className="flex items-center gap-2 text-[13px] text-hub-ink/50">
        <Lock className="size-3.5" aria-hidden /> {label}: <code className="rounded bg-hub-canvas px-1.5 py-0.5 text-hub-ink/70">{String(value)}</code>
      </div>
    );
  }
  if (typeof value === "string") return <TextNode value={value} name={name} label={label} error={error} onChange={(v) => onSet(path, v)} />;
  if (typeof value === "number") return <NumberNode value={value} label={label} error={error} onChange={(v) => onSet(path, v)} />;
  if (typeof value === "boolean") {
    return (
      <label className="flex items-center gap-2 text-sm text-hub-ink">
        <input type="checkbox" checked={value} onChange={(e) => onSet(path, e.target.checked)} className="size-4 accent-hub-blue" /> {label}
      </label>
    );
  }
  if (Array.isArray(value)) return <ListNode value={value} path={path} label={label} errors={errors} onSet={onSet} />;
  if (isObj(value)) {
    const entries = Object.entries(value);
    const body = (
      <div className="space-y-4">
        {entries.map(([k, v]) => (
          <Node key={k} value={v} path={[...path, k]} name={k} errors={errors} onSet={onSet} depth={depth + 1} />
        ))}
      </div>
    );
    if (depth === 0) return body;
    return (
      <fieldset className={cn("rounded-xl border border-hub-line p-4", depth === 1 ? "bg-hub-paper" : "bg-hub-canvas/40")}>
        <legend className="px-1.5 text-[13px] font-semibold text-hub-ink/80">{label}</legend>
        {body}
      </fieldset>
    );
  }
  return null;
}

function TextNode({ value, name, label, error, onChange }: { value: string; name: string; label: string; error?: string; onChange: (v: string) => void }) {
  const id = useId();
  const image = IMAGE_KEY.test(name) || IMAGE_VALUE.test(value);
  const long = !image && (value.length > 90 || LONG_KEY.test(name));
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-[13px] font-medium text-hub-ink/75">
        {label}
      </label>
      <div className={cn(image && "flex gap-3")}>
        {image && (
          <span className="relative size-16 shrink-0 overflow-hidden rounded-lg border border-hub-line bg-hub-canvas">
            {value && <SmartImage src={value} alt="" fill sizes="64px" className="object-cover" />}
          </span>
        )}
        {long ? (
          <textarea id={id} value={value} rows={Math.min(8, Math.max(2, Math.ceil(value.length / 90)))} onChange={(e) => onChange(e.target.value)} className={cn(INPUT, "resize-y leading-relaxed", error && "border-[#d1242f]")} />
        ) : (
          <input id={id} value={value} onChange={(e) => onChange(e.target.value)} inputMode={image ? "url" : undefined} spellCheck={image ? false : undefined} placeholder={image ? "/images/… , https://… hoặc key ảnh" : undefined} className={cn(INPUT, error && "border-[#d1242f]")} />
        )}
      </div>
      {image && (
        <div className="mt-1 space-y-1">
          <p className="text-xs text-hub-ink/45">Đường dẫn ảnh có sẵn, link ảnh công khai, hoặc key của ảnh trong Thư viện ảnh (ảnh tải từ máy).</p>
          <ImageLibraryPicker value={value} onPick={onChange} />
        </div>
      )}
      {error && <p className="mt-1 text-[13px] text-[#d1242f]">{error}</p>}
    </div>
  );
}

function NumberNode({ value, label, error, onChange }: { value: number; label: string; error?: string; onChange: (v: number) => void }) {
  const id = useId();
  const [text, setText] = useState(String(value));
  return (
    <div className="max-w-[14rem]">
      <label htmlFor={id} className="mb-1 block text-[13px] font-medium text-hub-ink/75">
        {label}
      </label>
      <input
        id={id}
        inputMode="decimal"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          const n = Number(e.target.value.replace(",", "."));
          if (Number.isFinite(n) && e.target.value.trim() !== "") onChange(n);
        }}
        className={cn(INPUT, "tabular-nums", error && "border-[#d1242f]")}
      />
      {error && <p className="mt-1 text-[13px] text-[#d1242f]">{error}</p>}
    </div>
  );
}

function ListNode({ value, path, label, errors, onSet }: { value: Json[]; path: Path; label: string; errors: Record<string, string>; onSet: (p: Path, v: Json) => void }) {
  const [open, setOpen] = useState<number | null>(value.length === 1 ? 0 : null);
  const fixed = value.some((v) => isObj(v) && "id" in v);
  const primitive = value.every((v) => !isObj(v) && !Array.isArray(v));
  const move = (from: number, to: number) => {
    const next = [...value];
    const [x] = next.splice(from, 1);
    next.splice(to, 0, x);
    onSet(path, next);
    if (open === from) setOpen(to);
  };
  const remove = (i: number) => {
    if (!confirm(`Xoá "${itemTitle(value[i], i)}" khỏi danh sách?`)) return;
    onSet(path, value.filter((_, j) => j !== i));
    setOpen(null);
  };
  const add = () => {
    const sample = value[value.length - 1] ?? "";
    onSet(path, [...value, blankLike(sample)]);
    setOpen(value.length);
  };
  const error = errors[path.join(".")];

  if (primitive) {
    return (
      <div>
        <p className="mb-1 text-[13px] font-medium text-hub-ink/75">{label}</p>
        <ul className="space-y-2">
          {value.map((v, i) => (
            <li key={i} className="flex items-start gap-1.5">
              <div className="min-w-0 flex-1">
                {typeof v === "number" ? (
                  <input aria-label={`${label} – dòng ${i + 1}`} inputMode="decimal" value={String(v)} onChange={(e) => Number.isFinite(Number(e.target.value)) && onSet([...path, i], Number(e.target.value))} className={cn(INPUT, "tabular-nums")} />
                ) : (
                  <input aria-label={`${label} – dòng ${i + 1}`} value={String(v ?? "")} onChange={(e) => onSet([...path, i], e.target.value)} className={cn(INPUT, errors[[...path, i].join(".")] && "border-[#d1242f]")} />
                )}
              </div>
              <button type="button" aria-label="Xoá dòng" onClick={() => onSet(path, value.filter((_, j) => j !== i))} className="mt-1 grid size-8 place-items-center rounded-md text-hub-ink/45 hover:bg-[#d1242f]/10 hover:text-[#d1242f]">
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
        <button type="button" className={cn(BTN_TEXT, "mt-1")} onClick={() => onSet(path, [...value, typeof value[0] === "number" ? 0 : ""])}>
          <Plus /> Thêm dòng
        </button>
        {error && <p className="mt-1 text-[13px] text-[#d1242f]">{error}</p>}
      </div>
    );
  }

  return (
    <div>
      <p className="mb-1.5 text-[13px] font-semibold text-hub-ink/80">
        {label} <span className="font-normal text-hub-ink/45">({value.length})</span>
      </p>
      <ul className="space-y-2">
        {value.map((v, i) => (
          <li key={i} className="overflow-hidden rounded-xl border border-hub-line bg-hub-paper">
            <div className="flex items-center gap-1 pr-1.5">
              <button type="button" onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i} className="flex min-w-0 flex-1 items-center gap-2 px-3 py-2.5 text-left text-sm font-medium text-hub-ink hover:bg-hub-canvas/60">
                <span className="tabular-nums text-hub-ink/40">{i + 1}.</span>
                <span className="truncate">{itemTitle(v, i)}</span>
              </button>
              <button type="button" aria-label="Lên trên" disabled={i === 0} onClick={() => move(i, i - 1)} className="grid size-8 place-items-center rounded-md text-hub-ink/50 hover:bg-hub-ink/5 disabled:opacity-30">
                <ChevronUp className="size-4" />
              </button>
              <button type="button" aria-label="Xuống dưới" disabled={i === value.length - 1} onClick={() => move(i, i + 1)} className="grid size-8 place-items-center rounded-md text-hub-ink/50 hover:bg-hub-ink/5 disabled:opacity-30">
                <ChevronDown className="size-4" />
              </button>
              {!fixed && (
                <button type="button" aria-label="Xoá mục" onClick={() => remove(i)} className="grid size-8 place-items-center rounded-md text-hub-ink/50 hover:bg-[#d1242f]/10 hover:text-[#d1242f]">
                  <Trash2 className="size-4" />
                </button>
              )}
            </div>
            {open === i && (
              <div className="border-t border-hub-line p-4">
                <Node value={v} path={[...path, i]} name="" errors={errors} onSet={onSet} depth={0} />
              </div>
            )}
          </li>
        ))}
      </ul>
      {!fixed && (
        <button type="button" className={cn(BTN_TEXT, "mt-1.5")} onClick={add}>
          <Plus /> Thêm mục
        </button>
      )}
      {error && <p className="mt-1 text-[13px] text-[#d1242f]">{error}</p>}
    </div>
  );
}

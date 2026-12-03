"use client";

import { useEffect, useId, useRef, useState } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { TableKit } from "@tiptap/extension-table";
import { CharacterCount, Placeholder } from "@tiptap/extensions";
import {
  Bold,
  Columns3,
  Italic,
  Link2,
  Link2Off,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  RemoveFormatting,
  Rows3,
  Strikethrough,
  Table as TableIcon,
  Trash2,
  Underline,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { RICH_HEADING_LEVELS, RICH_LINK_SCHEMES, isRichTextEmpty, toRichHtml } from "@/lib/rich-text/format";
import { cn } from "@/lib/utils";

/**
 * Reusable WYSIWYG rich-text editor (Tiptap / ProseMirror). Client Component.
 *
 * Input (controlled):
 *  - `value`: the stored value – HTML, or legacy plain text ("one line = one paragraph", converted on load);
 *  - `onChange(html)`: called on every edit with the editor's HTML, or `""` when it has no visible content.
 * Optional: `id`, `labelledBy` (id of the visible label – a `<label htmlFor>` cannot target a
 * contenteditable element, so the label is attached with `aria-labelledby`), `placeholder`,
 * `invalid` / `describedBy` (form errors), `minHeight`, `className`.
 *
 * What the editor can produce is limited by its schema to the same vocabulary the sanitizer allows
 * (lib/rich-text): paragraphs, two heading levels, bold/italic/underline/strike, lists, quotes, links,
 * horizontal rules and tables. Pasted content from Word or web pages is reduced to that vocabulary too.
 * The output is still sanitized on the server before it is saved and before it is rendered.
 *
 * Flow:
 *  1. The editor is created on the client only (`immediatelyRender: false`) – no SSR hydration mismatch.
 *  2. Each transaction → `onChange(html)`. Toolbar state is read through `useEditorState` with a selector,
 *     so typing does not re-render the whole form.
 *  3. When `value` changes from outside (another product opened, form reset), the content is replaced
 *     without emitting a change.
 */
export function RichTextEditor({
  id,
  labelledBy,
  value,
  onChange,
  placeholder = "Nhập nội dung…",
  invalid,
  describedBy,
  minHeight = "14rem",
  className,
}: {
  id?: string;
  labelledBy?: string;
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  invalid?: boolean;
  describedBy?: string;
  minHeight?: string;
  className?: string;
}) {
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const editor = useEditor({
    immediatelyRender: false,
    shouldRerenderOnTransaction: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [...RICH_HEADING_LEVELS] },
        code: false,
        codeBlock: false,
        link: {
          openOnClick: false,
          autolink: true,
          defaultProtocol: "https",
          protocols: [...RICH_LINK_SCHEMES],
        },
      }),
      TableKit.configure({ table: { resizable: false } }),
      Placeholder.configure({ placeholder }),
      CharacterCount,
    ],
    content: toRichHtml(value),
    editorProps: {
      attributes: {
        class: "rich-text min-w-0 px-4 py-3 outline-none",
        style: `min-height:${minHeight}`,
        role: "textbox",
        "aria-multiline": "true",
        ...(id ? { id } : {}),
        ...(labelledBy ? { "aria-labelledby": labelledBy } : {}),
        ...(invalid ? { "aria-invalid": "true" } : {}),
        ...(describedBy ? { "aria-describedby": describedBy } : {}),
      },
    },
    onUpdate: ({ editor }) => {
      const html = editor.getHTML();
      onChangeRef.current(isRichTextEmpty(html) ? "" : html);
    },
  });

  // external value change (other record opened / reset) → replace content without emitting onChange
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    const next = toRichHtml(value);
    const current = editor.getHTML();
    if (next === current || (isRichTextEmpty(next) && isRichTextEmpty(current))) return;
    editor.commands.setContent(next, { emitUpdate: false });
  }, [editor, value]);

  return (
    <div
      className={cn(
        "overflow-hidden rounded-lg border bg-white transition-shadow focus-within:shadow-[0_0_0_1px_var(--color-hub-blue),0_0_0_4px_var(--color-hub-blue-tint)]",
        invalid ? "border-[#d1242f]" : "border-hub-line",
        className,
      )}
    >
      {editor ? <Toolbar editor={editor} /> : <div className="h-11 border-b border-hub-line bg-hub-canvas/60" aria-hidden />}
      <div className="max-h-[70vh] overflow-y-auto text-hub-ink [&_.ProseMirror_p.is-editor-empty:first-child]:before:pointer-events-none [&_.ProseMirror_p.is-editor-empty:first-child]:before:float-left [&_.ProseMirror_p.is-editor-empty:first-child]:before:h-0 [&_.ProseMirror_p.is-editor-empty:first-child]:before:text-hub-ink/35 [&_.ProseMirror_p.is-editor-empty:first-child]:before:content-[attr(data-placeholder)] [&_.selectedCell]:bg-hub-blue-tint">
        {editor ? <EditorContent editor={editor} /> : <div style={{ minHeight }} className="px-4 py-3 text-hub-ink/35">Đang tải trình soạn thảo…</div>}
      </div>
      {editor && <Footer editor={editor} />}
    </div>
  );
}

/* ------------------------------------------------------------------ toolbar */

function ToolButton({ icon: Icon, label, active, disabled, onClick }: { icon: LucideIcon; label: string; active?: boolean; disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      // keep the text selection: a mousedown on the button would otherwise blur the editor
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cn(
        "grid size-8 shrink-0 place-items-center rounded-md text-hub-ink/70 transition-colors hover:bg-hub-ink/[0.06] hover:text-hub-ink disabled:pointer-events-none disabled:opacity-30",
        active && "bg-hub-blue-tint text-hub-blue hover:bg-hub-blue-tint hover:text-hub-blue",
      )}
    >
      <Icon className="size-4" aria-hidden />
    </button>
  );
}

const Sep = () => <span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-hub-line" />;

type BlockKind = "p" | "h3" | "h4";

function Toolbar({ editor }: { editor: Editor }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      block: (e.isActive("heading", { level: 3 }) ? "h3" : e.isActive("heading", { level: 4 }) ? "h4" : "p") as BlockKind,
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
      quote: e.isActive("blockquote"),
      link: e.isActive("link"),
      linkHref: (e.getAttributes("link").href as string | undefined) ?? "",
      inTable: e.isActive("table"),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });
  const [linkOpen, setLinkOpen] = useState(false);
  const chain = () => editor.chain().focus();

  const setBlock = (kind: BlockKind) => {
    if (kind === "p") chain().setParagraph().run();
    else chain().setHeading({ level: kind === "h3" ? 3 : 4 }).run();
  };

  return (
    <div className="sticky top-0 z-10 border-b border-hub-line bg-hub-canvas/95 backdrop-blur">
      <div role="toolbar" aria-label="Định dạng văn bản" className="flex flex-wrap items-center gap-0.5 px-2 py-1.5">
        <select
          aria-label="Kiểu đoạn"
          value={s.block}
          onChange={(e) => setBlock(e.target.value as BlockKind)}
          className="mr-1 h-8 shrink-0 rounded-md border border-hub-line bg-white px-2 text-[13px] text-hub-ink outline-none focus:border-hub-blue"
        >
          <option value="p">Đoạn văn</option>
          <option value="h3">Tiêu đề</option>
          <option value="h4">Tiêu đề nhỏ</option>
        </select>
        <ToolButton icon={Bold} label="In đậm (Ctrl+B)" active={s.bold} onClick={() => chain().toggleBold().run()} />
        <ToolButton icon={Italic} label="In nghiêng (Ctrl+I)" active={s.italic} onClick={() => chain().toggleItalic().run()} />
        <ToolButton icon={Underline} label="Gạch chân (Ctrl+U)" active={s.underline} onClick={() => chain().toggleUnderline().run()} />
        <ToolButton icon={Strikethrough} label="Gạch ngang" active={s.strike} onClick={() => chain().toggleStrike().run()} />
        <Sep />
        <ToolButton icon={List} label="Danh sách chấm" active={s.bullet} onClick={() => chain().toggleBulletList().run()} />
        <ToolButton icon={ListOrdered} label="Danh sách số" active={s.ordered} onClick={() => chain().toggleOrderedList().run()} />
        <ToolButton icon={Quote} label="Trích dẫn / lưu ý" active={s.quote} onClick={() => chain().toggleBlockquote().run()} />
        <ToolButton icon={Minus} label="Đường kẻ ngang" onClick={() => chain().setHorizontalRule().run()} />
        <Sep />
        <ToolButton icon={Link2} label={s.link ? "Sửa liên kết" : "Chèn liên kết"} active={s.link || linkOpen} onClick={() => setLinkOpen((o) => !o)} />
        {s.link && <ToolButton icon={Link2Off} label="Gỡ liên kết" onClick={() => chain().extendMarkRange("link").unsetLink().run()} />}
        <Sep />
        {s.inTable ? (
          <>
            <ToolButton icon={Rows3} label="Thêm hàng bên dưới" onClick={() => chain().addRowAfter().run()} />
            <ToolButton icon={Columns3} label="Thêm cột bên phải" onClick={() => chain().addColumnAfter().run()} />
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => chain().deleteRow().run()} className="h-8 shrink-0 rounded-md px-2 text-[12px] text-hub-ink/70 hover:bg-hub-ink/[0.06]">
              Xoá hàng
            </button>
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => chain().deleteColumn().run()} className="h-8 shrink-0 rounded-md px-2 text-[12px] text-hub-ink/70 hover:bg-hub-ink/[0.06]">
              Xoá cột
            </button>
            <ToolButton icon={Trash2} label="Xoá bảng" onClick={() => chain().deleteTable().run()} />
          </>
        ) : (
          <ToolButton icon={TableIcon} label="Chèn bảng (3 × 3, có hàng tiêu đề)" onClick={() => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()} />
        )}
        <Sep />
        <ToolButton icon={RemoveFormatting} label="Xoá định dạng" onClick={() => chain().unsetAllMarks().clearNodes().run()} />
        <ToolButton icon={Undo2} label="Hoàn tác (Ctrl+Z)" disabled={!s.canUndo} onClick={() => chain().undo().run()} />
        <ToolButton icon={Redo2} label="Làm lại (Ctrl+Shift+Z)" disabled={!s.canRedo} onClick={() => chain().redo().run()} />
      </div>
      {linkOpen && <LinkForm editor={editor} initial={s.linkHref} onDone={() => setLinkOpen(false)} />}
    </div>
  );
}

/** Inline link form (instead of window.prompt): validates the scheme before applying. */
function LinkForm({ editor, initial, onDone }: { editor: Editor; initial: string; onDone: () => void }) {
  const inputId = useId();
  const [href, setHref] = useState(initial);
  const [error, setError] = useState("");

  const apply = () => {
    const raw = href.trim();
    if (!raw) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      onDone();
      return;
    }
    // bare domains / phone numbers get a scheme; anything else must use an allowed scheme
    const value = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : /^\+?[\d\s.-]{6,}$/.test(raw) ? `tel:${raw.replace(/[^\d+]/g, "")}` : `https://${raw}`;
    const scheme = value.split(":")[0].toLowerCase();
    if (!(RICH_LINK_SCHEMES as readonly string[]).includes(scheme)) {
      setError("Chỉ nhận liên kết http(s), email (mailto:) hoặc số điện thoại (tel:)");
      return;
    }
    const chain = editor.chain().focus().extendMarkRange("link");
    if (editor.state.selection.empty && !editor.isActive("link")) {
      // nothing selected: insert the address itself as the link text
      chain.insertContent({ type: "text", text: raw, marks: [{ type: "link", attrs: { href: value } }] }).run();
    } else {
      chain.setLink({ href: value }).run();
    }
    onDone();
  };

  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-hub-line px-3 py-2">
      <label htmlFor={inputId} className="text-[12px] font-medium text-hub-ink/60">
        Liên kết
      </label>
      <input
        id={inputId}
        autoFocus
        value={href}
        placeholder="https://… , email hoặc số điện thoại"
        onChange={(e) => {
          setHref(e.target.value);
          setError("");
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            apply();
          }
          if (e.key === "Escape") onDone();
        }}
        aria-invalid={!!error || undefined}
        className="h-8 min-w-0 flex-1 rounded-md border border-hub-line bg-white px-2 text-[13px] outline-none focus:border-hub-blue"
      />
      <button type="button" onClick={apply} className="h-8 rounded-md bg-hub-blue px-3 text-[12px] font-medium text-white hover:bg-hub-blue-hover">
        Áp dụng
      </button>
      <button type="button" onClick={onDone} className="h-8 rounded-md px-2 text-[12px] text-hub-ink/60 hover:bg-hub-ink/[0.06]">
        Huỷ
      </button>
      {error && <p className="w-full text-[12px] text-[#d1242f]">{error}</p>}
    </div>
  );
}

function Footer({ editor }: { editor: Editor }) {
  const words = useEditorState({ editor, selector: ({ editor: e }) => e.storage.characterCount.words() as number });
  return (
    <div className="flex items-center justify-between gap-3 border-t border-hub-line bg-hub-canvas/60 px-3 py-1.5 text-[12px] text-hub-ink/45">
      <span>Mẹo: chọn chữ rồi bấm nút định dạng · Ctrl+B / I / U</span>
      <span className="tabular-nums">{words} từ</span>
    </div>
  );
}

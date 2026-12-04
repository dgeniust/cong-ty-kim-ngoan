"use client";

import { useEffect, useId, useRef, useState } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { TableKit } from "@tiptap/extension-table";
import { CharacterCount, Placeholder } from "@tiptap/extensions";
import Image from "@tiptap/extension-image";
import TextAlign from "@tiptap/extension-text-align";
import Highlight from "@tiptap/extension-highlight";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import Youtube from "@tiptap/extension-youtube";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Highlighter,
  ImagePlus,
  Subscript as SubscriptIcon,
  Superscript as SuperscriptIcon,
  Clapperboard as YoutubeIcon,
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
import { ARTICLE_HEADING_LEVELS, IMAGE_SIZES, IMAGE_SRC, RICH_HEADING_LEVELS, RICH_LINK_SCHEMES, VIDEO_EMBED, isRichTextEmpty, toRichHtml, type RichProfile } from "@/lib/rich-text/format";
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
 * `profile="article"` (news) adds: section headings (H2), text alignment, highlight, sub/superscript (K₂O, m²),
 * images by link (alt text + small / medium / full width) and YouTube videos – the same extra vocabulary the
 * "article" sanitizer accepts (lib/rich-text/sanitize.*.ts).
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
  profile = "product",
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
  profile?: RichProfile;
}) {
  const article = profile === "article";
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const editor = useEditor({
    immediatelyRender: false,
    shouldRerenderOnTransaction: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: article ? [...ARTICLE_HEADING_LEVELS] : [...RICH_HEADING_LEVELS] },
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
      ...(article
        ? [
            ArticleImage.configure({ inline: false, allowBase64: false }),
            TextAlign.configure({ types: ["heading", "paragraph"], alignments: ["left", "center", "right", "justify"] }),
            Highlight,
            Subscript,
            Superscript,
            Youtube.configure({ nocookie: true, controls: true, modestBranding: true, width: 640, height: 360 }),
          ]
        : []),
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
      {editor ? <Toolbar editor={editor} article={article} /> : <div className="h-11 border-b border-hub-line bg-hub-canvas/60" aria-hidden />}
      <div className="max-h-[70vh] overflow-y-auto text-hub-ink [&_.ProseMirror_p.is-editor-empty:first-child]:before:pointer-events-none [&_.ProseMirror_p.is-editor-empty:first-child]:before:float-left [&_.ProseMirror_p.is-editor-empty:first-child]:before:h-0 [&_.ProseMirror_p.is-editor-empty:first-child]:before:text-hub-ink/35 [&_.ProseMirror_p.is-editor-empty:first-child]:before:content-[attr(data-placeholder)] [&_.selectedCell]:bg-hub-blue-tint">
        {editor ? <EditorContent editor={editor} /> : <div style={{ minHeight }} className="px-4 py-3 text-hub-ink/35">Đang tải trình soạn thảo…</div>}
      </div>
      {editor && <Footer editor={editor} />}
    </div>
  );
}

/* ------------------------------------------------------------------ article image (data-size) */

/** Image node with a stored display width: `data-size` = small | medium | full (styled by `.rich-text img`). */
const ArticleImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      "data-size": {
        default: "full",
        parseHTML: (el: HTMLElement) => el.getAttribute("data-size") || "full",
        renderHTML: (attrs: Record<string, unknown>) => ({ "data-size": attrs["data-size"] }),
      },
    };
  },
});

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

type BlockKind = "p" | "h2" | "h3" | "h4";

function Toolbar({ editor, article }: { editor: Editor; article: boolean }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      block: (e.isActive("heading", { level: 2 }) ? "h2" : e.isActive("heading", { level: 3 }) ? "h3" : e.isActive("heading", { level: 4 }) ? "h4" : "p") as BlockKind,
      align: (["center", "right", "justify"].find((a) => e.isActive({ textAlign: a })) ?? "left") as "left" | "center" | "right" | "justify",
      highlight: e.isActive("highlight"),
      sub: e.isActive("subscript"),
      sup: e.isActive("superscript"),
      image: e.isActive("image"),
      imageSize: (e.getAttributes("image")["data-size"] as string | undefined) ?? "full",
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
  const [panel, setPanel] = useState<"image" | "video" | null>(null);
  const chain = () => editor.chain().focus();

  const setBlock = (kind: BlockKind) => {
    if (kind === "p") chain().setParagraph().run();
    else chain().setHeading({ level: kind === "h2" ? 2 : kind === "h3" ? 3 : 4 }).run();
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
          {article && <option value="h2">Tiêu đề mục</option>}
          <option value="h3">{article ? "Tiêu đề phụ" : "Tiêu đề"}</option>
          <option value="h4">Tiêu đề nhỏ</option>
        </select>
        <ToolButton icon={Bold} label="In đậm (Ctrl+B)" active={s.bold} onClick={() => chain().toggleBold().run()} />
        <ToolButton icon={Italic} label="In nghiêng (Ctrl+I)" active={s.italic} onClick={() => chain().toggleItalic().run()} />
        <ToolButton icon={Underline} label="Gạch chân (Ctrl+U)" active={s.underline} onClick={() => chain().toggleUnderline().run()} />
        <ToolButton icon={Strikethrough} label="Gạch ngang" active={s.strike} onClick={() => chain().toggleStrike().run()} />
        {article && (
          <>
            <ToolButton icon={Highlighter} label="Tô nổi bật" active={s.highlight} onClick={() => chain().toggleHighlight().run()} />
            <ToolButton icon={SubscriptIcon} label="Chỉ số dưới (K₂O)" active={s.sub} onClick={() => chain().toggleSubscript().run()} />
            <ToolButton icon={SuperscriptIcon} label="Chỉ số trên (m²)" active={s.sup} onClick={() => chain().toggleSuperscript().run()} />
            <Sep />
            <ToolButton icon={AlignLeft} label="Căn trái" active={s.align === "left"} onClick={() => chain().setTextAlign("left").run()} />
            <ToolButton icon={AlignCenter} label="Căn giữa" active={s.align === "center"} onClick={() => chain().setTextAlign("center").run()} />
            <ToolButton icon={AlignRight} label="Căn phải" active={s.align === "right"} onClick={() => chain().setTextAlign("right").run()} />
            <ToolButton icon={AlignJustify} label="Căn đều hai bên" active={s.align === "justify"} onClick={() => chain().setTextAlign("justify").run()} />
          </>
        )}
        <Sep />
        <ToolButton icon={List} label="Danh sách chấm" active={s.bullet} onClick={() => chain().toggleBulletList().run()} />
        <ToolButton icon={ListOrdered} label="Danh sách số" active={s.ordered} onClick={() => chain().toggleOrderedList().run()} />
        <ToolButton icon={Quote} label="Trích dẫn / lưu ý" active={s.quote} onClick={() => chain().toggleBlockquote().run()} />
        <ToolButton icon={Minus} label="Đường kẻ ngang" onClick={() => chain().setHorizontalRule().run()} />
        <Sep />
        {article && (
          <>
            <ToolButton icon={ImagePlus} label="Chèn ảnh" active={panel === "image"} onClick={() => setPanel((p) => (p === "image" ? null : "image"))} />
            <ToolButton icon={YoutubeIcon} label="Chèn video YouTube" active={panel === "video"} onClick={() => setPanel((p) => (p === "video" ? null : "video"))} />
          </>
        )}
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
      {article && s.image && (
        <div role="group" aria-label="Kích thước ảnh" className="flex flex-wrap items-center gap-1 border-t border-hub-line px-3 py-1.5 text-[12px]">
          <span className="mr-1 font-medium text-hub-ink/60">Ảnh đang chọn:</span>
          {IMAGE_SIZES.map((size) => (
            <button
              key={size}
              type="button"
              aria-pressed={s.imageSize === size}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => chain().updateAttributes("image", { "data-size": size }).run()}
              className={cn("h-7 rounded-md px-2", s.imageSize === size ? "bg-hub-blue-tint text-hub-blue" : "text-hub-ink/70 hover:bg-hub-ink/[0.06]")}
            >
              {SIZE_LABEL[size]}
            </button>
          ))}
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => chain().deleteSelection().run()} className="ml-auto h-7 rounded-md px-2 text-[#d1242f] hover:bg-[#d1242f]/10">
            Xoá ảnh
          </button>
        </div>
      )}
      {panel === "image" && <ImageForm editor={editor} onDone={() => setPanel(null)} />}
      {panel === "video" && <VideoForm editor={editor} onDone={() => setPanel(null)} />}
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

const SIZE_LABEL: Record<(typeof IMAGE_SIZES)[number], string> = { small: "Nhỏ", medium: "Vừa", full: "Rộng hết khung" };
const FIELD = "h-8 min-w-0 rounded-md border border-hub-line bg-white px-2 text-[13px] outline-none focus:border-hub-blue";

/**
 * Insert an image by link. The backend has no general upload API yet, so the image must already be online:
 * an https:// link (e.g. copied from the website, the bucket, a CDN) or a file of this website (`/…`).
 * The alt text describes the image for screen readers and Google; the caption is shown under it.
 */
function ImageForm({ editor, onDone }: { editor: Editor; onDone: () => void }) {
  const id = useId();
  const [src, setSrc] = useState("");
  const [alt, setAlt] = useState("");
  const [caption, setCaption] = useState("");
  const [size, setSize] = useState<(typeof IMAGE_SIZES)[number]>("full");
  const [error, setError] = useState("");
  const apply = () => {
    const url = src.trim();
    if (!IMAGE_SRC.test(url)) {
      setError("Dán link ảnh bắt đầu bằng https:// (hoặc đường dẫn ảnh trên website bắt đầu bằng /)");
      return;
    }
    // one insert: inserting the caption separately would replace the (selected) image just inserted
    const nodes: Record<string, unknown>[] = [{ type: "image", attrs: { src: url, alt: alt.trim() || caption.trim(), title: caption.trim() || null, "data-size": size } }];
    if (caption.trim()) nodes.push({ type: "paragraph", attrs: { textAlign: "center" }, content: [{ type: "text", text: caption.trim(), marks: [{ type: "italic" }] }] });
    editor.chain().focus().insertContent(nodes).run();
    onDone();
  };
  return (
    <div className="grid gap-2 border-t border-hub-line px-3 py-2 sm:grid-cols-2">
      <label htmlFor={`${id}-src`} className="sr-only">Link ảnh</label>
      <input id={`${id}-src`} autoFocus value={src} onChange={(e) => { setSrc(e.target.value); setError(""); }} placeholder="Link ảnh: https://… hoặc /images/…" className={cn(FIELD, "sm:col-span-2")} aria-invalid={!!error || undefined} />
      <label htmlFor={`${id}-alt`} className="sr-only">Mô tả ảnh</label>
      <input id={`${id}-alt`} value={alt} onChange={(e) => setAlt(e.target.value)} placeholder="Mô tả ảnh (cho Google & người khiếm thị)" className={FIELD} />
      <label htmlFor={`${id}-cap`} className="sr-only">Chú thích</label>
      <input id={`${id}-cap`} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Chú thích dưới ảnh (tuỳ chọn)" className={FIELD} />
      <div className="flex flex-wrap items-center gap-1 sm:col-span-2">
        <span className="mr-1 text-[12px] text-hub-ink/60">Kích thước:</span>
        {IMAGE_SIZES.map((v) => (
          <button key={v} type="button" aria-pressed={size === v} onClick={() => setSize(v)} className={cn("h-7 rounded-md px-2 text-[12px]", size === v ? "bg-hub-blue-tint text-hub-blue" : "text-hub-ink/70 hover:bg-hub-ink/[0.06]")}>
            {SIZE_LABEL[v]}
          </button>
        ))}
        <span className="flex-1" />
        <button type="button" onClick={onDone} className="h-8 rounded-md px-2 text-[12px] text-hub-ink/60 hover:bg-hub-ink/[0.06]">Huỷ</button>
        <button type="button" onClick={apply} className="h-8 rounded-md bg-hub-blue px-3 text-[12px] font-medium text-white hover:bg-hub-blue-hover">Chèn ảnh</button>
      </div>
      {src && IMAGE_SRC.test(src.trim()) && (
        // eslint-disable-next-line @next/next/no-img-element -- preview of an arbitrary link typed by the admin
        <img src={src.trim()} alt="" className="max-h-32 w-auto rounded-md border border-hub-line object-contain sm:col-span-2" />
      )}
      {error && <p className="text-[12px] text-[#d1242f] sm:col-span-2">{error}</p>}
      <p className="text-[11px] text-hub-ink/45 sm:col-span-2">Ảnh cần có sẵn trên mạng (link https) – backend chưa có API tải ảnh lên dùng chung cho nội dung bài viết.</p>
    </div>
  );
}

/** YouTube video: accepts watch / share / shorts / embed links and turns them into a privacy-friendly embed. */
function VideoForm({ editor, onDone }: { editor: Editor; onDone: () => void }) {
  const id = useId();
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const apply = () => {
    const m = url.trim().match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/);
    if (!m) {
      setError("Dán link YouTube (vd https://www.youtube.com/watch?v=… hoặc https://youtu.be/…)");
      return;
    }
    const ok = editor.chain().focus().setYoutubeVideo({ src: `https://www.youtube.com/watch?v=${m[1]}` }).run();
    if (!ok || !VIDEO_EMBED.test(`https://www.youtube-nocookie.com/embed/${m[1]}`)) {
      setError("Không chèn được video này");
      return;
    }
    onDone();
  };
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-hub-line px-3 py-2">
      <label htmlFor={id} className="text-[12px] font-medium text-hub-ink/60">Video YouTube</label>
      <input id={id} autoFocus value={url} onChange={(e) => { setUrl(e.target.value); setError(""); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); apply(); } if (e.key === "Escape") onDone(); }} placeholder="https://www.youtube.com/watch?v=…" className={cn(FIELD, "flex-1")} aria-invalid={!!error || undefined} />
      <button type="button" onClick={apply} className="h-8 rounded-md bg-hub-blue px-3 text-[12px] font-medium text-white hover:bg-hub-blue-hover">Chèn video</button>
      <button type="button" onClick={onDone} className="h-8 rounded-md px-2 text-[12px] text-hub-ink/60 hover:bg-hub-ink/[0.06]">Huỷ</button>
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

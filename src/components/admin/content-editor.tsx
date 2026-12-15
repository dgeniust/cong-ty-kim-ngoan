"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { ExternalLink, Image as ImageIcon, Info, LayoutTemplate, Leaf, Loader2, Package, RotateCcw, Save, Sparkles, Sprout, Trees } from "lucide-react";
import { useNotify } from "@/hooks/use-notify";
import { useAdminAuth } from "@/hooks/use-admin-auth";
import { failure } from "./notify-helpers";
import type { RecordSlots } from "./common-editor/content-record";
import { resetWebContent, saveWebContent } from "@/lib/common/client";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { SiteContent } from "@/lib/content/schema";
import { Field, Grid, IconSelect, ImageField, ListEditor, Section, StringListEditor } from "./fields";
import { PHANBON_SECTIONS } from "@/constants/phanbon-sections";

const EMPTY_HINT = "Để trống = giữ chữ đang hiện trên trang (chữ mờ trong ô)";

export function ContentEditor({ initial, notice, history }: { initial: SiteContent } & RecordSlots) {
  const { username: user } = useAdminAuth();
  const [content, setContent] = useState(initial);
  const [saved, setSaved] = useState(JSON.stringify(initial));
  const [pending, startTransition] = useTransition();
  const n = useNotify({ record: true });
  const dirty = JSON.stringify(content) !== saved;

  const set = <K extends keyof SiteContent>(key: K, value: SiteContent[K]) => setContent((c) => ({ ...c, [key]: value }));
  const patch = <K extends keyof SiteContent>(key: K, p: Partial<SiteContent[K]>) =>
    setContent((c) => ({ ...c, [key]: { ...(c[key] as object), ...p } }));

  function save() {
    startTransition(async () => {
      const res = await n.promise(saveWebContent("web.phanbon.content", content), {
        loading: "Đang lưu nội dung trang phân bón…",
        success: { title: "Đã lưu nội dung trang phân bón", description: "Trang /phanbon đã được cập nhật.", link: { label: "Xem trang", href: "/phanbon", external: true } },
        error: failure("Chưa lưu được nội dung"),
      });
      if (res?.ok) setSaved(JSON.stringify(content));
    });
  }

  function reset() {
    if (!confirm("Khôi phục toàn bộ nội dung mặc định? Thao tác này không thể hoàn tác.")) return;
    startTransition(async () => {
      const res = await n.promise(resetWebContent("web.phanbon.content"), {
        loading: "Đang khôi phục nội dung mặc định…",
        success: { title: "Đã khôi phục nội dung mặc định", description: "Trang sẽ tải lại để hiện nội dung mới." },
        error: failure("Không khôi phục được nội dung"),
      });
      if (res?.ok) setTimeout(() => window.location.reload(), 1200);
    });
  }

  const { site, hero, crops, about, footer, stories } = content;
  const sections = content.sections;
  /** edit one field of one page section (`sections.<block>.<field>`) */
  const setSection =
    <B extends keyof SiteContent["sections"]>(block: B, field: keyof SiteContent["sections"][B]) =>
    (v: string) =>
      setContent((c) => ({ ...c, sections: { ...c.sections, [block]: { ...c.sections[block], [field]: v } } }));
  /** title + highlight + lead of a section heading, placeholders = the text the page shows today */
  const headingFields = (block: "crops" | "doctor" | "products" | "news") => (
    <div className="space-y-4">
      <Grid>
        <Field label="Tiêu đề" value={sections[block].title} placeholder={PHANBON_SECTIONS[block].title} onChange={setSection(block, "title")} />
        <Field label="Chữ nổi bật (màu xanh, sau tiêu đề)" value={sections[block].highlight} placeholder={PHANBON_SECTIONS[block].highlight || "(không có)"} onChange={setSection(block, "highlight")} />
      </Grid>
      <Field label="Mô tả" multiline value={sections[block].lead} placeholder={PHANBON_SECTIONS[block].lead || "(không có)"} onChange={setSection(block, "lead")} hint={EMPTY_HINT} />
    </div>
  );

  return (
    <>
      <header className="sticky top-12 z-20 border-b border-hub-line bg-hub-paper/95 backdrop-blur lg:top-0">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-2">
            <Leaf className="size-6 fill-brand-400 text-brand-600" />
            <div className="leading-tight">
              <h1 className="font-semibold text-hub-ink">Nội dung trang phân bón</h1>
              <p className="text-xs text-muted-foreground">
                {user} · <span className="font-semibold text-brand-600">ADMIN</span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {dirty && <span className="hidden text-xs text-amber-600 sm:inline">● Chưa lưu</span>}
            <Button variant="ghost" size="sm" asChild data-tour="content-preview">
              <a href="/phanbon" target="_blank">
                <ExternalLink /> <span className="hidden sm:inline">Xem trang</span>
              </a>
            </Button>
            <Button size="sm" data-tour="content-save" onClick={save} disabled={pending || !dirty}>
              {pending ? <Loader2 className="animate-spin" /> : <Save />} Lưu
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        {notice}
        <Tabs defaultValue="site">
          <TabsList data-tour="content-tabs">
            <TabsTrigger value="site"><Info /> Thông tin chung</TabsTrigger>
            <TabsTrigger value="hero"><ImageIcon /> Đầu trang</TabsTrigger>
            <TabsTrigger value="features"><Sparkles /> Ưu điểm</TabsTrigger>
            <TabsTrigger value="products"><Package /> Tiêu đề các khối</TabsTrigger>
            <TabsTrigger value="crops"><Sprout /> Cây trồng</TabsTrigger>
            <TabsTrigger value="stories"><Trees /> Vườn thật</TabsTrigger>
            <TabsTrigger value="about"><Leaf /> Về chúng tôi</TabsTrigger>
            <TabsTrigger value="footer"><LayoutTemplate /> Liên hệ & Footer</TabsTrigger>
          </TabsList>

          {/* ---------- Site ---------- */}
          <TabsContent value="site" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-hub-line bg-hub-blue-tint/60 px-5 py-4 text-sm text-hub-ink">
              <p className="max-w-xl leading-relaxed">
                Tên công ty, số điện thoại, email, địa chỉ, Facebook và SEO của trang phân bón được quản lý tập trung ở <strong>Thông tin chung</strong> – sửa một lần, cập nhật cho cả 3 chuyên trang.
              </p>
              <Link href="/admin/thong-tin-chung" className="inline-flex h-9 items-center rounded-lg bg-hub-blue px-3.5 font-medium text-white hover:bg-hub-blue-hover">
                Mở Thông tin chung
              </Link>
            </div>
            <Section title="Logo" description="Hiển thị ở header và footer trang phân bón.">
              <ImageField label="Logo (để trống = logo hoa sen Kim Ngoan)" value={site.logo} onChange={(v) => patch("site", { logo: v })} />
            </Section>
            <Section title="Menu điều hướng" description="Href dạng #san-pham để cuộn tới section, hoặc URL đầy đủ.">
              <ListEditor
                items={content.nav}
                onChange={(v) => set("nav", v)}
                create={() => ({ label: "Mục mới", href: "#" })}
                itemLabel={(n) => n.label}
                addLabel="Thêm mục menu"
                renderItem={(n, u) => (
                  <Grid>
                    <Field label="Nhãn" value={n.label} onChange={(v) => u({ label: v })} />
                    <Field label="Liên kết" value={n.href} onChange={(v) => u({ href: v })} />
                  </Grid>
                )}
              />
            </Section>
          </TabsContent>

          {/* ---------- Hero ---------- */}
          <TabsContent value="hero" className="space-y-4">
            <Section title="Chữ trên video đầu trang" description="Tiêu đề chính (H1), mô tả và nút “xem sản phẩm” trên video. Video và ảnh sửa ở Nội dung website → “Ảnh & video trang Phân bón”.">
              <div className="space-y-4">
                <Grid>
                  <Field label="Tiêu đề (chữ trắng)" value={sections.hero.title} placeholder={PHANBON_SECTIONS.hero.title} onChange={setSection("hero", "title")} />
                  <Field label="Chữ nổi bật (màu vàng, sau tiêu đề)" value={sections.hero.highlight} placeholder={PHANBON_SECTIONS.hero.highlight} onChange={setSection("hero", "highlight")} />
                </Grid>
                <Field label="Mô tả" multiline value={sections.hero.description} placeholder={PHANBON_SECTIONS.hero.description} onChange={setSection("hero", "description")} />
                <Grid>
                  <Field label="Nút – nhãn" value={sections.hero.ctaLabel} placeholder={PHANBON_SECTIONS.hero.ctaLabel} onChange={setSection("hero", "ctaLabel")} />
                  <Field label="Nút – liên kết" value={sections.hero.ctaHref} placeholder={PHANBON_SECTIONS.hero.ctaHref} onChange={setSection("hero", "ctaHref")} hint={EMPTY_HINT} />
                </Grid>
              </div>
            </Section>
            {/* the old slide banner (hero.slides, autoplay) is no longer shown on the site since the video hero –
                its fields were removed here so the admin only edits what the page shows (data kept in the backend) */}
          </TabsContent>

          {/* ---------- Features ---------- */}
          <TabsContent value="features">
            <Section title="Bốn cam kết" description="Hiện ở dải dưới cùng của video đầu trang (4 mục đầu).">
              <ListEditor
                items={content.features}
                onChange={(v) => set("features", v)}
                create={() => ({ icon: "Leaf", title: "Ưu điểm mới", description: "" })}
                itemLabel={(f) => f.title}
                renderItem={(f, u) => (
                  <Grid cols={3}>
                    <IconSelect value={f.icon} onChange={(v) => u({ icon: v })} />
                    <Field label="Tiêu đề" value={f.title} onChange={(v) => u({ title: v })} />
                    <Field label="Mô tả" value={f.description} onChange={(v) => u({ description: v })} />
                  </Grid>
                )}
              />
            </Section>
          </TabsContent>

          {/* ---------- Products ---------- */}
          <TabsContent value="products" className="space-y-4">
            <Section title="03 · Sản phẩm" description="Tiêu đề khối sản phẩm trên trang chủ phân bón.">
              <p className="mb-4 rounded-lg bg-hub-sky-soft px-3 py-2 text-[13px] text-[#0b5394]">
                Nhóm sản phẩm (ở video đầu trang và khối 03) lấy <b>tự động từ Admin → Danh mục</b>; thẻ sản phẩm lấy từ Admin → Sản phẩm.
              </p>
              {headingFields("products")}
            </Section>
            <Section title="02 · Bác sĩ cây trồng" description="Tiêu đề khối; vùng, triệu chứng và cách xử lý sửa ở Nội dung website → “Bác sĩ cây trồng”.">
              {headingFields("doctor")}
            </Section>
            <Section title="07 · Kiến thức canh tác" description="Tiêu đề khối tin tức cuối trang chủ phân bón.">
              {headingFields("news")}
            </Section>
          </TabsContent>

          {/* ---------- Crops ---------- */}
          <TabsContent value="crops">
            <Section title="01 · Theo cây trồng" description="Tiêu đề khối và các cây (4 cây đầu hiện ở cột trái, tất cả cây ở khung ảnh bên phải).">
              {headingFields("crops")}
              <div className="h-4" />
              <ListEditor
                items={crops.items}
                onChange={(v) => patch("crops", { items: v })}
                create={() => ({ name: "Cây mới", description: "", image: "" })}
                itemLabel={(c) => c.name}
                addLabel="Thêm cây trồng"
                renderItem={(c, u) => (
                  <Grid>
                    <div className="space-y-4">
                      <Field label="Tên" value={c.name} onChange={(v) => u({ name: v })} />
                      <Field label="Mô tả ngắn" value={c.description} onChange={(v) => u({ description: v })} />
                    </div>
                    <ImageField label="Ảnh" value={c.image} onChange={(v) => u({ image: v })} />
                  </Grid>
                )}
              />
            </Section>
          </TabsContent>

          {/* ---------- Stories ---------- */}
          <TabsContent value="stories" className="space-y-4">
            <div className="rounded-xl border border-hub-line bg-hub-marigold-soft px-5 py-4 text-sm text-hub-ink">
              Chỉ đăng câu chuyện <strong>thật</strong>: ảnh chụp tại vườn, kết quả do chủ vườn cung cấp và đã được họ đồng ý đăng. Chưa có câu chuyện nào thì trang hiện khối mời bà con gửi câu chuyện.
            </div>
            <Section title="Vườn thật, người thật" description="Khối 04 trên trang chủ phân bón. Câu chuyện đầu tiên hiện lớn nhất.">
              <Grid>
                <Field label="Tiêu đề khối" value={stories.title} onChange={(v) => patch("stories", { title: v })} />
                <Field label="Mô tả" value={stories.subtitle} onChange={(v) => patch("stories", { subtitle: v })} />
              </Grid>
              <ListEditor
                items={stories.items}
                onChange={(v) => patch("stories", { items: v })}
                create={() => ({ name: "", place: "", crop: "", area: "", quote: "", result: "", image: "", products: [] })}
                itemLabel={(x) => x.name || "Câu chuyện mới"}
                addLabel="Thêm câu chuyện"
                renderItem={(x, u) => (
                  <div className="space-y-4">
                    <Grid>
                      <div className="space-y-4">
                        <Field label="Tên chủ vườn" value={x.name} onChange={(v) => u({ name: v })} placeholder="VD: Chú Năm Hùng" />
                        <Field label="Xã / huyện" value={x.place} onChange={(v) => u({ place: v })} placeholder="VD: Minh Hưng, Chơn Thành" />
                        <Grid>
                          <Field label="Cây trồng" value={x.crop} onChange={(v) => u({ crop: v })} placeholder="VD: Sầu riêng" />
                          <Field label="Quy mô" value={x.area} onChange={(v) => u({ area: v })} placeholder="VD: 2 ha · 300 cây" />
                        </Grid>
                      </div>
                      <ImageField label="Ảnh vườn (ảnh thật)" value={x.image} onChange={(v) => u({ image: v })} />
                    </Grid>
                    <Field label="Câu nói của chủ vườn" multiline value={x.quote} onChange={(v) => u({ quote: v })} />
                    <Field label="Kết quả mùa vụ" value={x.result} onChange={(v) => u({ result: v })} hint="Số liệu do chủ vườn cung cấp, VD: “Năng suất tăng từ 2,1 lên 2,8 tấn/ha”" />
                    <StringListEditor label="Phân, thuốc đã dùng" items={x.products} onChange={(v) => u({ products: v })} />
                  </div>
                )}
              />
            </Section>
          </TabsContent>

          {/* ---------- About ---------- */}
          <TabsContent value="about" className="space-y-4">
            <Section title="Về chúng tôi">
              <Grid>
                <Field label="Tiêu đề" value={about.title} onChange={(v) => patch("about", { title: v })} />
                <Field label="Câu chữ viết tay trên ảnh" multiline value={about.quote} onChange={(v) => patch("about", { quote: v })} />
                <Field label="Nút – nhãn" value={about.ctaLabel} onChange={(v) => patch("about", { ctaLabel: v })} />
                <Field label="Nút – liên kết" value={about.ctaHref} onChange={(v) => patch("about", { ctaHref: v })} />
              </Grid>
              <ImageField label="Ảnh" value={about.image} onChange={(v) => patch("about", { image: v })} />
              <StringListEditor label="Đoạn văn" multiline items={about.paragraphs} onChange={(v) => patch("about", { paragraphs: v })} />
            </Section>
            <Section title="Số liệu" description="Hiện trong khối Về chúng tôi (tối đa 3 số). Nên dùng số thật, ngắn gọn.">
              <ListEditor
                items={hero.stats}
                onChange={(v) => patch("hero", { stats: v })}
                create={() => ({ value: "100+", label: "Mô tả" })}
                itemLabel={(st) => `${st.value} ${st.label}`}
                addLabel="Thêm số liệu"
                renderItem={(st, u) => (
                  <Grid>
                    <Field label="Con số" value={st.value} onChange={(v) => u({ value: v })} />
                    <Field label="Mô tả" value={st.label} onChange={(v) => u({ label: v })} />
                  </Grid>
                )}
              />
            </Section>
            {/* "Điểm nổi bật" (about.highlights) is not shown on the page any more – removed from the form */}
          </TabsContent>

          {/* ---------- Contact & Footer ---------- */}
          <TabsContent value="footer" className="space-y-4">
            {/* "Dải liên hệ" (contact.*) is not shown on the page any more – removed from the form */}
            <Section title="Footer">
              <Grid cols={3}>
                <Field label="Slogan dòng 1" value={footer.sloganLine1} onChange={(v) => patch("footer", { sloganLine1: v })} />
                <Field label="Slogan dòng 2" value={footer.sloganLine2} onChange={(v) => patch("footer", { sloganLine2: v })} />
                <Field label="Bản quyền" value={footer.copyright} onChange={(v) => patch("footer", { copyright: v })} />
              </Grid>
              <ListEditor
                items={footer.links}
                onChange={(v) => patch("footer", { links: v })}
                create={() => ({ label: "Liên kết", href: "#" })}
                itemLabel={(l) => l.label}
                addLabel="Thêm liên kết"
                renderItem={(l, u) => (
                  <Grid>
                    <Field label="Nhãn" value={l.label} onChange={(v) => u({ label: v })} />
                    <Field label="Liên kết" value={l.href} onChange={(v) => u({ href: v })} />
                  </Grid>
                )}
              />
            </Section>
            <div className="flex justify-end">
              <Button variant="outline" onClick={reset} disabled={pending} className="text-destructive">
                <RotateCcw /> Khôi phục nội dung mặc định
              </Button>
            </div>
          </TabsContent>
        </Tabs>
        {history}
      </main>
    </>
  );
}

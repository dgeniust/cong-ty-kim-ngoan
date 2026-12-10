import { notFound } from "next/navigation";
import { CatalogContentForm } from "@/components/admin/catalog-content-form";
import { RecordHistory, RecordNotice } from "@/components/admin/common-editor/content-record";
import { ContentUnreachable } from "@/components/admin/common-editor/content-state";
import { getWebContentRecord } from "@/lib/common/server";
import type { CatalogContent } from "@/types/catalog";

export const dynamic = "force-dynamic";

/** Tyre / steel home copy – common key "web.lopxe.content" / "web.satthep.content", read fresh (no cache). */
export default async function CatalogContentPage({ params }: { params: Promise<{ site: string }> }) {
  const { site } = await params;
  if (site !== "lopxe" && site !== "satthep") notFound();
  const key = site === "lopxe" ? "web.lopxe.content" : "web.satthep.content";
  const r = await getWebContentRecord(key);
  if (!r.reachable) return <ContentUnreachable title={site === "lopxe" ? "Nội dung Lốp xe" : "Nội dung Sắt thép"} what="nội dung chuyên trang" />;
  return (
    <CatalogContentForm
      key={`${site}@${r.version ?? 0}`}
      site={site}
      initial={r.value as CatalogContent}
      notice={<RecordNotice state={r.state} version={r.version} updatedAt={r.updatedAt} updatedBy={r.updatedBy} />}
      history={<RecordHistory k={key} version={r.version} />}
    />
  );
}

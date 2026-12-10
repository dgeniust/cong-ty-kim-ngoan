import { RecordHistory, RecordNotice } from "@/components/admin/common-editor/content-record";
import { ContentUnreachable } from "@/components/admin/common-editor/content-state";
import { ContentEditor } from "@/components/admin/content-editor";
import { getWebContentRecord } from "@/lib/common/server";

export const dynamic = "force-dynamic";

/** Fertilizer site content – common key "web.phanbon.content", read fresh (no cache). Locked when the backend cannot be read. */
export default async function AdminPage() {
  const r = await getWebContentRecord("web.phanbon.content");
  if (!r.reachable) return <ContentUnreachable title="Nội dung trang phân bón" what="nội dung trang phân bón" />;
  return (
    <ContentEditor
      key={r.version ?? 0}
      initial={r.value}
      notice={<RecordNotice state={r.state} version={r.version} updatedAt={r.updatedAt} updatedBy={r.updatedBy} />}
      history={<RecordHistory k="web.phanbon.content" version={r.version} />}
    />
  );
}

import { RecordHistory, RecordNotice } from "@/components/admin/common-editor/content-record";
import { ContentUnreachable } from "@/components/admin/common-editor/content-state";
import { SettingsForm } from "@/components/admin/settings-form";
import { getWebContentRecord } from "@/lib/common/server";

export const dynamic = "force-dynamic";

/** Company & sector info – common key "web.settings", read fresh (no cache). Locked when the backend cannot be read. */
export default async function SettingsPage() {
  const r = await getWebContentRecord("web.settings");
  if (!r.reachable) return <ContentUnreachable title="Thông tin chung" what="thông tin chung" />;
  return (
    <SettingsForm
      key={r.version ?? 0}
      initial={r.value}
      notice={<RecordNotice state={r.state} version={r.version} updatedAt={r.updatedAt} updatedBy={r.updatedBy} />}
      history={<RecordHistory k="web.settings" version={r.version} />}
    />
  );
}

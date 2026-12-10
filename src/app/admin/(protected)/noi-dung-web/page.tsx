import { WebContentManager, type EditorRecord } from "@/components/admin/common-editor/web-content-manager";
import { isWebContentKey, WEB_CONTENT, WEB_CONTENT_KEYS, type WebContentKey } from "@/lib/common/registry";
import { getWebContentRecord, getWebContentStatus } from "@/lib/common/server";

export const dynamic = "force-dynamic";

/**
 * Admin → Nội dung website: every content group stored in the backend key/value store (`/api/v1/common`).
 * Values are read fresh (no cache) so the admin always edits what is saved. `?key=web.hub.home` opens a group.
 */
export default async function WebContentPage({ searchParams }: { searchParams: Promise<{ key?: string }> }) {
  const [{ key }, status] = await Promise.all([searchParams, getWebContentStatus()]);
  const editable = WEB_CONTENT_KEYS.filter((k) => !(WEB_CONTENT[k] as { editor?: string }).editor);
  const records = await Promise.all(editable.map(async (k) => [k, await getWebContentRecord(k)] as const));
  return <WebContentManager status={status} records={Object.fromEntries(records) as Partial<Record<WebContentKey, EditorRecord>>} initialKey={key && isWebContentKey(key) ? key : undefined} />;
}

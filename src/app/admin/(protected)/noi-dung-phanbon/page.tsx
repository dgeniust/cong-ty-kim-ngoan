import { ContentEditor } from "@/components/admin/content-editor";
import { getWebContentRecord } from "@/lib/common/server";

export const dynamic = "force-dynamic";

/** Fertilizer site content – common key "web.phanbon.content", read fresh (no cache). */
export default async function AdminPage() {
  return <ContentEditor initial={(await getWebContentRecord("web.phanbon.content")).value} />;
}

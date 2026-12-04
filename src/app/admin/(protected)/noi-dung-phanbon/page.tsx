import { ContentEditor } from "@/components/admin/content-editor";
import { getRawContent } from "@/lib/content/store";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  return <ContentEditor initial={await getRawContent()} />;
}

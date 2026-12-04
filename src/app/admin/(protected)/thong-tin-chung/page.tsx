import { SettingsForm } from "@/components/admin/settings-form";
import { getWebContentRecord } from "@/lib/common/server";

export const dynamic = "force-dynamic";

/** Company & sector info – common key "web.settings", read fresh (no cache). */
export default async function SettingsPage() {
  return <SettingsForm initial={(await getWebContentRecord("web.settings")).value} />;
}

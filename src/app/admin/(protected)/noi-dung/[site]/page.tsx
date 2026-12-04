import { notFound } from "next/navigation";
import { CatalogContentForm } from "@/components/admin/catalog-content-form";
import { getWebContentRecord } from "@/lib/common/server";
import type { CatalogContent } from "@/types/catalog";

export const dynamic = "force-dynamic";

/** Tyre / steel home copy – common key "web.lopxe.content" / "web.satthep.content", read fresh (no cache). */
export default async function CatalogContentPage({ params }: { params: Promise<{ site: string }> }) {
  const { site } = await params;
  if (site !== "lopxe" && site !== "satthep") notFound();
  const { value } = await getWebContentRecord(site === "lopxe" ? "web.lopxe.content" : "web.satthep.content");
  return <CatalogContentForm key={site} site={site} initial={value as CatalogContent} />;
}

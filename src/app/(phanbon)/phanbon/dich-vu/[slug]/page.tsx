import { realImage } from "@/lib/og";
import { fitTitle, metaDescription, socialMeta } from "@/lib/seo";
import type { Metadata } from "next";
import { ArticleDetailPage } from "@/components/phanbon/catalog/article-detail-page";
import { getFertilizerArticle, getFertilizerArticles } from "@/lib/articles/server";
import { siteNameFor } from "@/lib/site-name";
import { notFound } from "next/navigation";
import { SHOW_PB_SERVICES } from "@/constants/hidden-pages";
import { prerenderParams } from "@/lib/api/prerender";

type Params = Promise<{ slug: string }>;

/** Articles published from the admin after the build still resolve (rendered on first visit, then cached). */
export const dynamicParams = true;

export function generateStaticParams() {
  return prerenderParams("fertilizer service pages", async () => {
    if (!SHOW_PB_SERVICES) return [];
    return (await getFertilizerArticles("dich-vu")).map((a) => ({ slug: a.slug }));
  });
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  if (!SHOW_PB_SERVICES) return { robots: { index: false, follow: false } };
  const a = await getFertilizerArticle("dich-vu", (await params).slug);
  if (!a) return {};
  const url = `/phanbon/dich-vu/${a.slug}`;
  return {
    title: fitTitle(a.title, "Kim Ngoan"),
    description: metaDescription([a.excerpt, "Kim Ngoan – đại lý phân bón & thuốc BVTV, tư vấn kỹ thuật cho nhà nông"]),
    ...socialMeta({
      title: a.title,
      description: a.excerpt,
      path: url,
      siteName: await siteNameFor("phanbon"),
      type: "article",
      image: realImage(a.cover) ? a.cover : undefined,
      publishedTime: a.date,
      authors: [a.author],
    }),
  };
}

export default async function Page({ params }: { params: Params }) {
  // Temporarily hidden (constants/hidden-pages.ts)
  if (!SHOW_PB_SERVICES) notFound();
  return <ArticleDetailPage section="dich-vu" slug={(await params).slug} />;
}

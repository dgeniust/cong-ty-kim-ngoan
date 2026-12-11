import { realImage } from "@/lib/og";
import { fitTitle, metaDescription, socialMeta } from "@/lib/seo";
import type { Metadata } from "next";
import { ArticleDetailPage } from "@/components/phanbon/catalog/article-detail-page";
import { getFertilizerArticle, getFertilizerArticles } from "@/lib/articles/server";
import { siteNameFor } from "@/lib/site-name";
import { prerenderParams } from "@/lib/api/prerender";

type Params = Promise<{ slug: string }>;

/** Articles published from the admin after the build still resolve (rendered on first visit, then cached). */
export const dynamicParams = true;

export function generateStaticParams() {
  return prerenderParams("fertilizer news pages", async () => {
    return (await getFertilizerArticles("tin-tuc")).map((a) => ({ slug: a.slug }));
  });
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const [a, siteName] = await Promise.all([getFertilizerArticle("tin-tuc", slug), siteNameFor("phanbon")]);
  if (!a) return {};
  const url = `/phanbon/tin-tuc/${a.slug}`;
  return {
    title: fitTitle(a.title, "Kim Ngoan"),
    description: metaDescription([a.excerpt, "Kim Ngoan – đại lý phân bón & thuốc BVTV, tư vấn kỹ thuật cho nhà nông"]),
    ...socialMeta({
      title: a.title,
      description: a.excerpt,
      path: url,
      siteName,
      type: "article",
      image: realImage(a.cover) ? a.cover : undefined,
      publishedTime: a.date,
      authors: [a.author],
    }),
  };
}

export default async function Page({ params }: { params: Params }) {
  return <ArticleDetailPage section="tin-tuc" slug={(await params).slug} />;
}

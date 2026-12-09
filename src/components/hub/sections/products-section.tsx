import { cn } from "@/lib/utils";
import { Reveal } from "@/components/shared/reveal";
import { getWebContent } from "@/lib/common/server";
import type { Spotlight } from "@/lib/hub/home";
import { EmptyNotice } from "@/components/shared/empty-notice";
import { SpotlightTabs } from "./spotlight";
import { BIZ_WRAP, Eyebrow, SECTION_BG, SectionTitle } from "@/components/hub/ui";

/** Products block: heading + the three-sector showcase (the tab logic runs in the browser). */
export async function ProductsSection({ spotlights }: { spotlights: Spotlight[] }) {
  // copy from Admin → Nội dung website → "Trang chủ" (common key "web.hub.home"), default: constants/hub-home.ts
  const { products: HUB_PRODUCTS } = await getWebContent("web.hub.home");
  return (
    <section data-garden="2" id="san-pham" aria-labelledby="san-pham-title" className={cn(SECTION_BG.mint, "scroll-mt-20 py-24 md:py-32")}>
      <div className={BIZ_WRAP}>
        <Reveal>
          <Eyebrow tone="sun">{HUB_PRODUCTS.eyebrow}</Eyebrow>
          <SectionTitle id="san-pham-title">{HUB_PRODUCTS.title}</SectionTitle>
        </Reveal>
        <Reveal className="mt-10">
          {spotlights.length ? <SpotlightTabs items={spotlights} /> : <EmptyNotice text="Chưa có nội dung khối sản phẩm." />}
        </Reveal>
      </div>
    </section>
  );
}

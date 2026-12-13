import type { Metadata } from "next";
import "./globals.css";
import { RouteSplash, type SplashBrand } from "@/components/shared/route-splash";
import { preload } from "react-dom";
import { dancingScript } from "@/lib/fonts";
import { SITE_URL } from "@/lib/site";
import { getSettings } from "@/lib/settings/server";
import { socialMeta } from "@/lib/seo";


const fontUrl = (f: string) => `/fonts/be-vietnam-pro-v1/be-vietnam-pro-${f}-normal.woff2`;
/** Body (400) and headings (600): needed for the first paint → preloaded at high priority. */
const CRITICAL_FONTS = ["vietnamese-400", "vietnamese-600", "latin-400", "latin-600"].map(fontUrl);
/**
 * 500 / 700: preloaded too, but at LOW priority. Not preloaded, the browser only finds them after the CSS and fetches
 * them at the highest priority – a 3-step chain (page → CSS → font) that delays the first paint (Lighthouse FCP
 * +0.6 s on mobile). Low priority starts them at once without taking bandwidth from the CSS and the 400/600 files.
 */
const SECONDARY_FONTS = ["vietnamese-500", "vietnamese-700", "latin-500", "latin-700"].map(fontUrl);

/** Root metadata (landing hub). Each sector site overrides title/description in its own layout. */
export async function generateMetadata(): Promise<Metadata> {
  const { COMPANY } = await getSettings();
  const TITLE = `${COMPANY.legalName} – Phân bón, lốp xe ô tô, tôn sắt thép`;
  const DESCRIPTION = `${COMPANY.legalName} kinh doanh phân bón & thuốc BVTV, lốp xe ô tô và tôn – sắt thép tại ${COMPANY.area}. Hàng chính hãng, giá minh bạch, giao tận nơi.`;
  return {
  metadataBase: new URL(SITE_URL),
  title: { default: TITLE, template: "%s | Kim Ngoan" },
  description: DESCRIPTION,
  applicationName: COMPANY.legalName,
  ...socialMeta({ title: TITLE, description: DESCRIPTION, path: "/", siteName: COMPANY.legalName }),
  formatDetection: { telephone: false },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  // After verifying Search Console: verification: { google: "..." },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { COMPANY, VERTICALS } = await getSettings();
  const splash: SplashBrand = {
    prefix: COMPANY.prefix,
    name: COMPANY.name,
    sections: {
      hub: { title: "Phân bón · Lốp xe · Sắt thép", tagline: COMPANY.slogan },
      phanbon: { title: VERTICALS.phanbon.name, tagline: VERTICALS.phanbon.tagline },
      lopxe: { title: VERTICALS.lopxe.name, tagline: VERTICALS.lopxe.tagline },
      satthep: { title: VERTICALS.satthep.name, tagline: VERTICALS.satthep.tagline },
    },
  };
  // first-screen faces only (body 400, headings 600; Latin + Vietnamese subsets) – see the @font-face note in globals.css
  for (const f of CRITICAL_FONTS) preload(f, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  for (const f of SECONDARY_FONTS) preload(f, { as: "font", type: "font/woff2", crossOrigin: "anonymous", fetchPriority: "low" });
  return (
    <html lang="vi" className={dancingScript.variable}>
      <body>
        {/* Without JS, .reveal content is still fully visible */}
        <noscript>
          <style>{".reveal{opacity:1!important;transform:none!important}"}</style>
        </noscript>
        {children}
        <RouteSplash brand={splash} />
      </body>
    </html>
  );
}

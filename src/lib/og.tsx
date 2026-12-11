import { readFile } from "fs/promises";
import path from "path";
import { ImageResponse } from "next/og";

/** Text-generated share image (Open Graph), used when a page has no real photo. 1200×630. */
export const OG_SIZE = { width: 1200, height: 630 };

const FONT_DIR = path.join(process.cwd(), "node_modules/@fontsource/be-vietnam-pro/files");
const loadFonts = async () => {
  const files = ["latin", "vietnamese", "latin-ext"].flatMap((subset) => [600, 700].map((weight) => ({ subset, weight: weight as 600 | 700 })));
  return Promise.all(
    files.map(async ({ subset, weight }) => ({
      // a distinct name per subset: satori ignores fonts with a duplicate name/weight → missing Vietnamese diacritics
      name: `BVP ${subset}`,
      data: await readFile(path.join(FONT_DIR, `be-vietnam-pro-${subset}-${weight}-normal.woff`)),
      weight,
      style: "normal" as const,
    })),
  );
};

/** Kim Ngoan lotus mark as a data URL (satori cannot fetch relative URLs). Dark themes get the white-oval badge. */
const logoCache = new Map<string, string>();
const logoDataUrl = async (file: string) => {
  if (!logoCache.has(file)) logoCache.set(file, `data:image/png;base64,${(await readFile(path.join(process.cwd(), "public/brand", file))).toString("base64")}`);
  return logoCache.get(file)!;
};
const isDark = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) < 128;
};

type OgTheme = { bg: string; fg: string; muted: string; accent: string; onAccent: string };
export const OG_THEMES = {
  hub: { bg: "#f6f5f4", fg: "#000000", muted: "#615d59", accent: "#0068c9", onAccent: "#ffffff" },
  phanbon: { bg: "#1d3a25", fg: "#ffffff", muted: "#c3d6c6", accent: "#e7c48e", onAccent: "#13281a" },
  lopxe: { bg: "#ffffff", fg: "#17181b", muted: "#5b5b63", accent: "#b9531c", onAccent: "#ffffff" },
  satthep: { bg: "#ffffff", fg: "#18181b", muted: "#52525b", accent: "#a84b24", onAccent: "#ffffff" },
} satisfies Record<string, OgTheme>;

/**
 * Render a 1200×630 Open Graph image (social preview) with the company logo, an eyebrow, the title,
 * an optional subtitle and a footer, in the colours of the given site theme.
 */
export async function ogImage({ eyebrow, title, subtitle, footer, theme }: { eyebrow: string; title: string; subtitle?: string; footer: string; theme: OgTheme }) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: theme.bg, color: theme.fg, fontFamily: "BVP latin, BVP vietnamese, BVP latin-ext" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- satori renders plain <img> only */}
          {isDark(theme.bg) ? <img src={await logoDataUrl("kim-ngoan-logo-badge.png")} width={104} height={64} alt="" /> : <img src={await logoDataUrl("kim-ngoan-logo.png")} width={96} height={64} alt="" />}
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 16, letterSpacing: 3, color: theme.muted, fontWeight: 600 }}>CÔNG TY TNHH</span>
            <span style={{ fontSize: 32, fontWeight: 700, letterSpacing: -0.5 }}>KIM NGOAN</span>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <span style={{ display: "flex", alignSelf: "flex-start", padding: "8px 20px", borderRadius: 999, background: theme.accent, color: theme.onAccent, fontSize: 24, fontWeight: 600 }}>{eyebrow}</span>
          <span style={{ fontSize: title.length > 48 ? 56 : 68, fontWeight: 700, lineHeight: 1.08, letterSpacing: -2, maxWidth: 1000 }}>{title}</span>
          {subtitle && <span style={{ fontSize: 28, lineHeight: 1.4, color: theme.muted, maxWidth: 980 }}>{subtitle}</span>}
        </div>
        <span style={{ fontSize: 24, color: theme.muted, fontWeight: 600 }}>{footer}</span>
      </div>
    ),
    { ...OG_SIZE, fonts: await loadFonts() },
  );
}

/* ------------------------------------------------------------------ share cards of the 4 entry pages */

/** Font stack of every card. */
const FONT = "BVP latin, BVP vietnamese, BVP latin-ext";

/**
 * Photo of a sector, cropped to exactly 1200×630 and re-encoded small (JPEG q80) as a data URL – satori cannot load
 * relative URLs, and a 2–3 MB original would make a heavy share image. Read from /public at build time.
 */
const photoCache = new Map<string, Promise<string>>();
const photoDataUrl = (publicPath: string) => {
  if (!photoCache.has(publicPath)) {
    photoCache.set(
      publicPath,
      (async () => {
        const sharp = (await import("sharp")).default;
        const buf = await sharp(path.join(process.cwd(), "public", publicPath)).resize(OG_SIZE.width, OG_SIZE.height, { fit: "cover", position: "attention" }).jpeg({ quality: 80, mozjpeg: true }).toBuffer();
        return `data:image/jpeg;base64,${buf.toString("base64")}`;
      })(),
    );
  }
  return photoCache.get(publicPath)!;
};

/** The photo each sector page itself shows in its hero (public/photos). */
export const SECTOR_OG_PHOTO = {
  phanbon: "/photos/phanbon-hero.jpg",
  lopxe: "/photos/lopxe-hero.jpg",
  satthep: "/photos/satthep-hero.jpg",
} as const;

/**
 * Share card of a sector home page (/phanbon, /lopxe, /satthep): the sector's own photo full-bleed, darkened on the
 * left for legibility, with the company badge, the sector name, its tagline and its address/phone.
 */
export async function ogSectorImage({ photo, eyebrow, title, subtitle, footer, theme }: { photo: string; eyebrow: string; title: string; subtitle?: string; footer: string; theme: OgTheme }): Promise<Response> {
  const [bg, badge] = await Promise.all([photoDataUrl(photo), logoDataUrl("kim-ngoan-logo-badge.png")]);
  const png = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", fontFamily: FONT, color: "#ffffff" }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- satori renders plain <img> only */}
        <img src={bg} width={OG_SIZE.width} height={OG_SIZE.height} alt="" style={{ position: "absolute", top: 0, left: 0, objectFit: "cover" }} />
        <div style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", display: "flex", backgroundImage: "linear-gradient(90deg, rgba(8,16,11,0.92) 0%, rgba(8,16,11,0.78) 42%, rgba(8,16,11,0.25) 78%, rgba(8,16,11,0.05) 100%)" }} />
        <div style={{ position: "relative", width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 64 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- satori renders plain <img> only */}
            <img src={badge} width={104} height={64} alt="" />
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: 15, letterSpacing: 3, color: "rgba(255,255,255,0.75)", fontWeight: 600 }}>CÔNG TY TNHH</span>
              <span style={{ fontSize: 30, fontWeight: 700, letterSpacing: -0.5 }}>KIM NGOAN</span>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 18, maxWidth: 720 }}>
            <span style={{ display: "flex", alignSelf: "flex-start", padding: "8px 20px", borderRadius: 999, background: theme.accent, color: theme.onAccent, fontSize: 26, fontWeight: 700 }}>{eyebrow}</span>
            <span style={{ fontSize: title.length > 30 ? 56 : 66, fontWeight: 700, lineHeight: 1.08, letterSpacing: -2 }}>{title}</span>
            {subtitle && <span style={{ fontSize: 25, lineHeight: 1.4, color: "rgba(255,255,255,0.85)" }}>{subtitle}</span>}
          </div>
          <span style={{ fontSize: 23, color: "rgba(255,255,255,0.85)", fontWeight: 600 }}>{footer}</span>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts: await loadFonts() },
  );
  // a photo as PNG is ~1.7 MB – Zalo/WhatsApp skip share images that heavy. Same picture as JPEG: ~150 KB.
  const sharp = (await import("sharp")).default;
  const jpeg = await sharp(Buffer.from(await png.arrayBuffer())).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
  return new Response(new Uint8Array(jpeg), { headers: { "content-type": "image/jpeg" } });
}

/** Content type of `ogSectorImage` (export it as `contentType` from the opengraph-image file). */
export const SECTOR_OG_CONTENT_TYPE = "image/jpeg";

/**
 * Share card of the company landing page (/): the company logo as the subject, the legal name, the slogan, the three
 * sectors in their colours, and the domain/hotline.
 */
export async function ogCompanyImage({ name, slogan, sectors, footer }: { name: string; slogan: string; sectors: { label: string; color: string }[]; footer: string }) {
  const logo = await logoDataUrl("kim-ngoan-logo.png");
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", gap: 26, padding: 64, background: "linear-gradient(180deg, #ffffff 0%, #f6f5f4 100%)", color: "#111111", fontFamily: FONT }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- satori renders plain <img> only */}
        <img src={logo} width={300} height={200} alt="" />
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
          <span style={{ fontSize: 22, letterSpacing: 6, color: "#615d59", fontWeight: 600 }}>CÔNG TY TNHH</span>
          <span style={{ fontSize: 76, fontWeight: 700, letterSpacing: -2, lineHeight: 1 }}>{name}</span>
        </div>
        <span style={{ fontSize: 28, color: "#3f3c39", textAlign: "center", maxWidth: 980 }}>{slogan}</span>
        <div style={{ display: "flex", gap: 14 }}>
          {sectors.map((s) => (
            <span key={s.label} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 22px", borderRadius: 999, background: "#ffffff", border: "2px solid #ece9e6", fontSize: 24, fontWeight: 600 }}>
              <span style={{ width: 14, height: 14, borderRadius: 999, background: s.color }} />
              {s.label}
            </span>
          ))}
        </div>
        <span style={{ fontSize: 22, color: "#615d59", fontWeight: 600 }}>{footer}</span>
      </div>
    ),
    { ...OG_SIZE, fonts: await loadFonts() },
  );
}

/** Placeholder images (e.g. /tmp-img.jpg) must never be used as share images – let the generated one take over. */
export const realImage = (src?: string) => (src && !/tmp-img/.test(src) ? src : undefined);

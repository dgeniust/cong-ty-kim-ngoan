/**
 * Photos and videos of the fertilizer home page (besides the CMS-managed crop and about photos).
 * Sources: local files in /public, Unsplash photos and Mixkit clips (see constants/media.ts for licences).
 * Before go-live, download the remote files into /public/phanbon/ and point `src` at them, and swap stock
 * media for real clips of local gardens when available.
 *
 * ⚠ Editable in Admin → Nội dung website → "Ảnh & video trang Phân bón". The saved value is stored in the backend under the
 * common key "web.phanbon.media" and REPLACES the values below on the website (lib/common/registry.ts). These values are
 * only used until something is saved, or when the backend cannot be reached.
 */
import { mixkit, unsplash, type MediaVideo } from "./media";

export const PHANBON_MEDIA = {
  /** Full-width hero video (muted loop). */
  heroVideo: {
    // the company's own 30 s clip (seamless loop): sunrise over terraced paddies → sprinklers over a corn field →
    // terraces from above → back to the opening. 1080p = the delivered file (only the index moved to the front);
    // 720p / 540p re-encoded; -portrait-1080 = the centre 608×1080 of the 1080p frame (phones: same sharpness,
    // half the bytes). Which one plays is decided per screen (lib/media/pick-video.ts).
    sources: ["/videos/kn-hero-1080.mp4", "/videos/kn-hero-720.mp4", "/videos/kn-hero-540.mp4", "/videos/kn-hero-portrait-1080.mp4"],
    poster: "/videos/kn-hero-first.jpg",
    // frame 0 of the files themselves, so they can be painted while the video loads
    firstFrame: "/videos/kn-hero-first.jpg",
    firstFramePortrait: "/videos/kn-hero-portrait-first.jpg",
    label: "Bình minh trên ruộng lúa bậc thang, cánh đồng ngô được tưới phun và ruộng bậc thang nhìn từ trên cao",
    credit: "Kim Ngoan – video riêng của công ty",
  } satisfies MediaVideo,
  /** "Fertilise right" band. */
  fieldVideo: {
    sources: mixkit(14733),
    poster: unsplash("photo-1788122290883-6587385ffb8c", 1400),
    label: "Máy kéo rải phân trên cánh đồng",
    credit: "Mixkit #14733 – Tractor fertilizing the field",
  } satisfies MediaVideo,
} as const;

/**
 * "Fertilise right" photo strip: work on the main crops of the area (client request: rubber, pepper, cashew,
 * coffee). Unsplash photos + the client's own pepper photo. Timings are common practice in the South-East /
 * Central Highlands, shown as a guide only (the caption says the technician adjusts to the garden).
 */
export const FIELD_CROPS = [
  { crop: "Cà phê", tip: "Bón 3–4 đợt trong mùa mưa", src: unsplash("photo-1772228616071-aa344913b93e", 900), alt: "Nông dân bên xô cà phê chín vừa thu hái" },
  { crop: "Cao su", tip: "Bón đầu và cuối mùa mưa", src: unsplash("photo-1679321750279-a76a991fe107", 900), alt: "Người làm vườn cạo mủ cây cao su" },
  { crop: "Hồ tiêu", tip: "Rải quanh gốc trụ, chia nhiều đợt", src: "/tieu.webp", alt: "Chùm tiêu xanh trên trụ tiêu" },
  { crop: "Điều", tip: "Bón đầu mùa mưa và trước khi ra hoa", src: unsplash("photo-1754449503068-43215deac414", 900), alt: "Trái điều chín còn nguyên hạt" },
] as const;

/** High-resolution default photos for the crop picker (CMS defaults – see lib/content/default-content.ts). */
export const CROP_PHOTOS = {
  coffee: unsplash("photo-1672851613221-c56f31efce8c", 1600),
  pepper: unsplash("photo-1698139214411-ef5712051f63", 1600),
  rice: unsplash("photo-1730697897511-bafe1f939e6b", 1600),
  vegetables: unsplash("photo-1788122290883-6587385ffb8c", 1600),
} as const;

/** Copy for the video band (not in the CMS yet). Practical, widely accepted rules of thumb – no product claims. */
export const PHANBON_COPY = {
  field: {
    kicker: "Bón đúng cách",
    title: "Bón đúng lúc, đúng liều,",
    highlight: "cây mới ăn được phân",
    lead: "Cùng một bao phân, bón đúng cách thì cây hấp thu tốt hơn và đỡ hao phí. Bốn điều kỹ thuật viên hay dặn bà con:",
    tips: [
      { title: "Đất đủ ẩm", text: "Bón khi đất ẩm hoặc tưới ngay sau khi bón để phân tan và ngấm vào vùng rễ." },
      { title: "Rải theo tán", text: "Rải phân quanh mép tán cây – nơi rễ hút mạnh nhất – thay vì dồn sát gốc." },
      { title: "Chia nhiều lần", text: "Chia lượng phân cả năm thành nhiều đợt theo giai đoạn cây, đừng bón dồn một lần." },
      { title: "Tránh mưa to", text: "Không bón ngay trước cơn mưa lớn để phân không bị rửa trôi." },
    ],
  },
} as const;

/** Photos, videos, crop strip and copy as ONE common value ("web.phanbon.media"). */
export const PHANBON_MEDIA_DEFAULT = { media: PHANBON_MEDIA, fieldCrops: FIELD_CROPS, copy: PHANBON_COPY };

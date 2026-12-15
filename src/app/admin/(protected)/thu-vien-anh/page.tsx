import { ImageLibraryManager } from "@/components/admin/image-library";

export const metadata = { title: "Thư viện ảnh" };

/** Images uploaded by key (Image Common) – usable in every image field of the website content. */
export default function ImageLibraryPage() {
  return <ImageLibraryManager />;
}

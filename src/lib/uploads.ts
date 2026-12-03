import path from "path";
import { DATA_DIR } from "@/lib/store/json-file";

export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
export const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/avif": ".avif",
  "image/svg+xml": ".svg",
};
/** Same limit as the backend (5 000 000 bytes per image, FRONTEND_API_INTEGRATION.md §5.1), so a file that is
 *  accepted here is never rejected later when the product is saved. */
export const MAX_UPLOAD_BYTES = 5_000_000;
export const SAFE_NAME = /^[a-z0-9-]+\.(jpg|png|webp|gif|avif|svg)$/;

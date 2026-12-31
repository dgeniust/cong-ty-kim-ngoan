import "server-only";
import { serverApi } from "@/lib/api/server";
import { logger } from "@/lib/logger";
import { chunkKeys, KEYS_PER_REQUEST } from "./keys";

const log = logger("Ảnh theo key");

/**
 * Links of the given Image Common keys: ONE `GET /api/v1/image_common?keys=…` per 100 keys (in parallel), never one
 * request per image. Cached by the Next.js data cache (tag `image-common`, expired at once by an upload/replace in
 * the admin). Keys that do not exist are absent from the map; on a backend error the keys of that chunk are absent
 * too (the images show their "no picture" state) and the page still renders.
 */
export async function lookupImageKeys(keys: Iterable<string>): Promise<Map<string, string>> {
  const urls = new Map<string, string>();
  let failed = false;
  await Promise.all(
    chunkKeys(keys).map(async (chunk) => {
      try {
        const page = await serverApi.imageCommon.list({ keys: chunk.join(","), per_page: KEYS_PER_REQUEST });
        for (const item of page.items) urls.set(item.key, item.image_url);
      } catch (error) {
        failed = true;
        log.warn("Không lấy được ảnh theo key – các ảnh này tạm để trống", { keys: chunk.length, error: error instanceof Error ? error.message : String(error) });
      }
    }),
  );
  // "not uploaded" only when the backend actually answered – a failed lookup (429…) is not a missing image
  const missing = failed ? [] : [...new Set(keys)].filter((k) => !urls.has(k));
  if (missing.length) log.warn("Có key ảnh chưa được tải lên Thư viện ảnh", { keys: missing.slice(0, 10) });
  return urls;
}

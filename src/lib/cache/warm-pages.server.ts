import "server-only";
import sitemap from "@/app/sitemap";
import { logger } from "@/lib/logger";

const log = logger("Làm mới trang");

/** Pages requested at the same time (keeps the backend and the server comfortable). */
const CONCURRENCY = 4;
/** One page should rebuild in ~1 s; give up on a stuck one so the rest still run. */
const TIMEOUT_MS = 20_000;

/**
 * Rebuild the public pages right after an admin save, so the FIRST visitor already sees the change.
 *
 * Why: the caches of website content, products and categories are invalidated with the "max" profile
 * (stale-while-revalidate, lib/api/cache.ts): the first request after a save still gets the previous page and
 * only triggers the rebuild. Requesting every page of the sitemap here makes this server that "first request":
 * the rebuilds start within a second of the save, visitors never wait, and a failing backend still leaves the
 * previous page in place (never an empty one).
 *
 * `origin` = where to send the requests (the deployment that just invalidated its cache). Runs inside `after()`,
 * never delays the admin.
 */
export async function warmPublicPages(origin: string) {
  const started = Date.now();
  let paths: string[];
  try {
    paths = [...new Set((await sitemap()).map((e) => new URL(e.url).pathname))];
  } catch (e) {
    log.warn("Không lấy được danh sách trang để làm mới", { error: e instanceof Error ? e.message : String(e) });
    return;
  }
  let ok = 0;
  const failed: string[] = [];
  const queue = [...paths];
  const worker = async () => {
    for (let path = queue.shift(); path !== undefined; path = queue.shift()) {
      try {
        const res = await fetch(`${origin}${path}`, { cache: "no-store", redirect: "follow", headers: { "x-kn-warm": "1" }, signal: AbortSignal.timeout(TIMEOUT_MS) });
        await res.arrayBuffer(); // read the body: the page is fully rendered (and its rebuild triggered) before moving on
        if (res.ok) ok++;
        else failed.push(`${path} (${res.status})`);
      } catch {
        failed.push(`${path} (lỗi mạng)`);
      }
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  const summary = { trang: paths.length, thanhCong: ok, giay: Math.round((Date.now() - started) / 100) / 10 };
  if (failed.length) log.warn("Làm mới trang chưa trọn", { ...summary, loi: failed.slice(0, 10) });
  else log.info("Đã làm mới trang công khai", summary);
}

import { CheckCircle2, XCircle } from "lucide-react";
import { getApiOrigin } from "@/lib/api/config.server";
import { getErrorMessage } from "@/lib/api/errors";
import { serverApi } from "@/lib/api/server";
import { serverTransport } from "@/lib/api/server-transport";
import { API_PREFIX } from "@/lib/api/constants";
import type { Category, NewsPage, ProductPage } from "@/types/api";
import { SITE_TYPE_OF } from "@/lib/api/site-map";
import type { VerticalId } from "@/lib/verticals";

const SITES: { id: VerticalId; label: string }[] = [
  { id: "phanbon", label: "Phân bón" },
  { id: "lopxe", label: "Lốp xe" },
  { id: "satthep", label: "Sắt thép" },
];

/** Run a backend call and report ok/value or the normalized error message. */
async function probe<T>(fn: () => Promise<T>): Promise<{ ok: true; value: T } | { ok: false; error: string }> {
  try {
    return { ok: true, value: await fn() };
  } catch (e) {
    return { ok: false, error: getErrorMessage(e) };
  }
}

/**
 * Live backend status for the admin overview (no cache): `GET /health`, then per site the number of
 * categories (`GET /api/v1/categories`), products (`GET /api/v1/products`) and published news
 * (`GET /api/v1/news`, published only). Lets the team see at a glance that the real backend answers.
 */
export async function BackendStatus() {
  let origin = "";
  try {
    origin = getApiOrigin();
  } catch {
    /* API_ORIGIN=off */
  }
  const health = await probe(() => serverApi.system.health());
  const rows = await Promise.all(
    SITES.map(async (s) => {
      const st = SITE_TYPE_OF[s.id];
      const [cats, prods, news] = await Promise.all([
        // no-store: the panel must show the backend's live state, never the 60/600 s data cache
        probe(() => serverTransport.request<Category[]>({ path: `${API_PREFIX}/categories`, query: { site_type: st }, cache: "no-store", retry: false })),
        probe(() => serverTransport.request<ProductPage>({ path: `${API_PREFIX}/products`, query: { site_type: st, per_page: 1 }, cache: "no-store", retry: false })),
        // public count (published only): the website server holds no admin token
        probe(() => serverTransport.request<NewsPage>({ path: `${API_PREFIX}/news`, query: { site_type: st, per_page: 1 }, cache: "no-store", retry: false })),
      ]);
      return { ...s, cats, prods, news };
    }),
  );
  const cell = (r: { ok: true; value: number } | { ok: false; error: string }) =>
    r.ok ? <span className="tabular-nums">{r.value}</span> : <span className="text-[#d1242f]" title={r.error}>lỗi</span>;

  return (
    <section className="mt-12 overflow-hidden rounded-xl border border-hub-line">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-hub-canvas/70 px-6 py-4">
        <h2 className="flex items-center gap-2 text-[16px] font-semibold text-hub-ink">
          {health.ok ? <CheckCircle2 className="size-5 text-[#1a6b46]" aria-hidden /> : <XCircle className="size-5 text-[#d1242f]" aria-hidden />}
          Backend {health.ok ? "đang hoạt động" : "không phản hồi"}
        </h2>
        <code className="text-[12px] text-hub-ink/50">{origin || "chưa kết nối"}</code>
      </div>
      {!health.ok && <p className="px-6 py-3 text-sm text-[#9b2c1f]">{health.error}</p>}
      <table className="w-full text-sm">
        <thead>
          <tr className="border-y border-hub-line text-left text-[12px] text-hub-ink/50">
            <th className="px-6 py-2 font-medium">Chuyên trang</th>
            <th className="px-6 py-2 font-medium">Danh mục</th>
            <th className="px-6 py-2 font-medium">Sản phẩm</th>
            <th className="px-6 py-2 font-medium">Tin tức đã đăng</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-b border-hub-line last:border-0">
              <td className="px-6 py-2 font-medium text-hub-ink">{r.label}</td>
              <td className="px-6 py-2">{cell(r.cats.ok ? { ok: true, value: r.cats.value.length } : r.cats)}</td>
              <td className="px-6 py-2">{cell(r.prods.ok ? { ok: true, value: r.prods.value.total } : r.prods)}</td>
              <td className="px-6 py-2">{cell(r.news.ok ? { ok: true, value: r.news.value.total } : r.news)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

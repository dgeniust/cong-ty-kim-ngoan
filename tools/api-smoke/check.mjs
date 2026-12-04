#!/usr/bin/env node
/**
 * Backend Phan Bon API smoke test — checks all 27 operations of FRONTEND_API_INTEGRATION.md against a
 * real backend and prints a pass/fail table (with X-Request-ID for failures).
 *
 *   KN_ADMIN_USER=admin KN_ADMIN_PASS='…' node tools/api-smoke/check.mjs            # read-only checks
 *   KN_ADMIN_USER=admin KN_ADMIN_PASS='…' node tools/api-smoke/check.mjs --write    # + create/update/delete
 *
 * API_ORIGIN defaults to https://backend-phanbon-production.up.railway.app.
 * --write creates TEMPORARY records with slugs "kn-smoke-<timestamp>-…" (one common key, one contact message, one category + child category,
 * one product with an image, one news) and deletes them at the end, even when a step fails.
 * Change-password is verified WITHOUT changing the password (new = current → expects 400 NEW_PASSWORD_UNCHANGED).
 * Never prints tokens or passwords. Node >= 20.
 */
const ORIGIN = (process.env.API_ORIGIN || "https://backend-phanbon-production.up.railway.app").replace(/\/+$/, "").replace(/\/api\/v1$/, "");
const USER = process.env.KN_ADMIN_USER;
const PASS = process.env.KN_ADMIN_PASS;
const WRITE = process.argv.includes("--write");
const TAG = `kn-smoke-${Date.now()}`;
const results = [];

// 1x1 transparent PNG
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");

async function call(method, path, { token, json, form, query } = {}) {
  const url = new URL(ORIGIN + path);
  for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
  const headers = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  let body;
  if (json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(json);
  } else if (form) body = form;
  const res = await fetch(url, { method, headers, body });
  const text = res.status === 204 ? "" : await res.text();
  let data;
  try { data = text ? JSON.parse(text) : undefined; } catch { data = text; }
  return { status: res.status, data, requestId: res.headers.get("x-request-id") };
}

async function step(name, expected, fn) {
  try {
    const r = await fn();
    const ok = Array.isArray(expected) ? expected.includes(r.status) : r.status === expected;
    const note = ok ? (r.note ?? "") : `${r.data?.error_code ?? ""} ${r.data?.message ?? (typeof r.data === "string" ? r.data.slice(0, 80) : "")}`.trim();
    results.push({ ok, name, status: r.status, note, requestId: ok ? "" : r.requestId ?? "" });
    return ok ? r : null;
  } catch (e) {
    results.push({ ok: false, name, status: "ERR", note: e.message, requestId: "" });
    return null;
  }
}

const count = (r, f) => ({ ...r, note: f(r.data) });
/** Turn a response into a failed step (status 0) when a field check does not hold. */
const must = (r, ok, why) => (ok ? r : { ...r, status: 0, data: { error_code: "MISMATCH", message: why } });
const nl = (s) => String(s ?? "").replace(/\r\n/g, "\n"); // multipart bodies carry CRLF newlines

async function main() {
  console.log(`Backend: ${ORIGIN}  ·  mode: ${WRITE ? "read + write" : "read-only"}\n`);

  // ---- public ----
  await step("GET /health", 200, async () => count(await call("GET", "/health"), (d) => `status=${d?.status}`));
  const cats = await step("GET /api/v1/categories", 200, async () => count(await call("GET", "/api/v1/categories"), (d) => `${d.length} danh mục`));
  await step("GET /api/v1/categories?tree=true", 200, async () => count(await call("GET", "/api/v1/categories", { query: { tree: "true" } }), (d) => `${d.length} gốc`));
  const firstCat = cats?.data?.[0];
  if (firstCat) {
    await step("GET /api/v1/categories/{slug}", 200, () => call("GET", `/api/v1/categories/${encodeURIComponent(firstCat.slug)}`));
    await step("GET /api/v1/categories/{slug}/children", 200, async () => count(await call("GET", `/api/v1/categories/${encodeURIComponent(firstCat.slug)}/children`), (d) => `${d.length} con`));
  }
  const prods = await step("GET /api/v1/products", 200, async () => count(await call("GET", "/api/v1/products", { query: { per_page: 100 } }), (d) => `${d.total} sản phẩm`));
  const firstProd = prods?.data?.items?.[0];
  if (firstProd) await step("GET /api/v1/products/{slug}", 200, () => call("GET", `/api/v1/products/${encodeURIComponent(firstProd.slug)}`));
  const news = await step("GET /api/v1/news", 200, async () => count(await call("GET", "/api/v1/news", { query: { per_page: 100 } }), (d) => `${d.total} tin đã đăng`));
  const firstNews = news?.data?.items?.[0];
  if (firstNews) await step("GET /api/v1/news/{slug}", 200, () => call("GET", `/api/v1/news/${encodeURIComponent(firstNews.slug)}`));
  await step("GET /api/v1/products/{slug} (không tồn tại → 404)", 404, () => call("GET", `/api/v1/products/${TAG}-none`));

  // ---- auth ----
  if (!USER || !PASS) {
    console.log("⚠ KN_ADMIN_USER / KN_ADMIN_PASS chưa đặt – bỏ qua các API admin.\n");
    return;
  }
  await step("POST /admin/auth/login (sai mật khẩu → 401)", 401, () => call("POST", "/api/v1/admin/auth/login", { json: { username: USER, password: `${PASS}-wrong` } }));
  const login = await step("POST /api/v1/admin/auth/login", 200, () => call("POST", "/api/v1/admin/auth/login", { json: { username: USER, password: PASS } }));
  if (!login) return;
  const { access_token: access, refresh_token: refresh } = login.data;
  await step("POST /api/v1/admin/auth/refresh", 200, async () => count(await call("POST", "/api/v1/admin/auth/refresh", { token: refresh }), (d) => (d?.access_token ? "có access mới" : "")));
  await step("POST /admin/auth/refresh (bằng access token → 401)", 401, () => call("POST", "/api/v1/admin/auth/refresh", { token: access }));
  await step("GET /api/v1/admin/auth/login-history", 200, async () => count(await call("GET", "/api/v1/admin/auth/login-history", { token: access }), (d) => `${d.length} bản ghi`));
  await step("POST /admin/auth/change-password (mới = cũ → 400, không đổi mật khẩu)", [400, 422], () =>
    call("POST", "/api/v1/admin/auth/change-password", { token: access, json: { current_password: PASS, new_password: PASS } }),
  );
  await step("GET /admin/news (không token → 401)", 401, () => call("GET", "/api/v1/admin/news"));
  await step("GET /api/v1/admin/news", 200, async () => count(await call("GET", "/api/v1/admin/news", { token: access, query: { per_page: 100 } }), (d) => `${d.total} tin (cả nháp)`));
  for (const kind of ["categories", "products", "news"]) {
    await step(`GET /api/v1/admin/${kind}/check-slug`, 200, async () => count(await call("GET", `/api/v1/admin/${kind}/check-slug`, { token: access, query: { slug: `${TAG}-x` } }), (d) => `available=${d?.available}`));
  }
  await step("GET /admin/products/check-slug (slug sai → 422)", 422, () => call("GET", "/api/v1/admin/products/check-slug", { token: access, query: { slug: "Sai Slug" } }));
  if (firstProd) await step("GET /api/v1/admin/products/{id}", 200, async () => count(await call("GET", `/api/v1/admin/products/${firstProd.id}`, { token: access }), (d) => `${d.image_items?.length ?? 0} image_items`));
  if (news?.data?.items?.[0]) await step("GET /api/v1/admin/news/{id}", 200, () => call("GET", `/api/v1/admin/news/${news.data.items[0].id}`, { token: access }));

  // website content key/value (read side)
  const common = await step("GET /api/v1/common", 200, async () => count(await call("GET", "/api/v1/common", { query: { per_page: 100 } }), (d) => `${d.total} key (web.* = nội dung website)`));
  if (common?.data?.items?.[0]) await step("GET /api/v1/common/{key}", 200, () => call("GET", `/api/v1/common/${encodeURIComponent(common.data.items[0].key)}`));
  await step("GET /api/v1/common/{key} (không tồn tại → 404)", 404, () => call("GET", `/api/v1/common/${TAG}-none`));

  // contact messages (read side)
  await step("POST /contact-messages (thiếu trường → 422)", 422, () => call("POST", "/api/v1/contact-messages", { json: { site_id: 1 } }));
  await step("GET /admin/contact-messages (không token → 401)", 401, () => call("GET", "/api/v1/admin/contact-messages"));
  const inbox = await step("GET /api/v1/admin/contact-messages", 200, async () => count(await call("GET", "/api/v1/admin/contact-messages", { token: access, query: { per_page: 100 } }), (d) => `${d.total} lời nhắn`));
  await step("GET /admin/contact-messages?is_read=false&period=last_7_days", 200, async () => count(await call("GET", "/api/v1/admin/contact-messages", { token: access, query: { is_read: "false", period: "last_7_days" } }), (d) => `${d.total} chưa xem / 7 ngày`));
  if (inbox?.data?.items?.[0]) await step("GET /api/v1/admin/contact-messages/{id}", 200, () => call("GET", `/api/v1/admin/contact-messages/${inbox.data.items[0].id}`, { token: access }));
  await step("GET /admin/contact-messages/{id} (không tồn tại → 404)", 404, () => call("GET", "/api/v1/admin/contact-messages/999999999", { token: access }));

  if (!WRITE) return;

  // ---- write (temporary records, always cleaned up) ----
  const created = { categories: [], product: null, news: null, contact: null, common: null };
  try {
    const root = await step("POST /api/v1/admin/categories", 201, () => call("POST", "/api/v1/admin/categories", { token: access, json: { site_type: 1, name: "KN smoke", slug: `${TAG}-cat`, parent_id: null } }));
    if (root) created.categories.unshift(root.data.id);
    if (root) {
      await step("POST /admin/categories (trùng slug → 409)", 409, () => call("POST", "/api/v1/admin/categories", { token: access, json: { site_type: 1, name: "dup", slug: `${TAG}-cat`, parent_id: null } }));
      const child = await step("POST /api/v1/admin/categories (con)", 201, () => call("POST", "/api/v1/admin/categories", { token: access, json: { site_type: 1, name: "KN smoke con", slug: `${TAG}-child`, parent_id: root.data.id } }));
      if (child) created.categories.unshift(child.data.id);
      await step("GET /api/v1/categories/{slug}/children (mới)", 200, async () => count(await call("GET", `/api/v1/categories/${TAG}-cat/children`), (d) => `${d.length} con`));
      await step("PUT /api/v1/admin/categories/{id}", 200, () => call("PUT", `/api/v1/admin/categories/${root.data.id}`, { token: access, json: { site_type: 1, name: "KN smoke (sửa)", slug: `${TAG}-cat` } }));

      const form = new FormData();
      for (const [k, v] of Object.entries({ site_type: "1", name: "KN smoke product", slug: `${TAG}-prod`, category_id: String(root.data.id), short_description: "ngắn", long_description: "dài" })) form.append(k, v);
      form.append("images", new Blob([PNG], { type: "image/png" }), "a.png");
      const prod = await step("POST /api/v1/admin/products (multipart, 1 ảnh)", 201, async () => count(await call("POST", "/api/v1/admin/products", { token: access, form }), (d) => `${d.image_items?.length} ảnh`));
      if (prod) {
        created.product = prod.data.id;
        await step("DELETE /admin/categories/{id} (còn sản phẩm → 409)", 409, () => call("DELETE", `/api/v1/admin/categories/${root.data.id}`, { token: access }));
        const upd = new FormData();
        upd.append("name", "KN smoke product (sửa)");
        upd.append("images", new Blob([PNG], { type: "image/png" }), "b.png");
        upd.append("image_plan", JSON.stringify([{ file_index: 0 }, ...(prod.data.image_items ?? []).slice(0, 1).map((i) => ({ image_id: i.id }))]));
        await step("PUT /api/v1/admin/products/{id} (image_plan)", 200, async () => count(await call("PUT", `/api/v1/admin/products/${prod.data.id}`, { token: access, form: upd }), (d) => `${d.image_items?.length} ảnh`));
        // short / long description contract (doc §3, §4): detail has both, list has only the short one,
        // an omitted field is kept on PUT (the PUT above sent only name + images), "" clears it.
        await step("GET /api/v1/products/{slug}: có đủ short + long, giữ nguyên sau PUT thiếu field", 200, async () => {
          const r = await call("GET", `/api/v1/products/${TAG}-prod`);
          return must(r, nl(r.data?.short_description) === "ngắn" && nl(r.data?.long_description) === "dài", `short=${JSON.stringify(r.data?.short_description)} long=${JSON.stringify(r.data?.long_description)}`);
        });
        await step("GET /api/v1/products: list chỉ có short_description (không có long)", 200, async () => {
          const r = await call("GET", "/api/v1/products", { query: { site_type: 1, category_id: root.data.id } });
          const item = r.data?.items?.find((i) => i.slug === `${TAG}-prod`);
          return must(r, !!item && nl(item.short_description) === "ngắn" && !("long_description" in item), item ? `keys=${Object.keys(item).join(",")}` : "không thấy sản phẩm trong list");
        });
        const upd2 = new FormData();
        upd2.append("long_description", "dài mới\nđoạn 2");
        await step("PUT /admin/products/{id} chỉ long_description (short giữ nguyên)", 200, async () => {
          const r = await call("PUT", `/api/v1/admin/products/${prod.data.id}`, { token: access, form: upd2 });
          return must(r, nl(r.data?.long_description) === "dài mới\nđoạn 2" && nl(r.data?.short_description) === "ngắn", `short=${JSON.stringify(r.data?.short_description)} long=${JSON.stringify(r.data?.long_description)}`);
        });
        const upd3 = new FormData();
        upd3.append("long_description", "");
        await step("PUT /admin/products/{id} long_description rỗng → xoá nội dung", 200, async () => {
          const r = await call("PUT", `/api/v1/admin/products/${prod.data.id}`, { token: access, form: upd3 });
          return must(r, r.data?.long_description === "" && nl(r.data?.short_description) === "ngắn", `long=${JSON.stringify(r.data?.long_description)}`);
        });
      }
    }

    const n = await step("POST /api/v1/admin/news (JSON, nháp)", 201, () => call("POST", "/api/v1/admin/news", { token: access, json: { site_type: 1, title: "KN smoke news", slug: `${TAG}-news`, content: "Đoạn 1\n\n## H\n\n- a\n- b", is_published: false } }));
    if (n) {
      created.news = n.data.id;
      await step("GET /api/v1/news/{slug} (nháp → 404)", 404, () => call("GET", `/api/v1/news/${TAG}-news`));
      const nf = new FormData();
      for (const [k, v] of Object.entries({ site_type: "1", title: "KN smoke news (sửa)", slug: `${TAG}-news`, content: "Đoạn 1", is_published: "true" })) nf.append(k, v);
      nf.append("thumbnail", new Blob([PNG], { type: "image/png" }), "t.png");
      await step("PUT /api/v1/admin/news/{id} (multipart, xuất bản + ảnh)", 200, async () => count(await call("PUT", `/api/v1/admin/news/${n.data.id}`, { token: access, form: nf }), (d) => `published=${d.is_published}, thumbnail=${d.thumbnail ? "có" : "không"}`));
      await step("GET /api/v1/news/{slug} (đã xuất bản)", 200, () => call("GET", `/api/v1/news/${TAG}-news`));
      await step("GET /api/v1/admin/news/{id}", 200, () => call("GET", `/api/v1/admin/news/${n.data.id}`, { token: access }));
    }

    // website content key/value: create → duplicate → update → read (temporary key "kn-smoke-…")
    const ck = await step("POST /api/v1/admin/common", 201, () => call("POST", "/api/v1/admin/common", { token: access, json: { key: `${TAG}.common`, value: { title: "thử", list: [1, 2] } } }));
    if (ck) {
      created.common = ck.data.id;
      await step("POST /admin/common (trùng key → 409)", 409, () => call("POST", "/api/v1/admin/common", { token: access, json: { key: `${TAG}.common`, value: 1 } }));
      await step("PUT /api/v1/admin/common/{id}", 200, () => call("PUT", `/api/v1/admin/common/${ck.data.id}`, { token: access, json: { key: `${TAG}.common`, value: { title: "đã sửa" } } }));
      await step("GET /api/v1/common/{key} (sau khi sửa)", 200, async () => {
        const r = await call("GET", `/api/v1/common/${TAG}.common`);
        return must(r, r.data?.value?.title === "đã sửa", `value=${JSON.stringify(r.data?.value)}`);
      });
    }

    // contact message: public send → admin read state → delete (phone is unique per run for the exact filter)
    const phone = `0900 ${String(Date.now()).slice(-6, -3)} ${String(Date.now()).slice(-3)}`;
    const c = await step("POST /api/v1/contact-messages", 201, () => call("POST", "/api/v1/contact-messages", { json: { site_id: 1, full_name: "KN smoke", phone_number: phone, content: `${TAG} – lời nhắn thử, sẽ tự xoá` } }));
    if (c) {
      created.contact = c.data.id;
      await step("GET /admin/contact-messages/{id} (mới → is_read=false)", 200, async () => {
        const r = await call("GET", `/api/v1/admin/contact-messages/${c.data.id}`, { token: access });
        return must(r, r.data?.is_read === false && r.data?.phone_number === phone, `is_read=${r.data?.is_read}`);
      });
      await step("GET /admin/contact-messages?phone_number= (khớp chính xác)", 200, async () => {
        const r = await call("GET", "/api/v1/admin/contact-messages", { token: access, query: { phone_number: phone } });
        return must(r, r.data?.items?.some((m) => m.id === c.data.id), `total=${r.data?.total}`);
      });
      await step("PATCH /admin/contact-messages/{id} is_read=true", 200, async () => {
        const r = await call("PATCH", `/api/v1/admin/contact-messages/${c.data.id}`, { token: access, json: { is_read: true } });
        return must(r, r.data?.is_read === true, `is_read=${r.data?.is_read}`);
      });
      await step("PATCH /admin/contact-messages/{id} is_read=false", 200, async () => {
        const r = await call("PATCH", `/api/v1/admin/contact-messages/${c.data.id}`, { token: access, json: { is_read: false } });
        return must(r, r.data?.is_read === false, `is_read=${r.data?.is_read}`);
      });
      await step("PATCH /admin/contact-messages/{id} (thiếu is_read → 422)", 422, () => call("PATCH", `/api/v1/admin/contact-messages/${c.data.id}`, { token: access, json: {} }));
    }
  } finally {
    if (created.common) await step("DELETE /api/v1/admin/common/{id}", 204, () => call("DELETE", `/api/v1/admin/common/${created.common}`, { token: access }));
    if (created.contact) {
      await step("DELETE /api/v1/admin/contact-messages/{id}", 204, () => call("DELETE", `/api/v1/admin/contact-messages/${created.contact}`, { token: access }));
      await step("GET /admin/contact-messages/{id} (đã xoá → 404)", 404, () => call("GET", `/api/v1/admin/contact-messages/${created.contact}`, { token: access }));
    }
    if (created.news) await step("DELETE /api/v1/admin/news/{id}", 204, () => call("DELETE", `/api/v1/admin/news/${created.news}`, { token: access }));
    if (created.product) await step("DELETE /api/v1/admin/products/{id}", 204, () => call("DELETE", `/api/v1/admin/products/${created.product}`, { token: access }));
    for (const id of created.categories) await step("DELETE /api/v1/admin/categories/{id}", 204, () => call("DELETE", `/api/v1/admin/categories/${id}`, { token: access }));
  }
}

main()
  .catch((e) => results.push({ ok: false, name: "script", status: "ERR", note: e.message, requestId: "" }))
  .finally(() => {
    const w = Math.max(...results.map((r) => r.name.length));
    for (const r of results) console.log(`${r.ok ? "✓" : "✗"} ${r.name.padEnd(w)}  ${String(r.status).padEnd(4)} ${r.note}${r.requestId ? `  [request_id ${r.requestId}]` : ""}`);
    const failed = results.filter((r) => !r.ok).length;
    console.log(`\n${results.length - failed}/${results.length} bước đạt${failed ? ` – ${failed} lỗi` : ""}.`);
    process.exitCode = failed ? 1 : 0;
  });

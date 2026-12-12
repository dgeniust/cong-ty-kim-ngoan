# Hiệu năng chuyển trang (12/2026)

## Nguyên nhân chậm 1–2 s (đo trên kimngoan.com, 12/12/2026, máy ở Việt Nam)

Header `x-vercel-id: hkg1::iad1`: request vào CDN ở Hong Kong, function chạy ở Washington (Mỹ), cùng nơi với backend Railway.

| Loại request | Thời gian tới byte đầu (trung vị) |
|---|---|
| File tĩnh `_next/static` (CDN) | 70 ms |
| Trang tĩnh có cache (`/phanbon`, chi tiết sản phẩm) | 120–180 ms |
| Trang động: danh sách sản phẩm, trang 2, danh mục, tin tức, Lốp xe | **370–870 ms**, lúc chậm 1,5–2,8 s |

1. **Trang động phải sang Mỹ mỗi lần bấm.** Mức thấp nhất khoảng 0,35 s chỉ là đường đi Việt Nam → Hong Kong → Mỹ → về,
   cộng thời gian dựng trang; lúc function vừa khởi động hoặc cache dữ liệu hết hạn thì lên 1–2 s.
2. **Trang động chỉ được prefetch khung xương.** Khi bấm vẫn phải đợi trọn khoảng thời gian ở trên.
3. **Trang danh mục không có `loading.tsx`**: bấm vào danh mục thì màn hình đứng yên 0,66–0,74 s.
4. **Lốp xe / Sắt thép gọi backend 2 vòng nối tiếp** khi cache hết hạn.
5. **CPU điện thoại**: trang chủ Phân bón có khoảng 1.450 phần tử, 55 ảnh, 63 SVG; dựng trang mất khoảng 1 s trên máy tầm trung.

Đính chính: proxy.ts có chạy trên mọi request, nhưng đo thật thì trang tĩnh đi qua proxy (127 ms) gần bằng
robots.txt không qua proxy (141 ms). Vì vậy bỏ proxy chủ yếu giúp bớt một function trên mỗi request (chi phí, nguy cơ
khởi động nguội), **không** phải nguồn chính của 1–2 s. Bộ giả lập độ trễ dùng ở lần đo đầu đã tính dư phần này.

## Đã sửa

| Việc | Ở đâu |
|---|---|
| Bỏ proxy.ts; định tuyến kimngoan.com ↔ admin.kimngoan.com bằng luật tĩnh (redirect/rewrite/header có điều kiện `host`) chạy thẳng trên CDN | `src/lib/host-routing.ts`, `next.config.ts` |
| Link tới **trang động**: rê chuột / chạm là tải trước cả trang (`experimental.dynamicOnHover` + `unstable_dynamicOnHover`). Link tới trang tĩnh giữ nguyên, vì bật cho trang tĩnh sẽ mất bước prefetch thường và làm chậm hơn | `src/components/shared/link.tsx` |
| Link tới các trang danh sách chính (Sản phẩm, Tin tức) và nút Trang trước/Trang sau: tải trước đầy đủ ngay khi hiện trên màn hình (điện thoại không có rê chuột) | `link.tsx`, `pagination.tsx` |
| Trang danh mục: thêm khung chờ (hiện ngay khi bấm) | `(phanbon)/phanbon/danh-muc/[slug]/loading.tsx` |
| Trang danh sách chuyên trang: mọi lệnh đọc độc lập chạy cùng lúc | `(verticals)/[site]/san-pham/page.tsx` |
| Đọc tin tức nhiều trang: song song (như sản phẩm) | `lib/backend/news.server.ts` |
| Đọc công khai phía máy chủ: timeout 8 s, thử lại 1 lần (trước: 15 s × 3 lần ≈ 45 s khi backend sập) | `lib/api/server-transport.ts` |

Toàn bộ public site dùng `import Link from "@/components/shared/link"`; admin dùng `next/link`.
Khi một route đổi giữa tĩnh và động, nhớ sửa regex `DYNAMIC` trong `link.tsx` theo bảng route của `next build`.

## Kết quả mong đợi sau khi deploy

Tính từ số đo thật ở trên (thời gian đợi máy chủ của trang động khoảng 0,37–0,87 s):

| Thao tác | Trước | Sau |
|---|---|---|
| Bấm menu "Sản phẩm" / "Tin tức", nút Trang trước / Trang sau | khung xương rồi đợi 0,37–0,87 s | gần như tức thì (đã tải trước khi link hiện trên màn hình) |
| Máy tính: bấm danh mục, số trang, tìm kiếm | đợi 0,37–0,87 s | rê chuột thường 0,2–0,5 s trước khi bấm, nên phần lớn thời gian đợi bị che hết |
| Điện thoại: chạm danh mục, số trang | đợi 0,37–0,87 s, danh mục không có khung chờ | khung chờ hiện ngay; đợi ít hơn khoảng 0,1 s (tải từ lúc chạm) |
| Trang tĩnh (chi tiết sản phẩm, bài viết, trang chủ) | 0,1–0,2 s | không đổi |

Đo trong sandbox (bản production, backend thật, giả lập độ trễ), so với bản cũ:
máy tính 0,33–0,35 s → 0,05–0,24 s ở các trang động; điện thoại (CPU chậm 4 lần) 0,51–0,90 s → 0,22–0,78 s.

Muốn giảm tiếp mức sàn 0,35 s của trang động thì phải đưa function Vercel về gần người dùng (`"regions": ["hkg1"]`
trong vercel.json). Đổi lại, mỗi lần đọc backend (khi cache hết hạn, và các trang admin) sẽ chậm thêm khoảng 0,2 s,
vì backend vẫn ở Mỹ; tốt nhất là chuyển backend Railway sang châu Á cùng lúc. Việc này **chưa làm**, chờ quyết định.

## Cách đo lại

Script nằm ngoài repo (`/tmp/pw`): `latency.mjs` (bộ giả lập độ trễ), `bench.mjs` (đo chuyển trang bằng Playwright, `PROFILE=desktop|mobile`).
Trên web thật: Chrome DevTools → Network (bỏ "Disable cache"), bấm qua lại các trang danh sách. Sau khi deploy,
Vercel → Observability → Routing Middleware không còn lượt gọi nào.

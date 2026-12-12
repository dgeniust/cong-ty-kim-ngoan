# Hiệu năng chuyển trang (12/2026)

## Nguyên nhân chậm 1–2 s

1. **proxy.ts chạy trên mọi request.** Trên Vercel, proxy là Routing Middleware (Node.js), chạy *trước* lớp cache.
   Matcher cũ khớp mọi đường dẫn, nên mỗi lần mở trang hoặc prefetch đều phải ghé function ở iad1 (Mỹ) trước,
   kể cả trang tĩnh đã nằm sẵn trên CDN. Từ Việt Nam, mỗi lần mất thêm khoảng 0,2–0,3 s, cộng thời gian khởi động
   function nguội.
2. **Trang động chỉ được prefetch khung xương.** Danh sách sản phẩm (?page, bộ lọc), danh mục, danh sách tin, tìm kiếm
   là trang động (ƒ). `<Link>` chỉ tải trước phần loading, nên khi bấm vẫn phải đợi máy chủ ở Mỹ trả trang.
3. **Trang danh sách Lốp xe / Sắt thép gọi backend 2 vòng nối tiếp** khi cache hết hạn (khoảng 0,5 s thay vì 0,25 s).
4. **CPU điện thoại**: trang chủ Phân bón có khoảng 1.450 phần tử, 55 ảnh, 63 SVG. Trên máy tầm trung, riêng việc dựng
   trang mất khoảng 1 s. Không phải lỗi; muốn giảm phải làm gọn trang.

Backend Railway và function Vercel cùng ở `iad1`, nên **không** dời region: sẽ làm chậm mọi lần đọc backend.

## Đã sửa

| Việc | Ở đâu |
|---|---|
| Bỏ proxy.ts; định tuyến kimngoan.com ↔ admin.kimngoan.com bằng luật tĩnh (redirect/rewrite/header có điều kiện `host`) chạy thẳng trên CDN | `src/lib/host-routing.ts`, `next.config.ts` |
| Link tới **trang động**: rê chuột / chạm là tải trước cả trang (`experimental.dynamicOnHover` + `unstable_dynamicOnHover`). Link tới trang tĩnh giữ nguyên, vì bật cho trang tĩnh sẽ mất bước prefetch thường và làm chậm hơn | `src/components/shared/link.tsx` |
| Link tới các trang danh sách chính (Sản phẩm, Tin tức) và nút Trang trước/Trang sau: tải trước đầy đủ ngay khi hiện trên màn hình (điện thoại không có rê chuột) | `link.tsx`, `pagination.tsx` |
| Trang danh sách chuyên trang: mọi lệnh đọc độc lập chạy cùng lúc | `(verticals)/[site]/san-pham/page.tsx` |
| Đọc tin tức nhiều trang: song song (như sản phẩm) | `lib/backend/news.server.ts` |
| Đọc công khai phía máy chủ: timeout 8 s, thử lại 1 lần (trước: 15 s × 3 lần ≈ 45 s khi backend sập) | `lib/api/server-transport.ts` |

Toàn bộ public site dùng `import Link from "@/components/shared/link"`; admin dùng `next/link`.
Khi một route đổi giữa tĩnh và động, nhớ sửa regex `DYNAMIC` trong `link.tsx` theo bảng route của `next build`.

## Kết quả đo

Bản production (`next build` + `next start`) nối backend thật, chạy phía sau bộ giả lập độ trễ Vercel từ Việt Nam:
- request phục vụ từ CDN: +30 ms;
- request phải chạy function ở iad1: +230 ms (bản cũ: mọi request trang vì có proxy; bản mới: chỉ trang động).

Chưa tính thời gian khởi động function nguội, nên trên web thật bản cũ còn chậm hơn số dưới đây.
Mỗi ô là trung vị của 5 lần đo, tính từ lúc bấm/chạm đến khi nội dung trang mới hiện đủ (hết khung xương).

| Chuyển trang | Máy tính trước → sau | Điện thoại* trước → sau |
|---|---|---|
| Phân bón → Sản phẩm | 0,35 → 0,24 s | 0,90 → 0,78 s |
| Sản phẩm → trang 2 | 0,33 → 0,07 s | 0,70 → 0,39 s |
| Sản phẩm → danh mục | 0,34 → 0,10 s | 0,68 → 0,59 s |
| Phân bón → Tin tức | 0,35 → 0,05 s | 0,65 → 0,35 s |
| Lốp xe → Sản phẩm | 0,34 → 0,11 s | 0,84 → 0,70 s |
| Sắt thép → Tin tức | 0,34 → 0,08 s | 0,65 → 0,26 s |
| Trang tổng → Tin tức | 0,33 → 0,05 s | 0,51 → 0,22 s |
| Sản phẩm → chi tiết (tĩnh) | 0,08 → 0,07 s | 0,38 → 0,32 s |
| Trang tổng → Phân bón (tĩnh, nặng) | 0,30 → 0,32 s | 1,6 → 1,1 s (dao động nhiều, chủ yếu do CPU) |

\* Điện thoại: CPU chậm 4 lần, mạng 9 Mbps, chạm rồi bấm. Máy tính: rê chuột 0,25 s rồi bấm.

Lần tải đầu (gõ địa chỉ / mở từ Zalo, Google) của trang tĩnh, theo cùng mô hình: thời gian trả byte đầu tiên 0,26 s → 0,06 s, vì không còn đi qua proxy.

## Cách đo lại

Script nằm ngoài repo (`/tmp/pw`): `latency.mjs` (bộ giả lập độ trễ), `bench.mjs` (đo chuyển trang bằng Playwright, `PROFILE=desktop|mobile`).
Trên web thật: Chrome DevTools → Network (bỏ "Disable cache"), bấm qua lại các trang danh sách. Sau khi deploy,
Vercel → Observability → Routing Middleware không còn lượt gọi nào.

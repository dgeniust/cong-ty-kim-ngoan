# Checklist – những gì website cần nhưng backend chưa có (nhánh `be/intergration-v1.1`)

Từ v1.1, sản phẩm, danh mục và tin tức **chỉ lấy từ backend**, không còn dữ liệu mẫu và không còn dữ liệu cục bộ dự phòng.
Mọi chỗ giao diện cần trường mà backend chưa có đều được **comment trong code** với nhãn `TODO(BE)`.
Muốn xem toàn bộ vị trí: `grep -rn "TODO(BE)" src`.

Khi backend bổ sung một trường: thêm trường đó vào `src/types/api/*`, ánh xạ nó trong `src/lib/backend/catalog.server.ts`
(hoặc `news.server.ts`), rồi bỏ comment các khối `TODO(BE)` tương ứng.

## 1. Sản phẩm phân bón (`site_type = 1`)

| # | Trường cần thêm vào backend | Kiểu gợi ý | Đang dùng ở đâu (đã comment) | Trạng thái |
| --- | --- | --- | --- | --- |
| 1 | `sku` – mã sản phẩm | string | Chi tiết sản phẩm (khối thông tin), JSON-LD | ☐ |
| 2 | `packing` – quy cách đóng gói | string[] | Thẻ sản phẩm, nhãn NPK, chi tiết | ☐ |
| 3 | `origin` – xuất xứ | string | Chi tiết, JSON-LD | ☐ |
| 4 | `ingredients` – thành phần + hàm lượng | {name, value}[] | Chi tiết (bảng Thành phần), nhãn NPK, khối chọn theo cây trồng ở trang chủ phân bón | ☐ |
| 5 | `uses` – công dụng | string[] | Chi tiết (mục Công dụng) | ☐ |
| 6 | `usage` – hướng dẫn sử dụng | string[] | Chi tiết (mục Hướng dẫn sử dụng) | ☐ |
| 7 | `crops` – cây trồng phù hợp | string[] | Chi tiết, nhãn NPK, khối chọn theo cây trồng, tìm kiếm | ☐ |
| 8 | `featured` – bán chạy | → thay bằng `flag` (chuỗi tự nhập ≤ 100 ký tự) | Nhãn góc trên trái thẻ + ảnh chi tiết; sản phẩm có nhãn lên trước ở "Nổi bật" | ☑ (05/12/2026) |
| 9 | `is_new` – hàng mới | → dùng `flag` chứa chữ "mới" | Nhãn "Hàng mới", sắp xếp "Mới nhất" | ☑ (05/12/2026) |

## 2. Sản phẩm lốp xe (`site_type = 3`) / sắt thép (`site_type = 2`)

| # | Trường cần thêm vào backend | Kiểu gợi ý | Đang dùng ở đâu (đã comment) | Trạng thái |
| --- | --- | --- | --- | --- |
| 10 | `brand` – thương hiệu | string | Thẻ sản phẩm, chi tiết, bảng thép, bộ lọc thương hiệu, OG image | ☐ |
| 11 | `sku` | string | Chi tiết, JSON-LD | ☐ |
| 12 | `key_spec` – thông số chính (VD `205/55R16`, `Ø10 – CB300`) | string | Thẻ sản phẩm, chi tiết, tiêu đề SEO, bộ tìm cỡ lốp, bảng thép, máy tính khối lượng | ☐ |
| 13 | `specs` – bảng thông số | {name, value}[] | Chi tiết (Thông số kỹ thuật), thẻ lốp (tải, tốc độ), máy tính khối lượng thép | ☐ |
| 14 | `highlights` – điểm nổi bật | string[] | Chi tiết | ☐ |
| 15 | `art` – kiểu hình minh hoạ khi chưa có ảnh | enum (`tyre`, `rebar`, …) | Hiện dùng mặc định theo chuyên trang | ☐ |
| 16 | `featured`, `is_new` | → `flag` (chuỗi) | Nhãn thẻ sản phẩm, khối bán chạy | ☑ (05/12/2026) |

## 3. Danh mục (cả 3 chuyên trang)

| # | Trường cần thêm vào backend | Đang dùng ở đâu (đã comment) | Trạng thái |
| --- | --- | --- | --- |
| 17 | `description` – mô tả danh mục | Đầu trang danh mục (`/phanbon/danh-muc/…`, `/lopxe/san-pham?nhom=…`), thẻ nhóm lốp, tab nhóm thép, SEO | ☐ |
| 18 | `art` – hình minh hoạ nhóm (lốp/thép) | Thẻ nhóm ở trang chủ lốp xe / sắt thép (hiện dùng mặc định) | ☐ |

## 4. Tin tức (`/api/v1/news`)

| # | Trường cần thêm vào backend | Đang dùng ở đâu (đã comment) | Trạng thái |
| --- | --- | --- | --- |
| 19 | `excerpt` – tóm tắt | Thẻ tin (hub, phân bón, lốp, thép), đầu bài viết, mô tả SEO/chia sẻ | ☐ |
| 20 | `author` – tác giả | Đầu bài viết, JSON-LD | ☐ |
| 21 | `tags` – thẻ chủ đề | Cuối bài viết, tìm kiếm | ☐ |
| 22 | `reading_minutes` (hoặc `content` trong API danh sách) | "x phút đọc" trên thẻ tin (API danh sách không có `content` nên không tính được) | ☐ |
| 23 | `art` – hình minh hoạ khi không có ảnh bìa (lốp/thép) | Thẻ tin, đầu bài viết | ☐ |
| 24 | Ngày đăng do admin chọn (hiện backend tự đặt `published_at`) | Ô "Ngày đăng" trong admin (ẩn với Tin tức) | ☐ |

Nội dung bài viết (đoạn, tiêu đề phụ, danh sách, trích dẫn, ảnh) đã lưu được vào `content` của backend nhờ bộ chuyển đổi
`src/lib/backend/content-codec.ts` (định dạng gần Markdown). Ảnh **chèn giữa bài** chỉ lưu đường dẫn, chưa có API upload riêng.

## 5. Nội dung website (nhánh `be/integration-common-v1`: đã chuyển sang `/api/v1/common`)

| # | Nội dung | Ghi chú | Trạng thái |
| --- | --- | --- | --- |
| 25 | Bài **Giới thiệu** (`/phanbon/gioi-thieu`) | key `web.phanbon.articles` | ☑ |
| 26 | Bài **Dịch vụ** (`/phanbon/dich-vu`) | **Tạm ẩn** (`src/constants/hidden-pages.ts` → `SHOW_PB_SERVICES`) | ☐ |
| 27 | Thông tin chung (hotline, địa chỉ, slogan, SEO từng chuyên trang) | key `web.settings` – Admin → Thông tin chung | ☑ |
| 28 | Nội dung trang chủ hub + 3 chuyên trang, menu, banner, ảnh/video, FAQ… | 17 key `web.*` – Admin → Nội dung website | ☑ |
| 29 | API upload ảnh dùng chung (logo, banner, ảnh SEO, ảnh chèn bài) | Website không lưu ảnh nữa (nhánh `auth/v1`): các ô này tạm chỉ nhận đường dẫn ảnh. Ảnh sản phẩm / ảnh bìa tin tức gửi thẳng lên backend | ☐ |

## 6. Mức độ phủ API (37/37 thao tác trong OpenAPI đã dùng)

| Endpoint | Dùng trong website/admin | Kiểm tra bằng script |
| --- | --- | --- |
| `POST /admin/auth/login` | Đăng nhập admin (Server Action) | ✓ |
| `POST /admin/auth/refresh` | `proxy.ts`, BFF, server transport (single-flight) | ✓ |
| `POST /admin/auth/change-password` | Admin → Tài khoản | ✓ (không đổi mật khẩu thật) |
| `GET /admin/auth/login-history` | Admin → Tài khoản | ✓ |
| `GET /categories` (phẳng + `tree=true`) | Menu, danh mục, admin | ✓ |
| `GET /categories/{slug}` | Có service, website lọc từ danh sách | ✓ |
| `GET /categories/{slug}/children` | Có service, chưa dùng trên giao diện | ✓ |
| `GET /admin/categories/check-slug` | Admin → Danh mục (kiểm tra trực tiếp) | ✓ |
| `POST/PUT/DELETE /admin/categories…` | Admin → Danh mục | ✓ (`--write`) |
| `GET /products`, `GET /products/{slug}` | Website, admin | ✓ |
| `GET /admin/products/{id}` | Lưu sản phẩm (lấy `image_items`) | ✓ |
| `GET /admin/products/check-slug` | Có service; form sản phẩm báo trùng slug qua lỗi 409 khi lưu | ✓ |
| `POST/PUT/DELETE /admin/products…` | Admin → Sản phẩm (ảnh + `image_plan`) | ✓ (`--write`) |
| `GET /news`, `GET /news/{slug}` | Website | ✓ |
| `GET /admin/news`, `GET /admin/news/{id}` | Admin → Bài viết | ✓ |
| `GET /admin/news/check-slug` | Có service; form bài viết báo trùng slug qua lỗi 409 khi lưu | ✓ |
| `POST/PUT/DELETE /admin/news…` | Admin → Bài viết (JSON / multipart + ảnh bìa) | ✓ (`--write`) |
| `GET /health` | Admin → Tổng quan (ô "Backend đang hoạt động") | ✓ |
| `POST /contact-messages` | 4 form liên hệ (hub, `/phanbon` "gọi lại cho tôi", `/phanbon/lien-he`, `/lopxe|satthep/lien-he`), gửi thẳng từ trình duyệt (`components/shared/contact/use-contact-submit.tsx`) | ✓ (422 khi đọc, 201 với `--write`) |
| `GET /admin/contact-messages` (lọc `site_id`, `is_read`, `period`, `phone_number`) | Admin → Lời nhắn liên hệ, số chưa xem ở thanh bên | ✓ |
| `GET /admin/contact-messages/{id}` | Có service (danh sách đã đủ dữ liệu để hiển thị) | ✓ |
| `PATCH /admin/contact-messages/{id}` | Tự đánh dấu đã xem khi mở; nút "Đánh dấu chưa xem" | ✓ (`--write`) |
| `DELETE /admin/contact-messages/{id}` | Nút "Xoá" trong Admin → Lời nhắn liên hệ | ✓ (`--write`) |
| `GET /common`, `GET /common/{key}`, `POST/PUT/DELETE /admin/common…` | Toàn bộ nội dung website (`lib/common/*`, Admin → Nội dung website, Thông tin chung, Nội dung chuyên trang, Bài viết) | ✓ (`--write` tạo key tạm rồi xoá) |

> Lưu ý build: vì không còn dữ liệu mẫu, `next build` cần gọi được backend (trang chủ hub và các trang tĩnh lấy dữ liệu
> lúc build). Nếu backend không phản hồi trong lúc build, build sẽ lỗi; bản deploy cũ vẫn chạy.

### Chạy kiểm tra với backend thật

```bash
# chỉ đọc (không tạo/sửa gì)
KN_ADMIN_USER=admin KN_ADMIN_PASS='<mật khẩu>' node tools/api-smoke/check.mjs

# đọc + ghi: tạo bản ghi tạm "kn-smoke-<thời gian>" rồi tự xoá
KN_ADMIN_USER=admin KN_ADMIN_PASS='<mật khẩu>' node tools/api-smoke/check.mjs --write
```

## Đề xuất thêm (05/12/2026 – trang pháp lý)

- [ ] **Tự động xoá lời nhắn liên hệ sau 06 tháng** (job định kỳ, vd hằng ngày `DELETE … WHERE created_at < now() - interval '6 months'`).
  Chính sách bảo mật trên web đã cam kết điều này; hiện admin phải bấm nút xoá ở trang Lời nhắn liên hệ.
- [ ] (Tuỳ chọn) trường riêng `consent_version` cho lời nhắn – hiện lưu trong `content` ("Chính sách bảo mật: Đã đồng ý (bản …)").

## Đề xuất thêm (05/12/2026 – sản phẩm nháp)

- [ ] `GET /api/v1/products` và `/products/{slug}` công khai **không trả sản phẩm nháp** (hoặc thêm `?is_published=true`);
  thêm bộ lọc `is_published` cho admin. Hiện web tự lọc, nhưng ai gọi API trực tiếp vẫn thấy nháp.
- [ ] API cập nhật / tạo hàng loạt (vd `PATCH /admin/products/publish` nhận danh sách id) – hiện web gọi từng sản phẩm.
- [ ] API sao chép ảnh giữa sản phẩm (nhân bản không phải tải lại ảnh).

## Tìm kiếm (07/12/2026)
- ☑ `GET /api/v1/products?name=` và `GET /api/v1/news?title=` đã có, web dùng ở `/phanbon/tim-kiem` và `?q=` của lốp xe/sắt thép.
- ☐ Đề xuất: tìm **không dấu** (PostgreSQL `unaccent`): hiện "phan bon" không ra "Phân bón"; web đang bù bằng kết quả "gần đúng" khi backend trả 0.
- ☐ Đề xuất: tìm theo **từng từ** và cả mô tả ngắn / tên danh mục ("NPK cà phê" hiện không khớp tên nào).
- ☐ Đề xuất: lọc bỏ bản nháp (`is_published=false`) ở API công khai – tổng số `total` hiện đếm cả nháp.

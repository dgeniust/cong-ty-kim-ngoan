# Checklist: phần chưa hoàn thiện, dữ liệu mẫu và giá trị gán cứng

Cập nhật 09/12/2026 · nhánh `fe/search-category-v2`

Ký hiệu: ☑ xong · ☐ còn phải làm · **[Admin]** chỉ cần nhập trong admin · **[BE]** cần backend · **[FE]** cần sửa code web.

## 1. Đã nối API (không còn mock)

- ☑ Sản phẩm, danh mục, tin tức, liên hệ: đọc/ghi qua API backend.
- ☑ Tìm kiếm sản phẩm `?name=` và tin tức `?title=`:
  - ô tìm tức thì trên header của trang chủ, Phân bón, Lốp xe, Sắt thép;
  - các trang kết quả `/tim-kiem`, `/phanbon/tim-kiem`, `/[site]/san-pham?q=`;
  - ô tìm ở các trang tin tức (`/tin-tuc`, `/phanbon/tin-tuc`, `/lopxe|satthep/tin-tuc`) và trang danh sách sản phẩm phân bón.
- ☑ Nhóm sản phẩm ở đầu trang Phân bón ("Sản phẩm đang bán") và menu bên trái mục "03 Sản phẩm" lấy từ `GET /api/v1/categories`. Danh mục cha là nhóm, danh mục con là các nút.
- ☑ Menu "Sản phẩm" của trang chủ (hub), từng ngành: liên kết danh mục lấy từ API. Trước đây là link gán cứng tới các danh mục không tồn tại (404).
- ☑ "Bác sĩ cây trồng": link gợi ý tới danh mục không còn trên backend tự chuyển sang trang tìm kiếm, không ra 404.
- ☑ Nội dung trang (chữ, ảnh, menu, cài đặt) lưu ở backend (`/api/v1/common`, 17 khoá), sửa trong Admin → Nội dung website.
- ☑ Trang Giới thiệu của Phân bón đã bỏ:
  - link cũ chuyển 308 về `/phanbon#gioi-thieu`;
  - menu và footer đã lưu tự ẩn link;
  - nút "Câu chuyện Kim Ngoan" trỏ về `/#gioi-thieu`;
  - admin không cho tạo bài mới vào chuyên mục này.

## 2. Dữ liệu mẫu còn trên hệ thống thật (cần sửa trong admin)

- ☐ **[Admin]** Email công ty đang là `kimngoanpb@gmail.com`, Facebook là `https://facebook.com` (Admin → Cài đặt, và Nội dung trang Phân bón). Web tự ẩn email `example.com`, nhưng link Facebook vẫn hiện.
- ☐ **[Admin]** Chưa nhập Mã số thuế và link "Đã thông báo Bộ Công Thương".
- ☐ **[Admin]** 4 bài mẫu Giới thiệu/Dịch vụ (Phân bón) dùng ảnh tạm `/tmp-img.jpg`. Hai trang này đang ẩn/bỏ; nên xoá các bài này hoặc thay ảnh thật.
- ☐ **[Admin]** Danh mục thử trên backend: "phân bón đạt pigggyu" (`phan-bon-dat-an-nam-pia`). Đổi tên/xoá, rồi tạo đủ danh mục thật cho Phân bón, Lốp xe, Sắt thép (Lốp xe và Sắt thép hiện chưa có danh mục nào).
- ☐ **[Admin]** Sản phẩm Aliette 800 WG (thuốc BVTV) đang nằm trong danh mục "Phân bón". Cần danh mục "Thuốc bảo vệ thực vật".
- ☐ **[Admin]** Số liệu giới thiệu ("10+ năm", "5.000+ nhà vườn"…) ở Nội dung trang: kiểm tra lại cho đúng thực tế.
- ☐ **[Admin]** Ảnh minh hoạ theo danh mục của Lốp xe/Sắt thép được gắn theo slug mẫu (`xe-du-lich`, `thep-hinh`…; `constants/*-media.ts`). Danh mục thật có slug khác thì hiện ảnh mặc định. Đặt slug danh mục trùng các slug mẫu, hoặc nhờ dev map lại.

## 3. Cần backend bổ sung (web đang ẩn hoặc dùng tạm)

| Việc | Ảnh hưởng hiện tại |
|---|---|
| ☐ **[BE]** Tìm không dấu (`unaccent`) và theo từng từ | Web bù bằng kết quả "gần đúng" khi backend trả 0 |
| ☐ **[BE]** Lọc bản nháp ở API công khai | `total` đếm cả nháp; web phải tự lọc |
| ☐ **[BE]** Mô tả danh mục (`description`) | Trang danh mục chưa có đoạn giới thiệu |
| ☐ **[BE]** Sản phẩm: SKU, thương hiệu, quy cách đóng gói, thành phần (N-P-K), cây trồng phù hợp, xuất xứ, thông số chính (lốp/thép) | Các khối này đang ẩn (comment `TODO(BE)`); bộ lọc thương hiệu Lốp/Thép rỗng |
| ☐ **[BE]** Tin tức: tóm tắt (excerpt), tác giả, thẻ, thời gian đọc | Thẻ tin chưa có đoạn tóm tắt |
| ☐ **[BE]** Tự xoá liên hệ sau 6 tháng | Admin phải bấm xoá tay (đã có nhắc) |
| ☐ **[BE]** Gắn tên miền riêng cho bucket ảnh R2 (thay `*.r2.dev`) | `r2.dev` bị giới hạn tốc độ, không có cache CDN |

## 4. Gán cứng trong code (giá trị mặc định / cần dev)

- ☐ **[FE]** `src/lib/image-hosts.ts`: host ảnh R2 gán cứng. Đổi khi backend đổi bucket/tên miền.
- ☐ **[FE]** `src/lib/verticals.ts`, `src/lib/content/default-content.ts`, `src/constants/*`: giá trị mặc định khi backend chưa có khoá nội dung. Hiện cả 17 khoá đã lưu nên web dùng dữ liệu backend; các file này chỉ là dự phòng.
- ☐ **[FE]** `src/lib/mock/articles.ts`: tên/mô tả của 3 chuyên mục bài viết Phân bón và bài mẫu mặc định (chỉ dùng khi khoá `web.phanbon.articles` trống).
- ☐ **[FE]** `src/components/phanbon/hero-search.tsx`, `pb-hero.tsx`: chữ tiêu đề trang Phân bón đã nằm trong Nội dung website; chỉ các nhãn giao diện là gán cứng.
- ☑ **[FE]** Admin → Thông tin chung đã lưu ở backend (`web.settings`); đã gỡ nhãn cũ `localOnly`.
- ☐ **[FE]** "Dịch vụ" (`/phanbon/dich-vu`) đang ẩn tạm bằng `SHOW_PB_SERVICES = false` (`src/constants/hidden-pages.ts`).

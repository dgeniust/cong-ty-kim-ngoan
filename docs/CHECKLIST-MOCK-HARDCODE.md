# Checklist: dữ liệu mẫu (mock), dự phòng (fallback) và giá trị gán cứng

Cập nhật 09/12/2026 · nhánh `chore/remove-mock`

Ký hiệu: ☑ xong · ☐ còn phải làm · **[Admin]** chỉ cần nhập trong admin · **[BE]** cần backend · **[FE]** cần sửa code web.

> **Lưu ý quan trọng:** backend thật đã lưu đủ 17 khoá nội dung (`/api/v1/common`), phần lớn được nạp từ nội dung mẫu ban đầu.
> Code chỉ tắt mẫu **dự phòng trong web**. Chữ/ảnh mẫu **đã lưu trên backend** vẫn hiện cho tới khi sửa hoặc xoá trong
> Admin → Nội dung website. Muốn xem web khi không còn mẫu: chạy với backend chưa có nội dung (xem mục 6).

> **Cập nhật 13/12/2026 – web chỉ đọc từ backend.** Đã bỏ công tắc `SHOW_SAMPLE_CONTENT` (`src/constants/sample-content.ts`).
> Với **mọi** khoá nội dung (kể cả Thông tin chung, barem thép, chữ trang sản phẩm), khi backend chưa lưu, lưu sai hoặc không
> truy cập được (và không có bản chụp lúc build) thì web hiện **trống**, không lấy chữ từ code. Ô nào backend thiếu cũng để trống,
> không tự điền từ code. Giá trị `default` trong code chỉ còn làm khuôn cho form admin.
> Admin: nút "Khôi phục mặc định" → "Xoá nội dung nhóm này"; "Lưu mặc định lên hệ thống" → "Tạo nhóm còn thiếu" (tạo nhóm trống).
> Code chỉ giữ phần khung: mã ngành, đường dẫn `/phanbon|/lopxe|/satthep`, màu chủ đạo, nhãn nút/tiêu đề giao diện, văn bản pháp lý.

## 1. Công tắc chung (lịch sử – đã bỏ)

- ☑ `src/constants/sample-content.ts`: `SHOW_SAMPLE_CONTENT = false`. Đổi thành `true` để bật lại toàn bộ nội dung mẫu.
- ☑ Khi tắt, khoá nội dung mẫu chưa lưu (hoặc lưu sai) trên backend sẽ dự phòng bằng **giá trị rỗng cùng cấu trúc**
  (`emptyLike` trong `src/lib/common/shape.ts`, `fallbackOf` trong `src/lib/common/registry.ts`), không dùng chữ mẫu.
- ☑ Admin → Nội dung website:
  - mở khoá chưa lưu: ô trống, không còn điền sẵn chữ mẫu;
  - "Khôi phục mặc định" của khoá mẫu: về rỗng;
  - tự lưu khoá còn thiếu (`seedMissingWebContent`): bỏ qua khoá mẫu.

## 2. Đã bỏ (comment / tắt) – nội dung mẫu

| Đã tắt | Khoá / tệp | Khi trống, web hiện |
|---|---|---|
| ☑ Trang chủ: ảnh bìa, số liệu, giới thiệu, cam kết, khối sản phẩm, CTA, tin tức, liên hệ | `web.hub.home` (`constants/hub-home.ts`) | "Chưa có nội dung ảnh bìa trang chủ", "Chưa có nội dung khối sản phẩm", tiêu đề → "Chưa có nội dung", ảnh → "Chưa có ảnh"; khung trích dẫn và nhãn rỗng bị ẩn |
| ☑ Menu trang chủ | `web.hub.nav` | Menu ngành vẫn có danh mục từ API |
| ☑ Phân bón: nội dung trang, ảnh & video, bài mẫu | `web.phanbon.content`, `web.phanbon.media`, `web.phanbon.articles` | Video → "Chưa có video.", ảnh → "Chưa có ảnh", tiêu đề → "Chưa có nội dung" |
| ☑ Bác sĩ cây trồng | `web.phanbon.plant-doctor` | "Chưa có nội dung tra cứu triệu chứng." |
| ☑ Lốp xe: nội dung, ảnh & video, 3 mức lốp, bài mẫu | `web.lopxe.content`, `web.lopxe.media`, `web.lopxe.tyre-tiers`, `web.lopxe.articles` | Khu ảnh cửa hàng → "Chưa có ảnh.", video → "Chưa có video.", tiêu đề → "Chưa có nội dung" |
| ☑ Sắt thép: nội dung, ảnh & video, bài mẫu | `web.satthep.content`, `web.satthep.media`, `web.satthep.articles` | Như Lốp xe |
| ☑ Ảnh đầu các trang con (Sản phẩm, Tin tức, Liên hệ) | `web.pages.heads` | Không có ảnh đầu trang |
| ☑ Nhóm danh mục "viết tay" ở trang Phân bón khi backend chưa có danh mục | `cmsCategoryGroups` (`src/lib/products/category-groups.ts`, đã comment) | "Chưa có danh mục sản phẩm." |
| ☑ Ảnh cây trồng (cà phê, sầu riêng…) thay cho sản phẩm chưa có ảnh ở khối sản phẩm trang chủ | `CROP_IMAGE` / `cropImage` (`src/lib/hub/home.ts`) | Hình vẽ sản phẩm (`art`) |
| ☑ Link Facebook mẫu `https://facebook.com` | `src/lib/verticals.ts`, `src/lib/content/default-content.ts` (đã comment) | Ẩn nút Facebook |

## 3. Fallback vẫn đang dùng (giữ lại có chủ ý)

- ☐ **[Admin]** `web.settings` (Thông tin chung: tên công ty, số điện thoại, địa chỉ, giờ mở cửa…): vẫn dự phòng bằng `src/lib/verticals.ts` vì là thông tin thật; thiếu thì web không gọi/chỉ đường được. Kiểm tra lại cho đúng.
- ☐ **[Admin]** `web.satthep.calculator` (barem kg/m, hệ số ước tính): là cấu hình kỹ thuật, giữ mặc định.
- ☑ `web.product.detail`: khi chưa lưu chỉ giữ nhãn nút; cam kết dịch vụ, câu hỏi thường gặp và dải kêu gọi mẫu đã bỏ (khối trống tự ẩn). Nhập nội dung thật trong admin.
- ☑ Ảnh lỗi/thiếu (`SmartImage`): logo KN mờ; nếu chưa có ảnh thì kèm chữ "Chưa có ảnh". Ảnh lỗi được tải lại 1 lần trước khi hiện khung này.
- ☑ Tìm kiếm "gần đúng" (`src/lib/search/server.ts`): khi backend trả 0 kết quả, web tự tìm không dấu trên **dữ liệu thật** (chỉ hiện nhãn "gần đúng" khi có kết quả).
- ☑ Bác sĩ cây trồng: link tới danh mục không còn trên backend → trang tìm kiếm (không ra 404).
- ☑ Nút "Xem tất cả bài viết" ở trang chủ: nhãn giao diện mặc định khi chữ trống.
- ☑ **[FE]** (13/12/2026) Đã xoá `src/lib/mock/` (4 bài mẫu Giới thiệu/Dịch vụ). Bài viết của cả 3 chuyên trang mặc định là danh sách rỗng, kể cả khi bật `SHOW_SAMPLE_CONTENT`. Tên/mô tả 3 chuyên mục chuyển sang `src/constants/article-sections.ts` (nhãn giao diện).
- ☑ **[FE]** (13/12/2026) Sản phẩm: bỏ hẳn ảnh cây trồng mẫu thay ảnh sản phẩm (`CROP_IMAGE`, `src/lib/hub/home.ts`) và nhóm danh mục viết tay (`cmsCategoryGroups`, đã comment). Sản phẩm, danh mục chỉ lấy từ backend.
- ☐ **[FE]** Chữ giao diện gán cứng trong component ("Theo cây trồng", "Gửi ảnh cho kỹ thuật viên", nhãn biểu mẫu…): là nhãn giao diện, không phải nội dung mẫu.

## 4. Dữ liệu mẫu còn trên hệ thống thật (cần sửa trong admin)

- ☐ **[Admin]** Toàn bộ chữ/ảnh đã lưu ở 14 khoá mẫu (mục 2): xem lại và thay bằng nội dung thật, hoặc xoá trống để web hiện "Chưa có nội dung".
- ☐ **[Admin]** Facebook trong Admin → Thông tin chung và Nội dung trang Phân bón vẫn có thể là `https://facebook.com`: nhập trang thật hoặc xoá.
- ☐ **[Admin]** Chưa nhập Mã số thuế và link "Đã thông báo Bộ Công Thương".
- ☐ **[Admin]** 4 bài mẫu Giới thiệu/Dịch vụ (Phân bón) dùng ảnh tạm `/tmp-img.jpg`: xoá hoặc thay ảnh thật.
- ☐ **[Admin]** Danh mục thử "phân bón đạt pigggyu" (`phan-bon-dat-an-nam-pia`): đổi tên/xoá; tạo danh mục thật cho Phân bón, Lốp xe, Sắt thép (Lốp xe, Sắt thép chưa có danh mục).
- ☐ **[Admin]** Aliette 800 WG (thuốc BVTV) đang ở danh mục "Phân bón": cần danh mục "Thuốc bảo vệ thực vật".
- ☐ **[Admin]** Ảnh minh hoạ theo danh mục Lốp xe/Sắt thép gắn theo slug mẫu (`xe-du-lich`, `thep-hinh`…; `constants/*-media.ts`). Đặt slug trùng hoặc nhờ dev map lại.

## 5. Cần backend bổ sung

| Việc | Ảnh hưởng hiện tại |
|---|---|
| ☐ **[BE]** Tìm không dấu (`unaccent`) và theo từng từ | Web bù bằng kết quả "gần đúng" |
| ☐ **[BE]** Lọc bản nháp ở API công khai | `total` đếm cả nháp; web tự lọc |
| ☐ **[BE]** Mô tả danh mục (`description`) | Trang danh mục chưa có đoạn giới thiệu |
| ☐ **[BE]** Sản phẩm: SKU, thương hiệu, quy cách, thành phần N-P-K, cây trồng, xuất xứ, thông số lốp/thép | Các khối này đang ẩn (`TODO(BE)`) |
| ☐ **[BE]** Tin tức: tóm tắt, tác giả, thẻ, thời gian đọc | Thẻ tin chưa có tóm tắt |
| ☐ **[BE]** Tự xoá liên hệ sau 6 tháng | Admin xoá tay |
| ☐ **[BE]** Tên miền riêng cho bucket ảnh R2 | `r2.dev` bị giới hạn tốc độ |

## 6. Gán cứng trong code và cách kiểm tra

- ☐ **[FE]** `src/lib/image-hosts.ts`: host ảnh R2 gán cứng.
- ☐ **[FE]** "Dịch vụ" (`/phanbon/dich-vu`) ẩn bằng `SHOW_PB_SERVICES = false` (`src/constants/hidden-pages.ts`).
- Kiểm tra khi không có nội dung: chạy `next dev` với `API_ORIGIN` trỏ tới một backend có `common` rỗng. Đã kiểm tra `/`, `/phanbon`, `/lopxe`, `/satthep`, các trang Liên hệ, Sản phẩm, Tin tức, Tìm kiếm: không lỗi, khối trống hiện thông báo.

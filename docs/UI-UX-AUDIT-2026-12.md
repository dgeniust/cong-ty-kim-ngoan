# Rà soát UI/UX, hiệu năng, SEO – 11/12/2026

Cách rà: bản production (`next build` + `next start`) với backend thật, chỉ đọc. Gồm 20 trang × 2 cỡ màn hình (1440 px và 390 px), axe-core (WCAG 2 A/AA + best-practice), kiểm tra 56 link nội bộ, đo dung lượng tải.
Lưu ý: môi trường rà chặn kho ảnh R2 và Google Maps, nên ảnh sản phẩm và bản đồ hiện trống. Đây không phải lỗi của web.

## Đã sửa trong đợt này

- [x] Ô "Sắp xếp" không có tên trên điện thoại (axe *critical*: nhãn bị ẩn dưới 640 px) → thêm `aria-label`.
- [x] Bản vẽ thép (Sắt thép) cuộn ngang nhưng bàn phím không tới được → cho focus được, có tên vùng.
- [x] Số đếm ở các tab Tìm kiếm thiếu tương phản (opacity 75 %) → bỏ làm mờ.
- [x] Nút nổi Facebook/Zalo/lên đầu trang nằm ngoài vùng landmark (38 trang) → bọc `<aside aria-label="Liên hệ nhanh">`.
- [x] Ảnh banner đã lưu nhưng để trống (`src: ""`) khiến trình duyệt tải lại cả trang → coi như không có ảnh.
- [x] Danh sách sản phẩm cho khách: 20/trang (4 cột × 5 hàng). Lốp xe/Sắt thép trước đây không phân trang, nay đã có.
- [x] Bộ chuyển trang rút gọn `1 … 4 5 6 … 12`. Trước đây hiện mọi số trang, nhiều trang sẽ tràn trên điện thoại.
- [x] Admin sản phẩm: 15/trang, mặc định Mới nhất, đổi tab hoặc bộ lọc thì về trang 1.

## Nên làm – ưu tiên cao

- [x] (13/12/2026: thay bằng video riêng `kn-hero-*`: 540p 2,9 MB cho điện thoại, 720p 4,8 MB, 1080p 8 MB chỉ cho màn ≥ 1280 px) **Video đầu trang Phân bón nặng 10 MB** (`/videos/pb-hero-720.mp4`). Trang `/phanbon` tải 11–13 MB, mất khoảng 20 s ở mạng chậm. Nén lại H.264 720p CRF ~28, không tiếng, để còn ≤ 2,5 MB.
- [ ] **Video Lốp xe lấy từ máy chủ ngoài** (`assets.mixkit.co`, 4,9 MB). Web phụ thuộc vào máy chủ ngoài: chậm hoặc mất là trang trống, và không kiểm soát được cache. Nên tải về `public/videos` hoặc R2, nén như trên.
- [ ] **Nội dung mẫu còn lưu trong backend**: chi tiết sản phẩm vẫn hiện "Hàng chính hãng 100%", FAQ, cam kết…; Facebook = `https://facebook.com`. Vào Admin → Nội dung website để sửa thành nội dung thật hoặc xoá.
- [x] **Backend công khai trả cả bản nháp**: backend đã sửa (11/12). Trang khách chia trang bằng backend, chỉ danh mục cha có danh mục con còn gộp ở web (`category_id` chưa lấy danh mục con). Admin dùng `/admin/products`.

## Nên làm – trung bình

- [ ] **Vùng bấm nhỏ trên điện thoại** (< 32 px chiều cao): breadcrumb (19 px), link chân trang Chính sách/Điều khoản (24 px), link chuyển ngành ở header Lốp xe/Sắt thép (20 px), số điện thoại ở khối liên hệ (21–27 px), "Xoá tất cả bộ lọc" (19 px). Khuyến nghị ≥ 44 px (thêm `py-2`/`min-h-11`, không cần đổi cỡ chữ).
- [ ] **Ảnh dưới màn đầu bị tải sớm / ảnh màn đầu để lazy**: trang chủ để lazy cả ảnh slide 2–3 (1920 px, ~370 KB mỗi ảnh) dù đang chồng ở màn đầu. Chỉ tải slide kế tiếp khi carousel sắp chuyển.
- [ ] **Ảnh thẻ sản phẩm dùng `/_next/image` với URL R2 gốc**: nếu R2 chậm thì bộ tối ưu ảnh trả 500 và thẻ trống. Nên có ảnh thay thế khi lỗi (`onError` → khung "Chưa có ảnh"), giống khi sản phẩm không có ảnh.
- [ ] **Lọc theo nhãn trên điện thoại**: khi có nhiều nhãn, hàng chip dài xuống nhiều dòng. Nên cuộn ngang một dòng giống hàng danh mục.

## Nên làm – thấp / để sau

- [ ] Logo header tải lazy (27 px, SVG nhẹ). Nên `eager` cho đúng chuẩn LCP, ảnh hưởng nhỏ.
- [ ] Trang danh mục có cả hàng chip danh mục (trên) và hàng "Danh mục con". Trên điện thoại hai hàng sát nhau dễ rối, nên gộp hoặc đổi kiểu hiển thị.
- [ ] Admin: chọn sản phẩm ở trang 1 rồi sang trang 2 vẫn giữ lựa chọn (đúng ý), nhưng chưa có nút "Chọn tất cả N kết quả lọc".

## Đạt

- SEO: mọi trang có đúng 1 `<h1>`, title 15–65 ký tự, mô tả 60–170 ký tự, có canonical và JSON-LD; trang không tồn tại trả 404 thật.
- Không tràn ngang ở 390 px; 56 link nội bộ không link nào lỗi; không lỗi JavaScript.
- Thời gian tải trang ngoài các trang có video: 0,8–1,9 s (máy chủ cục bộ). HTML 170–340 KB.

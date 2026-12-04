# Ghi chú – nhánh `be/integration-common-v1` (04/12/2026)

**Mục tiêu:** mọi nội dung trên website (thông tin công ty, slogan, banner, menu, ảnh và video, chữ của từng khối,
FAQ…) đều do admin sửa được, và được **lưu trong DB của backend** dưới dạng key – value qua API `/api/v1/common`.
Website không còn lưu gì trên máy chủ của nó.

Nhánh này tách ra từ `auth/v1`, nên đã có sẵn phần đăng nhập do backend xử lý.

---

## 1. 17 key nội dung (`web.*`)

| Key | Nội dung | Giá trị mặc định nằm ở | Sửa ở đâu trong Admin |
| --- | --- | --- | --- |
| `web.settings` | Tên công ty, **slogan**, hotline, địa chỉ, giờ mở cửa, Zalo/Facebook; tên, tagline, SĐT, SEO của 3 chuyên trang | `lib/verticals.ts`, `lib/settings/defaults.ts` | Thông tin chung |
| `web.hub.home` | Trang chủ: **banner** từng ngành (ảnh, slogan 2 dòng, mô tả, nút), số liệu, giới thiệu, cam kết, khối sản phẩm, khối báo giá, tiêu đề tin tức và liên hệ | `constants/hub-home.ts` | Nội dung website → Trang chủ |
| `web.hub.nav` | Menu trang chủ (mục, ảnh, liên kết) và liên kết nhanh ở chân trang | `constants/hub-nav.ts` | Nội dung website → Menu trang chủ |
| `web.phanbon.content` | Trang Phân bón: logo, menu, banner, các khối, chân trang | `lib/content/default-content.ts` | Nội dung chuyên trang → Phân bón |
| `web.phanbon.media` | Video đầu trang, video và mẹo "Bón đúng cách", dải ảnh cây trồng | `constants/phanbon-media.ts` | Nội dung website |
| `web.phanbon.plant-doctor` | Bác sĩ cây trồng: vùng, triệu chứng, nguyên nhân, cách xử lý | `constants/plant-doctor.ts` | Nội dung website |
| `web.phanbon.articles` | Bài Giới thiệu / Dịch vụ | `lib/mock/articles.ts` | Bài viết → Phân bón |
| `web.lopxe.content` | Trang Lốp xe: banner và các khối | `lib/data/lopxe.ts` | Nội dung chuyên trang → Lốp xe |
| `web.lopxe.media` | Ảnh và video trang Lốp xe, chữ đi kèm | `constants/lopxe-media.ts` | Nội dung website |
| `web.lopxe.tyre-tiers` | 3 hạng lốp (tên, thương hiệu, điểm so sánh…) | `constants/vertical-extras.ts` | Nội dung website |
| `web.lopxe.articles` | Bài viết riêng (Lốp xe) | (trống) | Bài viết → Lốp xe |
| `web.satthep.content` | Trang Sắt thép: banner và các khối | `lib/data/satthep.ts` | Nội dung chuyên trang → Sắt thép |
| `web.satthep.media` | Ảnh và video trang Sắt thép, chữ đi kèm | `constants/satthep-media.ts` | Nội dung website |
| `web.satthep.calculator` | Hệ số ước tính khối lượng thép | `constants/vertical-extras.ts` | Nội dung website |
| `web.satthep.articles` | Bài viết riêng (Sắt thép) | (trống) | Bài viết → Sắt thép |
| `web.pages.heads` | **Banner** (ảnh dải tiêu đề) của các trang con: Sản phẩm, Tin tức, Liên hệ… | `constants/page-heads.ts` | Nội dung website |
| `web.product.detail` | Trang chi tiết sản phẩm: chữ khối báo giá, cam kết, FAQ, dải kêu gọi | `constants/product-detail.ts` | Nội dung website |

Mỗi giá trị mặc định ở trên đều có một comment **"⚠ Editable / ⚠ DEFAULT … common key …"**:
- Giá trị trong code chỉ dùng khi key chưa được lưu, hoặc khi không kết nối được backend.
- Khi admin đã lưu, giá trị trên backend **thay thế** giá trị trong code.

Sản phẩm, danh mục, tin tức và lời nhắn liên hệ vẫn dùng API riêng của chúng, không nằm trong `/common`.

---

## 2. Checklist những việc đã làm, ở đâu

- [x] **Tạo nhánh** `be/integration-common-v1` (tách từ `auth/v1`).
- [x] **Tích hợp API common:**
  - `src/services/common.service.ts` có đủ 5 endpoint:
    - `GET /common` và `GET /common/{key}` (công khai);
    - `POST`, `PUT`, `DELETE /admin/common` (cần token).
  - Kiểu dữ liệu nằm ở `src/types/api/common-kv.types.ts`.
- [x] **Danh sách key** (registry): `src/lib/common/registry.ts` gồm 17 nhóm; mỗi nhóm có tên, mô tả, giá trị mặc định, schema và màn hình sửa.
- [x] **Kiểm tra dữ liệu:** `src/lib/common/shape.ts` tự tạo schema Zod theo đúng hình dạng của giá trị mặc định.
  - Giá trị đã lưu sai kiểu thì bị bỏ qua: trang dùng mặc định và log ghi một dòng `[ WARNING ]`.
  - Khi code có trường mới, trường đó vẫn hiện, vì giá trị đã lưu được gộp lên trên giá trị mặc định.
- [x] **Đọc phía máy chủ** (`src/lib/common/server.ts`):
  - Mỗi lần render chỉ gọi **1 request** `GET /api/v1/common`, cache 300 giây với tag `common`.
  - Admin vừa lưu là cache được làm mới ngay.
  - Backend lỗi thì trang dùng nội dung mặc định, không bị sập.
- [x] **Ghi phía trình duyệt admin** (`src/lib/common/client.ts`):
  - Kiểm tra dữ liệu, rồi `PUT` nếu key đã có, hoặc `POST` nếu chưa có.
  - Khôi phục mặc định = `DELETE`.
  - **"Lưu mặc định lên hệ thống"**: ghi toàn bộ key còn thiếu vào DB.
- [x] **Màn hình mới Admin → Nội dung website** (`/admin/noi-dung-web`):
  - Danh sách 17 nhóm, chia theo khu vực, kèm trạng thái "Đã lưu" hoặc "Mặc định".
  - Form tự sinh theo dữ liệu (`components/admin/common-editor/json-form.tsx` và `labels.ts`):
    - chữ, đường dẫn ảnh có ảnh xem trước, số, bật/tắt;
    - danh sách có thể thêm, xoá, đổi thứ tự;
    - các trường kỹ thuật (`id`, `icon`, `kind`, `zone`) bị khoá.
- [x] **Các màn hình sửa có sẵn** giờ lưu thẳng lên `/common`:
  - Thông tin chung (`settings-form.tsx`);
  - Nội dung Phân bón (`content-editor.tsx`);
  - Nội dung Lốp xe và Sắt thép (`catalog-content-form.tsx`);
  - Bài Giới thiệu / Dịch vụ (`lib/admin/local-articles.ts`).
- [x] **Các trang công khai** đọc từ `/common`:
  - Trang chủ hub: banner/slogan, số liệu, giới thiệu, cam kết, sản phẩm, báo giá, tin tức, liên hệ, menu header và footer.
  - Trang Phân bón: video, mẹo bón phân, dải ảnh cây trồng, bác sĩ cây trồng.
  - Trang Lốp xe: ảnh, video, chữ, hạng lốp.
  - Trang Sắt thép: ảnh, video, chữ, máy tính ước tính thép.
  - Banner của các trang con.
  - Khối CTA, cam kết và FAQ ở trang chi tiết sản phẩm (cả trong bản xem trước của admin).
- [x] **Comment** ở mọi giá trị mặc định cho biết key nào sẽ thay thế nó.
- [x] **Bỏ hoàn toàn bộ lưu file của website:** đã xoá `lib/store/json-file.ts`, không còn dùng `DATA_DIR`. Server Action chỉ còn `refreshPublicCacheAction` (làm mới trang công khai sau khi lưu).
- [x] **Script kiểm tra API thật:** `tools/api-smoke/check.mjs` đã kiểm cả `/common`. Chế độ `--write` tạo một key tạm rồi tự xoá.
- [x] **Tài liệu:** đã cập nhật README, `docs/DEPLOY-VERCEL.md`, `docs/AUTH-VA-BAO-MAT.md`, `docs/BE-GAPS-CHECKLIST.md` (giờ đã dùng đủ 37/37 API) và `.env.example`.

## 3. Đã kiểm tra (trên máy, backend giả lập có `/common` giống backend thật)

- 17/17 giá trị mặc định khớp schema. Giá trị sai kiểu bị từ chối. Giá trị lưu thiếu trường vẫn giữ các trường mặc định.
- Các trang công khai (hub, phanbon, lopxe, satthep, liên hệ, sản phẩm, chi tiết, giới thiệu) trả 200 khi chưa có key nào.
- Admin → Nội dung website → **Lưu mặc định lên hệ thống** → DB có đủ 17 key.
- Sửa slogan banner trang chủ → Lưu → trang `/` đổi ngay.
- Thông tin chung → sửa Slogan → Lưu → DB `web.settings` cập nhật, trang `/` hiện slogan mới.
- Xoá một bài "Giới thiệu" → `web.phanbon.articles` giảm từ 4 xuống 3 bài.
- **Khôi phục mặc định** → key bị xoá khỏi DB, trang trở về nội dung mặc định.
- Kiểm tra kiểu, lint và build đều sạch.

## 4. Việc bạn cần làm sau khi deploy

1. Đăng nhập Admin → **Nội dung website** → bấm **"Lưu mặc định lên hệ thống (17)"** để ghi toàn bộ nội dung vào DB.
2. Sửa thử một vài chỗ, ví dụ slogan ở Thông tin chung, banner trang chủ, ảnh đầu trang Sản phẩm. Bấm Lưu rồi mở trang ngoài website để xem.
3. Xoá biến `DATA_DIR` trên Vercel nếu còn.

## 5. Lưu ý

- Dữ liệu `/common` **ai cũng đọc được** qua API. Không lưu thông tin bí mật vào đây.
  - Bản nháp bài "Giới thiệu" cũng đọc được qua API, dù không hiện trên website.
- Ảnh trong nội dung (banner, logo…) hiện chỉ nhận **đường dẫn ảnh**. Muốn tải ảnh từ máy lên cho các chỗ này thì backend cần thêm API upload ảnh dùng chung.
- Lịch mùa vụ (`constants/hub-extras.ts`) không hiện ở trang nào nên không đưa vào danh sách key.

---

## 6. Bổ sung 04/12/2026 (tối): API tin tức, ảnh gallery, sidebar admin

**API tin tức** – đã chạy thử **trên backend thật** (tài khoản admin):
- [x] Admin → Bài viết → Phân bón → "Viết bài mới" (chuyên mục Tin tức), kèm ảnh bìa tải từ máy:
  - `POST /api/v1/admin/news` dạng multipart, có thumbnail;
  - bài hiện ngay ở `/phanbon/tin-tuc`, trang chi tiết `/phanbon/tin-tuc/{slug}`, `/tin-tuc` (hub) và khối tin trên trang chủ.
- [x] Sửa tiêu đề và chuyển sang nháp (`PUT`): bài ẩn khỏi website, trang chi tiết trả 404, ảnh bìa được giữ.
  Đăng lại thì trang chi tiết trả 200. Xoá (`DELETE`) thì bài biến khỏi backend và trang chi tiết trả 404.
- [x] Tin Lốp xe: `/lopxe/tin-tuc/{slug}` hiển thị đúng; `/satthep/tin-tuc/{slug}` trả 404 (đúng chuyên trang).
- [x] `tools/api-smoke/check.mjs --write` trên backend thật: **65/65 bước đạt** (mọi API, kể cả news, common, contact).
  Dữ liệu tạm đều đã tự xoá.
- Ghi chú: lúc kiểm tra, backend **chưa có bài tin tức nào**, nên website chưa hiện tin.
  - Viết bài trong Admin → Bài viết (chuyên mục "Tin tức") thì bài hiện ngay.
  - Bài tạo thẳng qua Swagger/API (không qua admin) sẽ hiện trên các trang danh sách sau tối đa 60 giây (thời gian cache).

**Ảnh gallery tải chậm 2–3 giây (tester báo):** **đúng như tester đoán** – nguyên nhân là việc resize ảnh, không phải API.
- Ảnh nhỏ (thumbnail) được tạo ở cỡ khoảng 128–256 px. Bấm vào thì ảnh lớn (khoảng 750–1920 px) mới được yêu cầu **lần đầu**.
- Lúc đó máy chủ ảnh phải tải ảnh gốc từ bucket (tối đa 5 MB) rồi nén lại (AVIF nén rất chậm), sau đó mới gửi về trình duyệt.
- Code cũ còn mount lại ảnh và chạy hiệu ứng mờ dần, nên ảnh đã có sẵn cũng bị nháy.
- Đã sửa:
  - `src/components/phanbon/catalog/product-gallery.tsx`:
    - ảnh lớn của các ảnh còn lại được tải ngầm ngay khi ảnh đầu hiện xong, và tải ngay khi rê chuột hoặc chạm vào thumbnail;
    - các ảnh xếp chồng trong cùng một khung, chuyển ảnh chỉ đổi độ mờ, không mount lại;
    - nếu ảnh lớn chưa xong thì hiện tạm thumbnail làm mờ.
  - `next.config.ts`: chỉ dùng WebP (nén nhanh hơn AVIF nhiều lần).
- Đo trên máy: các ảnh lớn đã được tải trước khi bấm; bấm thumbnail thì ảnh lớn hiện sau khoảng 190 ms (đúng bằng thời gian hiệu ứng).
- Còn lại: URL ảnh của backend có chữ ký thay đổi khoảng 15 phút một lần, nên máy chủ ảnh phải resize lại sau mỗi lần URL đổi.
  Lần resize đó giờ chạy ngầm, khách không phải chờ.

**Sidebar admin không cuộn được:** `src/components/admin/admin-shell.tsx`.
- Phần menu giờ tự cuộn riêng.
- "Hướng dẫn sử dụng", "Xem website" và "Đăng xuất" luôn ghim ở đáy.
- Đã kiểm tra ở khổ 1366×600 và trên điện thoại 390×640 (menu mở): 2 nút luôn nhìn thấy, mục cuối của menu cuộn tới được.

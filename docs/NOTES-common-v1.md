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

## 7. Bổ sung 04/12/2026 (khuya): trình soạn thảo tin tức, polling liên hệ, ảnh tải chậm lần đầu

**Trình soạn thảo tin tức nâng cao** (Admin → Bài viết → chuyên mục "Tin tức"):
- Thay khung soạn theo khối cũ bằng trình soạn thảo rich-text (Tiptap), chế độ `profile="article"`:
  - kiểu chữ: Đoạn văn / Tiêu đề mục (H2) / Tiêu đề phụ (H3) / Tiêu đề nhỏ (H4);
  - đậm, nghiêng, gạch chân, gạch ngang, **tô nổi bật**, chỉ số dưới (K₂O) / chỉ số trên (m²);
  - căn trái / giữa / phải / đều hai bên;
  - danh sách chấm / số, trích dẫn, đường kẻ, liên kết, bảng;
  - **Chèn ảnh**: dán link ảnh + mô tả (alt) + chú thích, chọn cỡ Nhỏ / Vừa / Rộng hết khung; bấm vào ảnh trong bài để đổi cỡ hoặc xoá;
  - **Chèn video YouTube** (link watch / youtu.be / shorts), nhúng qua youtube-nocookie.
- Giới hạn: ảnh trong bài chỉ chèn **bằng link** (https://… hoặc /… trên website). Backend chưa có API tải ảnh dùng chung,
  nên chưa tải ảnh từ máy vào giữa bài được (ảnh bìa vẫn tải từ máy như cũ). Khi backend có API upload, chỉ cần nối vào `ImageForm`.
- Lưu trữ: nội dung tin lưu thành HTML trong `News.content`. Bài cũ (dạng khối) tự chuyển sang HTML khi mở, không mất gì.
- An toàn: HTML được làm sạch 2 lần với cùng một danh sách cho phép ("article"):
  khi lưu (`sanitize.client.ts`, DOMPurify) và khi hiển thị (`sanitize.server.ts`, sanitize-html).
  Chặn `javascript:`, script, iframe khác YouTube, ảnh không phải https; style chỉ cho `text-align`.
- File: `src/components/shared/rich-text/rich-text-editor.tsx`, `src/lib/rich-text/{format,blocks,sanitize.server,sanitize.client}.ts`,
  `src/components/admin/article-manager.tsx`, `src/lib/articles/schema.ts`, `src/lib/backend/news-mapper.ts`, `src/lib/admin/backend-writes.ts`,
  `src/lib/articles/server.ts`, 2 view bài viết, `globals.css` (`.rich-text` h2, mark, img[data-size], video 16:9).
- Sửa kèm: link không hợp lệ đứng trước một link hợp lệ làm sinh thẻ `</span>` lạc (lỗi cũ của mô tả sản phẩm) – đã sửa.
- Đã kiểm tra trên **backend thật**: tạo tin có H2 căn giữa, chữ tô nổi bật, ảnh cỡ Vừa + chú thích, video YouTube
  → xem trước đúng → backend lưu HTML sạch → trang `/phanbon/tin-tuc/{slug}` hiện đủ → mở lại sửa vẫn đủ → xoá (404). Bài thử đã xoá.

**Contact message gọi API liên tục khi đang sửa sản phẩm:** đúng.
- Nguyên nhân: badge số tin chưa đọc ở sidebar hỏi `GET /admin/contact-messages` mỗi 60 giây trên MỌI trang admin.
- Đã sửa:
  - `contact-unread-badge.tsx`: chỉ tải 1 lần khi mở admin; quay lại tab sau hơn 5 phút mới tải lại;
  - `use-contact-messages.ts`: chỉ trang **Liên hệ** (`/admin/lien-he`) tự làm mới 60 giây (và chỉ khi tab đang mở); badge cập nhật theo trang đó.
- Đo lại khi sửa sản phẩm 63 giây: **0 request** contact (trước: cứ 60 giây 1 request).

**Ảnh lần đầu tải chậm / phải reload mới thấy:**

> ⚠️ Đã thay bằng giải pháp triệt để ở nhánh `media/v1`: link cố định `/media/…` + thu nhỏ sẵn ảnh. Các bản vá bên dưới (`expireTime`, 420 giây, `router.refresh`) đã được gỡ – xem `docs/ANH-MEDIA.md`.

- Nguyên nhân chính:
  - link ảnh của backend là link có chữ ký, **hết hạn sau 16 phút** (`X-Amz-Expires=960`);
  - Next.js/Vercel mặc định được phép phát lại trang cũ (stale) tới **1 năm** → khách vào sau một lúc vắng sẽ nhận trang cũ chứa link ảnh đã hết hạn → ảnh lỗi, reload (lúc trang đã dựng lại) mới thấy;
  - trang dựng lại mỗi 60 giây làm đổi chữ ký ảnh liên tục → máy chủ ảnh phải resize lại → lần đầu chậm.
- Đã sửa:
  - `next.config.ts`: `expireTime: 780` → trang cũ không bao giờ được phát quá 13 phút (header: `s-maxage=300, stale-while-revalidate=480`);
  - `lib/api/cache.ts`: sản phẩm / tin tức dựng lại mỗi 420 giây (thay vì 60) → ít đổi link, cache ảnh dùng lại được lâu hơn;
  - `smart-image.tsx`: nếu ảnh backend vẫn lỗi, trang tự lấy lại dữ liệu mới (`router.refresh`, tối đa 30 giây/lần) – không cần khách bấm reload.
- Đề xuất phía backend: link ảnh công khai cố định hoặc chữ ký sống lâu hơn (vd 24 giờ) – khi đó ảnh sẽ được cache lâu và luôn nhanh.
- Lưu ý: sau khi sửa tin/sản phẩm trong admin, website vẫn cập nhật ngay (admin gọi làm mới cache); 420 giây chỉ áp dụng khi sửa thẳng ở backend.

## 8. Rà soát 05/12/2026: clean code, hiệu năng, UI/UX, bảo mật, warning

- Warning: lint 0, tsc 0, `npm audit` 0, build sạch; bỏ `browsing-topics` khỏi Permissions-Policy (Chrome báo lỗi header).
- Clean code: xoá 3 file không dùng (`ui/badge`, `ui/table`, `rich-text-content`), gói `@base-ui/react`, ~15 hàm/hằng không dùng
  (knip), 5 ảnh không dùng trong `public/` (có 1 ảnh 2,5 MB).
- Hiệu năng:
  - ảnh admin chọn được thu nhỏ ≤ 2000 px WebP trước khi tải lên (`optimizeImage`) → tải lên nhanh, ảnh gốc nhỏ, web resize nhanh hơn;
    cho phép chọn ảnh điện thoại tới 25 MB;
  - ảnh hero/khối lớn chất lượng 90 → 82 (giảm ~650 KB trên /phanbon mobile, mắt thường không thấy khác);
  - cache 1 ngày (+ dùng tạm 7 ngày) cho ảnh tĩnh trong `public/`;
  - form liên hệ dùng `zod/mini` (bớt ~23 KB JS mỗi trang);
  - `/tin-tuc`: hết nhảy layout (CLS 0,36 → 0) nhờ chiều cao tối thiểu khi tải; skeleton toàn site cũng vậy.
- UI/UX: `/tin-tuc` có trạng thái trống ("Chưa có tin" + nút "Xem tất cả tin"); thanh công cụ trình soạn thảo dính trên đầu
  khi cuộn bài dài; placeholder form chèn ảnh gọn lại; menu/footer/breadcrumb tự ẩn link tới trang đang ẩn (Dịch vụ) – không còn link 404.
- Accessibility (Lighthouse 98–100): tên link logo khớp chữ hiển thị; tương phản màu cam lốp xe và nhãn trang sản phẩm đạt 4,5:1;
  2 số điện thoại trên header lốp xe đủ vùng bấm 24 px; tiêu đề trong mô tả/bài viết không nhảy cấp (h2 → h4 tự thành h3);
  trang Nội dung phân bón có `h1`.
- Bảo mật: khung xem trước bài viết tự làm sạch HTML lần nữa (như sản phẩm); không có mật khẩu/secret trong repo;
  các điểm khác đã đạt (xem README › Quality status).
- Checklist việc còn lại: README › *Checklist – still to do*.

## 9. Trang pháp lý & footer (05/12/2026)

- Trang mới: `/chinh-sach-bao-mat` (8 mục: mục đích & phạm vi thu thập, phạm vi sử dụng, lưu trữ 06 tháng,
  người được tiếp cận, bảo vệ thông tin, đơn vị thu thập & quyền chủ thể dữ liệu, khiếu nại, thay đổi) và
  `/dieu-khoan-su-dung` (6 mục: quy định chung, sở hữu trí tuệ, thông tin sản phẩm & báo giá, trách nhiệm người dùng,
  giới hạn trách nhiệm, sửa đổi & luật áp dụng). Có khối tóm tắt cam kết, mục lục, ngày hiệu lực, SEO, sitemap.
- Căn cứ pháp lý cập nhật: Luật BVDLCN 91/2025/QH15 + NĐ 356/2025 (thay NĐ 13/2023); Luật TMĐT 122/2025/QH15 +
  NĐ 248/2026 (thay NĐ 52/2013, NĐ 85/2021). Cần luật sư rà soát trước khi nộp hồ sơ.
- Thông tin doanh nghiệp: thêm **Mã số thuế** và **Link xác nhận Bộ Công Thương** vào Admin → Thông tin chung
  (không tạo `src/constants/company.ts` riêng vì dự án đã có một nguồn chung: `lib/verticals.ts` → COMPANY + common key
  `web.settings`).
- Footer cả 4 trang: dải pháp lý (tên DN, MST, địa chỉ, điện thoại, email) + 2 link + chỗ gắn logo Bộ Công Thương
  (`components/shared/legal/moit-badge.tsx` – hướng dẫn trong comment; chỉ hiện khi đã dán link).
- Giữ đúng cam kết trong chính sách:
  - ô **đồng ý** (không tick sẵn) ở 4 form; lời nhắn lưu kèm "Chính sách bảo mật: Đã đồng ý (bản 05/12/2026)";
  - form "Để lại số, kỹ thuật viên gọi lại" ở /phanbon trước đây **không gửi gì** (chỉ giả vờ thành công) – đã nối
    vào backend;
  - Admin → Lời nhắn liên hệ: banner + nút xoá các lời nhắn quá 6 tháng;
  - email mẫu `@example.com` không còn hiện ra ngoài web.
- Đã kiểm tra: Lighthouse 2 trang pháp lý desktop 100/100/100/100, mobile 87/100/100/100; không tràn ngang;
  tất cả link nội bộ ở footer trả 200; gửi thử form trên backend thật (chặn khi chưa tick, gửi được khi tick, admin thấy
  dòng đồng ý) rồi đã xoá tin thử.

## 10. Ảnh trong mô tả sản phẩm & tin tức (lưu dạng text) + thu gọn mô tả dài (05/12/2026)

**Cách làm ("lưu text → hiện ảnh"):**
1. Admin bấm *Chèn ảnh → Tải ảnh từ máy* trong trình soạn thảo (mô tả dài sản phẩm và nội dung tin tức).
2. Trình duyệt thu nhỏ ảnh (tối đa 1400 px) và nén WebP còn khoảng 60–140 KB (`lib/rich-text/inline-image.ts`),
   rồi lưu thẳng vào HTML dạng text: `<img src="data:image/webp;base64,…" width height data-size>`.
3. Backend lưu nguyên chuỗi (`long_description` / `content`), không cần API upload.
4. Khi dựng trang, server thay mỗi ảnh-text bằng link ngắn `/anh-noi-dung/{san-pham|tin-tuc}/{slug}/{hash}.webp`
   (`lib/rich-text/inline-images.server.ts`). Route `app/anh-noi-dung/[kind]/[slug]/[file]/route.ts` giải mã text
   thành ảnh, cache 1 năm (hash đổi khi ảnh đổi). Trang không chứa base64 → nhẹ, ảnh lazy-load, được CDN cache.
- Giữ nguyên cách *Dán link ảnh* (https://).
- Bảo mật: cả 2 bộ lọc HTML chỉ nhận `data:image/(webp|jpeg|png|gif);base64` (chặn SVG, HTML…); route chỉ phục vụ
  sản phẩm và **tin đã xuất bản**; header `nosniff` + CSP sandbox.

**Giới hạn đo trên backend thật (05/12/2026):** multipart (cách lưu sản phẩm; tin tức khi tải ảnh bìa mới) nhận ô
chữ tối đa ~490 KB (480 KiB OK, 500 KiB → 413); JSON nhận ≥ 3 MB. Web giới hạn toàn bộ nội dung **460 KB (UTF-8)**
→ khoảng 3 ảnh/nội dung. Trình soạn thảo hiện “x ảnh · đã dùng y/460 KB” và chặn ảnh không còn chỗ.
Muốn nhiều ảnh hơn: backend nâng giới hạn ô multipart (vd 5 MB) hoặc có API upload ảnh dùng chung → chỉ cần đổi
`RICH_CONTENT_MAX_LENGTH`.

**Thu gọn mô tả dài:** `components/shared/collapsible-content.tsx` – mô tả > ~520 px mặc định thu gọn, nút
“Xem thêm mô tả / Thu gọn mô tả” (aria-expanded); nội dung vẫn nằm đủ trong HTML cho Google. Áp dụng trang sản phẩm
phân bón, lốp xe, sắt thép (và khung xem trước admin).

**Sửa kèm:** bộ lọc HTML phía trình duyệt (DOMPurify) âm thầm xoá `width`, `height`, `colspan`, `rowspan` – đã sửa
(ô bảng gộp cột trong mô tả trước đây bị mất khi lưu).

**Đã kiểm tra:** E2E trên backend giả: tải ảnh thật vào mô tả sản phẩm và tin tức → lưu → trang hiện ảnh qua
`/anh-noi-dung/…` (200 image/webp, cache immutable), trang không còn base64; ảnh thứ 5 bị chặn đúng thông báo;
thu gọn/mở rộng desktop & mobile. Đo giới hạn trên backend thật bằng bài nháp, đã xoá hết.

## 11. Sản phẩm nháp, nhập Excel hàng loạt, nhân bản (05/12/2026)

**Nháp / đăng (`is_published`)** – backend đã có trường này (tạo: mặc định `true`; sửa: gửi `true/false`).
- API công khai `GET /products` và `/products/{slug}` **trả cả bản nháp** và chưa có tham số lọc → web tự ẩn:
  danh sách, trang chi tiết (nháp = 404), sitemap, sản phẩm liên quan, đếm danh mục, ảnh trong mô tả
  (`lib/products/server.ts`: hàm công khai lọc nháp; `getAdmin…` giữ nháp cho admin).
- ⚠ **Deploy web mới TRƯỚC khi tạo bản nháp trên backend** – bản web cũ chưa biết lọc nháp sẽ hiện nháp ra ngoài.
- Admin → Sản phẩm: tab **Tất cả / Đã đăng / Nháp**, cột Trạng thái, ô chọn từng dòng + chọn tất cả, thanh thao tác
  **“Đăng công khai (n)” / “Chuyển về nháp (n)”** (mỗi sản phẩm 1 PUT, làm mới cache web 1 lần ở cuối –
  `batchAdminWrites`). Trong form: “Đăng công khai / Nháp”. Nháp không có link “Xem trên web”.

**Nhân bản** – nút ⧉ ở mỗi dòng: mở form “Sản phẩm mới” đã điền sẵn danh mục, mô tả ngắn, mô tả chi tiết (cả ảnh
trong mô tả) và **ảnh sản phẩm** (tải lại từ ảnh gốc), tên “… (bản sao)”, đường dẫn “…-ban-sao”, trạng thái Nháp.
Ảnh nào trình duyệt không đọc được (bucket chặn) thì bỏ qua và báo để tải lại.

**Nhập Excel** – Admin → Sản phẩm → “Nhập từ Excel” (`/admin/san-pham/nhap-excel`):
1. Tải **file mẫu chuẩn** `mau-nhap-san-pham-kim-ngoan.xlsx` (tạo theo danh mục đang có):
   - trang **Sản phẩm**: cột `Ngành *` (danh sách chọn), `Danh mục *` (danh sách chọn, dạng “Nhóm › Danh mục”),
     `Tên sản phẩm *` (1–200), `Mô tả ngắn *`, `Đường dẫn (tuỳ chọn)` (trống = tự tạo từ tên),
     `Mô tả chi tiết (tuỳ chọn)` (mỗi dòng Alt+Enter = 1 đoạn); tối đa 500 dòng;
   - trang **Danh mục** (ngành · tên · mã) và **Hướng dẫn**.
2. Chọn file đã điền (.xlsx từ Excel / Google Sheets / LibreOffice, hoặc .csv UTF-8) → web đọc theo **tên cột**
   (đổi thứ tự cột vẫn được) và kiểm tra từng dòng: thiếu ô bắt buộc, ngành sai, danh mục chưa có / khác ngành / trùng
   tên, đường dẫn sai dạng / trùng trong file / đã có sản phẩm khác; cảnh báo mô tả ngắn > 160 ký tự.
3. “Thêm N sản phẩm dạng nháp” → tạo lần lượt (`is_published=false`), gặp giới hạn 100 request/phút thì tự chờ rồi
   thử lại; xong có nút mở thẳng tab Nháp của từng ngành.
- Ảnh chưa nhập từ Excel (thêm trong admin sau). Đọc/ghi .xlsx tự viết trên `fflate` (`lib/admin/xlsx.ts`) – không
  dùng `exceljs` vì kéo theo thư viện có lỗ hổng; `npm audit` vẫn 0.
- Đã kiểm tra: file mẫu mở đúng bằng openpyxl và LibreOffice (danh sách chọn, cố định dòng tiêu đề); nhập file đã điền
  bằng openpyxl, file lưu lại bằng LibreOffice và CSV đảo cột; 7 dòng thử (2 hợp lệ, 5 lỗi đủ loại) báo đúng; tạo nháp,
  đăng hàng loạt, nhân bản có ảnh – trên backend giả (không tạo dữ liệu thử trên backend thật).

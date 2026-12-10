# Checklist tích hợp integration-v2

Nhánh `integration-v2` (tạo từ `chore/remove-mock`), 11/12/2026. Đối chiếu `docs/COMMON_FRONTEND_INTEGRATION.md` và `docs/FRONTEND_API_INTEGRATION.md`.

Cách kiểm tra:
- **Backend thật** (Railway): chỉ đọc. Đã có `revision`, `ETag`, `X-Common-Revision` và đủ 39 thao tác trong OpenAPI.
- **Máy chủ giả** theo hợp đồng mới: dùng cho mọi thao tác ghi. Không ghi gì lên production.

## 1. Thay đổi phần common

- [x] **Types** (`src/types/api/common-kv.types.ts`):
  - `JsonValue`;
  - `CommonItem` thêm `version`, `updated_by`;
  - `CommonUpdate` (`value` bắt buộc, `key` để đổi tên);
  - `CommonPage.revision`;
  - `CommonListQuery` (`keys` CSV, `prefix`);
  - `CommonHistoryItem`/`Page`/`Query`, `CommonHistoryOperation`.
- [x] **Service** (`src/services/common.service.ts`):
  - `update(key, CommonUpdate)` và `remove(key)` gọi URL theo **key** (đã `encodeURIComponent`), không còn dùng id;
  - thêm `history()` và `restore(historyId)`;
  - `list()` nhận `keys`/`prefix`.
- [x] **Luồng lưu** (`src/lib/common/client.ts`):
  - PUT theo key; chỉ khi trả **404** mới POST; POST bị 409 (tab khác vừa tạo) thì PUT lại;
  - lỗi mạng hoặc 500 không bao giờ bị hiểu là "chưa có key";
  - bỏ bước GET tìm id trước khi ghi.
- [x] **Xoá** = `DELETE /admin/common/{key}`. Nếu nhận 404 thì coi như đã xoá.
- [x] **Cache 1 ngày**: `REVALIDATE.common = 86_400`, tag `common`. Admin đọc bằng `no-store`.
- [x] **`revalidateTag("common", "max")`** sau khi lưu, xoá hoặc khôi phục:
  - người xem vẫn thấy bản cũ trong lúc tải lại nền;
  - bỏ `revalidatePath("/", "layout")`, vì lệnh này làm hết hạn ngay mọi fetch của trang, kể cả common.
- [x] **Làm mới chạy sau khi backend trả thành công**, qua callback của browser transport (không có webhook):
  - lỗi thì thử lại 1 lần rồi báo "Đã lưu, nhưng chưa làm mới được…";
  - không bao giờ gửi lại thao tác ghi.
- [x] **Bản tốt gần nhất** (`src/lib/common/server.ts`), theo thứ tự ưu tiên:
  1. Data cache của Next: chỉ lưu phản hồi 200; làm mới nền thất bại thì giữ bản cũ (đã kiểm tra trong mã của Next).
  2. Snapshot trong tiến trình.
  3. `snapshots/common.snapshot.json`, do `scripts/snapshot-common.mjs` tạo ở `prebuild`/`predev`; có trong `outputFileTracingIncludes`.
- [x] **Tải nhiều trang**: mọi trang phải cùng `revision`, khác thì tải lại (tối đa 3 lần).
- [x] **Ghi nhớ kết quả** trộn và kiểm tra zod theo `(key, version, updated_at)`. Mỗi request nhận một bản sao riêng.
- [x] **Tách rõ trạng thái**: `saved` / `empty` (JSON `null`) / `missing` / `invalid` (dùng bản hợp lệ gần nhất) / `unreachable` (chỉ ở admin).
- [x] **Admin không mở form khi không đọc được backend** (Nội dung website, Thông tin chung, Nội dung Phân bón, Lốp xe, Sắt thép).
- [x] **Lịch sử và khôi phục trong admin**:
  - xem phiên bản, thao tác, thời gian, `Admin #id`, revision;
  - "Xem nội dung" hiện đúng JSON sẽ được khôi phục;
  - khôi phục có hộp xác nhận nêu rõ key;
  - form nạp lại phiên bản mới.

## 2. Đối soát 39 thao tác API

| API | Service / nơi dùng | Ghi chú |
|---|---|---|
| POST `/admin/auth/login` | `lib/auth/admin-auth.ts` → `login-form.tsx` | Không đi qua service vì transport phụ thuộc module này |
| POST `/admin/auth/refresh` | `lib/auth/admin-auth.ts` (`callRefresh`) | Dùng refresh token trong header; chạy một lần cho các request đồng thời |
| POST `/admin/auth/change-password` | `auth.changePassword` → `tai-khoan` | |
| GET `/admin/auth/login-history` | `auth.loginHistory` → `hooks/use-auth.ts` | `location` object/chuỗi/null, `device` null |
| GET `/admin/categories/check-slug` | `categories.checkSlug` → `use-slug-check` (`be-category-manager`) | |
| GET `/categories` | `categories.list` → `lib/backend/catalog.server.ts`, `lib/categories/server.ts`, admin | |
| GET `/categories/{slug}` | `categories.getBySlug` → `fetchCategoryScope` | Phạm vi danh mục (node + toàn bộ cây con) ở `/phanbon/danh-muc/…` và `/lopxe|satthep/san-pham?nhom=` |
| GET `/categories/{slug}/children` | `categories.children` → `fetchCategoryChildren` | Hàng "Danh mục con / Nhóm con" trên trang danh mục |
| POST / PUT / DELETE `/admin/categories…` | `categories.create/update/remove` → `be-category-manager` | |
| GET `/admin/products/check-slug` | `products.checkSlug` → `use-slug-check` (`product-manager`) | |
| GET `/products` | `products.list` → catalog, tìm kiếm, import, media, `fetchProducts` | Trang danh sách gửi `flag`, `name`, `sort_by`, `order` (thanh `ProductToolbar`) |
| GET `/products/{slug}` | `products.getBySlug` → trang chi tiết | |
| GET `/admin/products/{id}` | `products.getAdmin` → `backend-writes` (lấy `image_items`) | |
| POST / PUT / DELETE `/admin/products…` | `products.create/update/remove` | Gồm `flag`, `is_published`, `image_plan` |
| GET `/admin/news/check-slug` | `news.checkSlug` → `use-slug-check` (`article-manager`) | |
| GET `/news`, `/news/{slug}` | `news.list/getBySlug` | Tìm theo `title` |
| GET `/admin/news`, `/admin/news/{id}` | `news.adminList/getAdmin` | |
| POST / PUT / DELETE `/admin/news…` | `news.create/update/remove` | PUT luôn gửi `is_published` |
| GET `/health` | `system.health` | |
| GET `/common` | `common.list` → `lib/common/server.ts` | Mới: `revision`, `keys`/`prefix` |
| GET `/common/{key}` | `common.get` → `loadSavedValue` | |
| POST `/admin/common` | `common.create` | Chỉ sau khi PUT trả 404, hoặc khi lưu mặc định |
| PUT `/admin/common/{key}` | `common.update` | **Mới: theo key** |
| DELETE `/admin/common/{key}` | `common.remove` | **Mới: theo key** |
| GET `/admin/common/history` | `common.history` → `use-web-content-history` → `ContentHistory` | **Mới** |
| POST `/admin/common/history/{id}/restore` | `common.restore` → `restoreWebContent` | **Mới** |
| POST `/contact-messages` | `contact.submit` | **Tạm tắt**: các form gửi lời nhắn đã comment (tìm "CONTACT FORM PAUSED") |
| GET `/admin/contact-messages` | `contact.adminList` → hộp thư, huy hiệu, dọn hạn | |
| GET `/admin/contact-messages/{id}` | `contact.getAdmin` → `useContactMessage` | **Mới dùng**: mở tin thì đọc bản mới nhất, 404 thì báo "không còn" |
| PATCH `/admin/contact-messages/{id}` | `contact.setRead` | Chỉ cập nhật giao diện sau khi PATCH thành công |
| DELETE `/admin/contact-messages/{id}` | `contact.remove` | |

**Field mới đã đồng bộ:**
- `CommonItem.version`, `updated_by`; `CommonPage.revision`; history `common_id`, `revision`, `operation`.
- `ProductListItem.flag` và `is_published` chuyển thành bắt buộc (API luôn trả).
- Mô tả URL ảnh R2 cố định (không còn "presigned").

## 3. Nguyên nhân gốc đã xử lý

- [x] **Admin có thể ghi đè nội dung thật bằng nội dung rỗng.**
  - Nguyên nhân: khi không đọc được backend, `getWebContentRecord` trả fallback mà form vẫn mở và bấm Lưu được.
  - Sửa: trả trạng thái `unreachable` và khoá form.
- [x] **Bài viết riêng có thể bị xoá sạch.**
  - Nguyên nhân: danh sách đã lưu bị `null` hoặc sai schema thì `loadLocalArticles` trả danh sách mặc định, và lần lưu sau ghi đè cả danh sách.
  - Sửa: `null` → `[]`; sai schema → khoá chỉnh sửa và chỉ sang mục Lịch sử; lỗi đọc trở thành lỗi ghi, không gửi gì.
- [x] **Nội dung website mất khi backend lỗi đúng lúc cache hết hạn.**
  - Nguyên nhân: không có bản dự phòng nào.
  - Sửa: thêm bản tốt gần nhất 3 lớp như mục 1. Đã thử: backend chết và xoá data cache thì trang vẫn có nội dung từ `build-snapshot`.
- [x] **`max` mất tác dụng.**
  - Nguyên nhân: `revalidatePath("/", "layout")` làm hết hạn mọi fetch.
  - Sửa: chỉ dùng tag và thêm `INVALIDATION_PROFILE`.
- [x] **Ghi theo id trái hợp đồng.**
  - Nguyên nhân: PUT/DELETE `/admin/common/{id}` — backend mới hiểu `{id}` là key `"7"`.
  - Sửa: ghi theo key.
- [x] **Hộp thư báo "đã xem" sai.**
  - Nguyên nhân: đánh dấu đã xem trước khi PATCH và không hoàn lại khi lỗi.
  - Sửa: bỏ cập nhật lạc quan; giao diện lấy kết quả từ backend.
- [x] **`auth.login` thừa.** Hàm này không được dùng và tự gửi `User-Agent` (tài liệu cấm). Đã bỏ.
- [x] **Mỗi lần gọi lại kiểm tra zod.** Đã ghi nhớ kết quả theo phiên bản.

**Cố ý chưa làm** (để bàn thêm):
- ETag/304 thủ công: tài liệu cho phép dùng GET 200 khi đã có data cache của Next, nên không thêm cache thứ hai.

## 3b. Đợt 2 (11/12/2026)

- [x] **Lọc theo nhãn** (`?nhan=` → `flag`), **sắp xếp** (`?sap-xep=cap-nhat|ngay-dang|ten` → `sort_by`, `?thu-tu=giam|tang` → `order`), danh mục và tìm theo tên đều gửi lên API.
  - Thanh `ProductToolbar` dùng chung cho Phân bón và Lốp xe/Sắt thép: số kết quả, nhãn kèm số lượng, sắp xếp, chiều, các bộ lọc đang bật (bấm × để bỏ), "Xoá tất cả bộ lọc".
  - Link cũ `?sap-xep=moi-nhat|ten-az|ten-za|noi-bat` vẫn chạy.
- [x] **Admin → Sản phẩm**: thêm lọc nhãn (có "Không có nhãn"), sắp xếp theo Ngày cập nhật / Ngày tạo / Tên / Mã (ID), nút đảo chiều, "Xoá lọc".
- [x] **Form gửi lời nhắn tạm tắt** ở 4 chỗ: Liên hệ Phân bón, Liên hệ Lốp xe/Sắt thép, khối Liên hệ trang chủ, khối "tư vấn nhanh" trang Phân bón. Thay bằng `ContactPaused` (gọi điện / Zalo).
- [x] **Dữ liệu mẫu**:
  - `web.product.detail` khi chưa lưu giữ nhãn nút, bỏ các cam kết/FAQ/dải kêu gọi chưa được xác nhận; khối trống tự ẩn;
  - xoá `constants/hub-extras.ts` (lịch mùa vụ không còn dùng).

## 4. Kiểm tra đã chạy

- [x] `tsc --noEmit`, `eslint src`, `npm run build`: sạch.
- [x] Backend thật (chỉ đọc): 10 trang công khai và admin trả 200.
- [x] Máy chủ giả, Playwright (12/12 đạt):
  - lưu = PUT theo key, không GET tìm id; version 1 → 2;
  - lịch sử 2 phiên bản; khôi phục = POST `…/history/2/restore`, ra version 3 với nội dung bản 1, form nạp lại;
  - key mới: PUT 404 rồi POST 201; khôi phục mặc định = DELETE theo key;
  - không có lỗi JS.
- [x] Bản production trỏ vào máy chủ giả: sau khi lưu, lượt tải 1 còn bản cũ, lượt 2 đã có bản mới (đúng `max`).
- [x] Server không đọc được backend: Nội dung website và Thông tin chung hiện thông báo khoá, không có nút Lưu.
- [x] Hộp thư: mở tin gọi `GET /{id}` rồi mới `PATCH`.

## 5. Tệp tạo mới và chỉnh sửa

**Tạo mới:**
- `scripts/snapshot-common.mjs`
- `src/lib/common/state.ts`
- `src/hooks/use-web-content-history.ts`
- `src/components/admin/common-editor/content-history.tsx`, `content-record.tsx`, `content-state.tsx`
- `docs/COMMON_FRONTEND_INTEGRATION.md`, `docs/FRONTEND_API_INTEGRATION.md`, `docs/API-common-field-cach-tai-giai-phap-cache.md`, `docs/INTEGRATION-V2-CHECKLIST.md`

**Chỉnh sửa:**
- Types: `src/types/api/common-kv.types.ts`, `product.types.ts`, `news.types.ts`
- Services: `src/services/common.service.ts`, `auth.service.ts`
- Lớp common: `src/lib/common/server.ts`, `client.ts`
- Cache và transport: `src/lib/api/cache.ts`, `browser-transport.ts`
- `src/lib/admin/local-articles.ts`
- `src/app/admin/actions.ts`
- Trang admin: `noi-dung-web`, `thong-tin-chung`, `noi-dung-phanbon`, `noi-dung/[site]`
- Component admin: `web-content-manager.tsx`, `settings-form.tsx`, `content-editor.tsx`, `catalog-content-form.tsx`, `admin-auth-gate.tsx`, `contact-inbox.tsx`
- Hooks: `src/hooks/use-contact-messages.ts`, `query-keys.ts`
- Cấu hình: `next.config.ts`, `package.json`, `.gitignore`

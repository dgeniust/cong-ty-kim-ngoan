# Ghi chú thay đổi – nhánh `auth/v1` (04/12/2026)

Yêu cầu:
- Không để lộ cấu hình (như `AUTH_SECRET`) ra trang đăng nhập.
- Có bộ log riêng, dễ đọc cho người dùng.
- Mọi việc xác thực do backend làm; frontend chỉ gọi API backend, không tự tạo API, không lưu gì.
- Có cấu hình và hướng dẫn cho Vercel.

## 1. Đã bỏ (frontend không còn tự làm backend)

| Thành phần cũ | Lý do bỏ |
| --- | --- |
| `AUTH_SECRET` + cookie phiên mã hoá `kn_session` (`lib/auth/session.ts`, `lib/auth/server.ts`) | Không còn lưu phiên trên website |
| `src/proxy.ts` (chặn /admin phía máy chủ, tự gia hạn token) | Việc này giờ làm trên trình duyệt (`AdminAuthGate`) và do backend quyết định |
| BFF `/api/bff/*` + `lib/api/bff-policy.ts` + `lib/auth/csrf.ts` | Trình duyệt gọi thẳng backend |
| `lib/auth/token-refresh.ts`, `login-throttle.ts`, `rbac.ts` | Gia hạn token chuyển sang trình duyệt. Giới hạn tần suất do backend làm theo IP thật |
| `POST /api/admin/upload`, `/uploads/[file]`, `lib/uploads.ts` | Website không lưu ảnh. Ảnh sản phẩm/tin tức gửi thẳng lên backend |
| `GET /api/tin-tuc` | Không còn dùng |
| `lib/backend/admin-sync.server.ts` | Chuyển thành `lib/admin/backend-writes.ts`, chạy trên trình duyệt |
| Server Action gửi form liên hệ + bộ đếm chống spam (`lib/contact/*`) | Form gửi thẳng `POST /api/v1/contact-messages` |

## 2. Đã thêm hoặc sửa

- **Đăng nhập** (`lib/auth/admin-auth.ts`, `components/admin/login-form.tsx`):
  - Trình duyệt gọi thẳng backend để đăng nhập.
  - Access token chỉ nằm trong bộ nhớ; refresh token nằm trong sessionStorage của tab.
  - Token được gia hạn tự động; nhiều yêu cầu cùng lúc chỉ dùng chung một lần gia hạn.
  - Đóng tab là đăng xuất. Mọi thông báo lỗi đều bằng tiếng Việt dễ hiểu.
- **Cổng khu quản trị** (`components/admin/admin-auth-gate.tsx`):
  - Chưa đăng nhập thì chuyển sang `/admin/login`; hết phiên thì báo "Phiên đăng nhập đã hết hạn".
  - Không kết nối được backend thì hiện màn hình "Thử lại" và **không** tự đăng xuất.
- **Gọi API trên trình duyệt** (`lib/api/browser-transport.ts`):
  - Gọi thẳng backend, gắn `Authorization: Bearer`, không gửi cookie.
  - Gặp 401 thì gia hạn token một lần rồi gửi lại.
  - Lưu sản phẩm, danh mục hoặc tin tức xong thì làm mới trang công khai ngay.
- **Gọi API trên máy chủ** (`lib/api/server-transport.ts`): chỉ còn đọc API công khai, không bao giờ cầm token.
- **Lưu sản phẩm và tin tức** (`lib/admin/backend-writes.ts`, `lib/admin/pending-images.ts`):
  - Ảnh chọn từ máy chỉ được giữ tạm trong trình duyệt để xem trước.
  - Khi bấm Lưu, ảnh mới được gửi thẳng lên backend.
  - Định dạng ảnh được nhận theo nội dung thật của tệp, nên tránh được lỗi `IMAGE_INVALID`.
- **Nội dung backend chưa có chỗ lưu** (Thông tin chung, nội dung chuyên trang, bài "Giới thiệu"):
  - Vẫn lưu bằng Server Action.
  - Mỗi lần lưu, máy chủ website **hỏi backend** xem token có hợp lệ không (`lib/auth/verify-admin.server.ts`). Không dùng khoá bí mật.
  - Trên Vercel, nếu không ghi được ổ đĩa thì báo rõ cho admin.
- **Ảnh logo, banner, ảnh chèn bài:** chỉ nhận đường dẫn, vì backend chưa có API upload dùng chung (theo lựa chọn của bạn).
- **Danh sách bài viết trong admin:** trình duyệt tự tải bằng token, gồm cả bản nháp. HTML khu quản trị chỉ còn dữ liệu công khai.
- **Bộ log** `lib/logger.ts`:
  - Các nhãn `[ INFO ]`, `[ SUCCESS ]`, `[ WARNING ]`, `[ ERROR ]`, `[ DEBUG ]`, có màu trong DevTools và gọn một dòng trên Vercel.
  - Tự ẩn token và mật khẩu.
  - Mọi `console.*` cũ đã chuyển sang bộ log này.
- **Bảo mật:**
  - CSP thêm `connect-src` (production): trang chỉ được gọi tới chính website và backend.
  - Thông báo trên trang không còn nhắc tên biến môi trường.
- **Cấu hình:**
  - Chỉ còn 1 biến `API_ORIGIN` dùng chung cho máy chủ và trình duyệt (`lib/api-origin.ts`, `next.config.ts`).
  - Khi khởi động, nếu còn `AUTH_SECRET` thì log sẽ nhắc xoá.
- **Tài liệu:**
  - `docs/AUTH-VA-BAO-MAT.md`: giải thích xác thực và bảo mật.
  - `docs/DEPLOY-VERCEL.md`: hướng dẫn Vercel.
  - `.env.example`.
  - README đã cập nhật.

## 3. Đã kiểm tra (trên máy, backend giả lập có CORS và token như backend thật)

- `/admin` khi chưa đăng nhập → chuyển sang `/admin/login`.
- Sai mật khẩu → thấy thông báo thân thiện, không có chữ `AUTH_SECRET`.
- Đăng nhập đúng → vào Tổng quan, hiện tên tài khoản. sessionStorage chỉ có `kn.admin.refresh` và `kn.admin.user`; không cookie, không localStorage.
- Tải lại trang → còn đăng nhập (token được gia hạn). Lời nhắn liên hệ, bài viết (kể cả nháp) và lịch sử đăng nhập đều tải được.
- Lưu Thông tin chung → Server Action kiểm tra token với backend rồi mới lưu.
- Sửa tên sản phẩm và thêm ảnh từ máy → backend nhận `PUT` multipart có Bearer, ảnh là PNG thật kèm `image_plan`. Trang sản phẩm ngoài website đổi tên ngay.
- 3 form liên hệ gửi thẳng backend, đúng `site_id` và nội dung.
- Đăng xuất → token bị xoá; vào lại `/admin/...` thì phải đăng nhập.
- Refresh token hết hạn hoặc giả mạo → về trang đăng nhập với thông báo "Phiên đăng nhập đã hết hạn".
- Backend không phản hồi → khu quản trị hiện "Chưa kết nối được hệ thống quản trị" kèm nút Thử lại; trang đăng nhập báo "Không kết nối được hệ thống…".
- Console có các nhãn `[ SUCCESS ]`, `[ WARNING ]`, `[ INFO ]` đúng chỗ, không in token nào.
- Kiểm tra kiểu, lint và build đều sạch.

## 4. Việc còn lại / đề xuất

- [ ] Chuyển Thông tin chung, nội dung chuyên trang và bài "Giới thiệu" sang `/api/v1/common` (đã chọn "để sau"). Khi đó website sẽ không còn lưu gì trên máy chủ.
- [ ] Backend thêm API upload ảnh dùng chung (cho logo, banner, ảnh chèn bài).
- [ ] Backend giới hạn CORS theo danh sách tên miền: hiện đang chấp nhận mọi origin.
- [ ] (Tuỳ chọn, chặt hơn) Backend trả refresh token bằng cookie `HttpOnly` để JavaScript không đọc được.

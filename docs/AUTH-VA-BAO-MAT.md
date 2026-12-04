# Đăng nhập quản trị & bảo mật (nhánh `auth/v1`)

Tài liệu này giải thích **website (frontend) làm gì với việc đăng nhập**, làm ở đâu, làm thế nào và vì sao.
Nguyên tắc: **backend lo toàn bộ xác thực**. Website chỉ gọi API của backend; không có API riêng, không có
khoá bí mật, không lưu phiên đăng nhập trên máy chủ.

---

## 1. Vì sao trước đây cần `AUTH_SECRET`, và vì sao giờ bỏ được

**Trước đây (mô hình BFF):**
- Trình duyệt gửi tên đăng nhập và mật khẩu cho **máy chủ website**.
- Máy chủ website gọi backend để đăng nhập, rồi tự cất cặp token vào một cookie được mã hoá.
- `AUTH_SECRET` là khoá dùng để mã hoá cookie đó.
- Mọi thao tác quản trị đi qua một "cổng trung gian" `/api/bff/*` đặt trên website.

Cách này giấu token khỏi JavaScript, nhưng có mấy nhược điểm:
- Phải cấu hình và giữ bí mật một khoá trên Vercel. Thiếu khoá là trang đăng nhập báo lỗi `AUTH_SECRET`, chính là lỗi bạn gặp.
- Website phải tự viết thêm một lớp API (BFF), một proxy và cơ chế chống CSRF.
- Backend chỉ thấy IP của Vercel. Hệ quả:
  - Lịch sử đăng nhập sai IP và sai vị trí.
  - Giới hạn "20 lần đăng nhập/phút/IP" và "5 lời nhắn/phút/IP" bị dùng chung cho mọi người.

**Bây giờ:**
- Trình duyệt gọi **thẳng** backend. Backend đã cho phép tên miền website (CORS).
- Backend trả token; trình duyệt tự giữ token và gửi kèm mỗi lần gọi API quản trị.
- Website không còn cookie phiên, không còn khoá bí mật, không còn BFF hay proxy, không còn route upload.
- Backend thấy đúng IP và trình duyệt của người dùng, nên lịch sử đăng nhập và giới hạn tần suất đều chính xác.

---

## 2. Các API xác thực đang dùng (đều của backend)

| API backend | Dùng ở đâu (frontend) | Để làm gì |
| --- | --- | --- |
| `POST /api/v1/admin/auth/login` | `lib/auth/admin-auth.ts` → `login()` (form `/admin/login`) | Đăng nhập, nhận `access_token` (15 phút) và `refresh_token` (30 ngày) |
| `POST /api/v1/admin/auth/refresh` | `lib/auth/admin-auth.ts` → `getAccessToken()` | Gia hạn access token bằng refresh token (gửi trong `Authorization: Bearer`) |
| `GET /api/v1/admin/auth/login-history` | Admin → Tài khoản; và `lib/auth/verify-admin.server.ts` | Xem 20 lần đăng nhập gần nhất; máy chủ website gọi API này để hỏi backend "token này còn hợp lệ không" |
| `POST /api/v1/admin/auth/change-password` | Admin → Tài khoản | Đổi mật khẩu |
| Mọi API `/api/v1/admin/*` khác | Sản phẩm, danh mục, tin tức, lời nhắn liên hệ | Gửi kèm `Authorization: Bearer <access_token>` |

Backend không có API đăng xuất, nên **đăng xuất = trình duyệt xoá token** của tab đó.

---

## 3. Luồng hoạt động

```
[Form đăng nhập] --(username, password)--> Backend /admin/auth/login
        <--------- access_token + refresh_token
access_token  → chỉ giữ trong bộ nhớ JavaScript (mất khi tải lại trang)
refresh_token → sessionStorage của tab này (đóng tab/trình duyệt = đăng xuất)

[Mỗi lần gọi API quản trị]
  token còn > 30 giây? → dùng luôn
  sắp hết hạn?        → gọi /admin/auth/refresh MỘT lần (nhiều yêu cầu cùng lúc dùng chung 1 lần gia hạn)
  backend trả 401?    → gia hạn 1 lần rồi gửi lại; vẫn 401 → về trang đăng nhập ("Phiên đã hết hạn")
```

**Các tệp chính:**

| Tệp | Vai trò |
| --- | --- |
| `src/lib/auth/admin-auth.ts` | Đăng nhập, gia hạn, đăng xuất; nơi giữ token |
| `src/lib/api/browser-transport.ts` | Gọi thẳng backend, gắn Bearer, gia hạn khi gặp 401, chuyển về trang đăng nhập; sau khi lưu sản phẩm/danh mục/tin tức thì làm mới trang công khai |
| `src/components/admin/admin-auth-gate.tsx` | "Cổng" của khu quản trị: chưa đăng nhập thì chuyển sang `/admin/login`; có phiên thì hỏi backend trước, được chấp nhận mới hiện trang |
| `src/components/admin/login-form.tsx` | Form đăng nhập (thông báo thân thiện, không lộ chi tiết kỹ thuật) |
| `src/hooks/use-admin-auth.ts` | Trạng thái đăng nhập cho giao diện (tên người dùng, đã/chưa đăng nhập) |
| `src/lib/auth/verify-admin.server.ts` | Máy chủ website hỏi backend xem token có hợp lệ không, trước khi lưu nội dung do website giữ |
| `src/lib/admin/with-token.ts` | Gọi Server Action kèm token, tự gia hạn 1 lần nếu bị từ chối |
| `src/lib/admin/backend-writes.ts` | Lưu/xoá sản phẩm và tin tức thẳng lên backend (ảnh gửi dạng multipart) |

---

## 4. Những gì website vẫn còn làm phía máy chủ (và vì sao)

1. **Hiển thị trang công khai (SSR/ISR):** đọc API công khai của backend để Google index được và trang tải nhanh. Không dùng token.
2. **Lưu nội dung mà backend chưa có chỗ lưu:** Thông tin chung, nội dung 3 chuyên trang, bài "Giới thiệu".
   - Các nội dung này được lưu bằng Server Action trong `app/admin/actions.ts`.
   - Mỗi lần lưu, máy chủ **hỏi backend** xem token có hợp lệ không, qua `verify-admin.server.ts`.
   - Không có khoá bí mật nào cả.
   - Sau này chuyển sang `/api/v1/common` thì phần này cũng bỏ được (đã ghi TODO).
3. **Làm mới bộ nhớ đệm trang công khai** (`refreshPublicCacheAction`): sau khi admin lưu, khách thấy thay đổi ngay thay vì chờ tối đa 1 phút. Cũng kiểm tra token với backend như trên.

---

## 5. Các lớp bảo mật

| Rủi ro | Biện pháp | Ở đâu |
| --- | --- | --- |
| Lộ mật khẩu | Mật khẩu đi thẳng từ trình duyệt tới backend qua HTTPS. Website không nhận, không ghi log mật khẩu | `admin-auth.ts`, `lib/logger.ts` |
| Lộ token qua log | Logger tự ẩn mọi trường có tên kiểu token, password, authorization, cookie, secret… và mọi chuỗi trông giống JWT | `lib/logger.ts` → `redact()` |
| Token sống lâu trên máy | Access token chỉ ở trong bộ nhớ, sống 15 phút. Refresh token nằm trong `sessionStorage`, xoá khi đóng tab. Không dùng `localStorage`, không dùng cookie | `admin-auth.ts` |
| CSRF (trang lạ lợi dụng phiên) | Không còn cookie phiên, nên trình duyệt không tự gửi gì. Mọi yêu cầu quản trị phải tự gắn Bearer, và mọi lệnh gọi đặt `credentials: "omit"` | `browser-transport.ts` |
| XSS (mã độc chèn vào trang đọc token) | React tự escape nội dung. Nội dung rich-text được lọc bằng sanitize-html (máy chủ) và DOMPurify (trình duyệt). CSP `connect-src` chỉ cho phép gọi tới website và backend, nên mã độc không gửi token đi nơi khác được. Ngoài ra có `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'self'` | `next.config.ts`, `lib/rich-text/*` |
| Clickjacking | `X-Frame-Options: SAMEORIGIN`, `frame-ancestors 'self'` | `next.config.ts` |
| Dò mật khẩu | Backend giới hạn 20 lần đăng nhập/phút cho **mỗi IP thật** | Backend |
| Spam form liên hệ | Có ô bẫy bot ẩn, và backend giới hạn 5 lần/phút cho mỗi IP thật | `use-contact-submit.tsx`, backend |
| Ai đó mở thẳng `/admin/...` | Không có token thì không thấy gì (cổng chuyển sang trang đăng nhập). HTML khu quản trị chỉ chứa dữ liệu công khai; bản nháp và lời nhắn do trình duyệt tải bằng token. Backend từ chối mọi API quản trị không có token hợp lệ | `admin-auth-gate.tsx`, backend |
| Lộ cấu hình trên giao diện | Thông báo cho người dùng chỉ là câu tiếng Việt dễ hiểu. Tên biến môi trường, stack trace và lỗi gốc chỉ nằm trong log máy chủ hoặc console | `lib/logger.ts`, `login-form.tsx`, `config.server.ts` |
| Bị index trang quản trị | `X-Robots-Tag: noindex`, `robots.txt` chặn `/admin` | `next.config.ts`, `app/robots.ts` |

**Rủi ro còn lại (cần biết):**
- Token nằm trong trình duyệt, nên nếu website dính lỗi XSS thì mã độc có thể đọc được refresh token của tab đang mở. Đây là đánh đổi khi không dùng máy chủ trung gian.
- Cách giảm thiểu đã áp dụng: CSP `connect-src`, lọc HTML, token sống ngắn, xoá khi đóng tab.
- Muốn chặt hơn nữa thì backend có thể trả refresh token bằng cookie `HttpOnly; Secure; SameSite`, khi đó JavaScript không đọc được nữa.

---

## 6. Bộ log của website

Tất cả thông điệp ra console (DevTools của trình duyệt và Logs trên Vercel) đi qua `src/lib/logger.ts`:

| Nhãn | Khi nào |
| --- | --- |
| `[ INFO ]` | Việc bình thường (đã đăng xuất, cấu hình hợp lệ…) |
| `[ SUCCESS ]` | Thao tác thành công (đã đăng nhập, đã gửi lời nhắn…) |
| `[ WARNING ]` | Có vấn đề nhưng website vẫn chạy (phiên hết hạn, thiếu `NEXT_PUBLIC_SITE_URL`…) |
| `[ ERROR ]` | Thao tác thất bại; người dùng đã được báo bằng lời dễ hiểu |
| `[ DEBUG ]` | Chỉ hiện khi chạy development |

Cách ghi log:
- Câu đầu tiên luôn là **tiếng Việt dễ hiểu**, ví dụ "Phiên đăng nhập đã hết hạn – vui lòng đăng nhập lại".
- Chi tiết kỹ thuật (mã lỗi, mã tra cứu…) được gập lại trong mục "Chi tiết kỹ thuật" và đã ẩn hết thông tin nhạy cảm.

Ví dụ trong DevTools:

```
[ SUCCESS ] Đăng nhập  Đã đăng nhập với tài khoản "admin"
[ WARNING ] Đăng nhập  Phiên đăng nhập đã hết hạn – vui lòng đăng nhập lại
[ ERROR ]   Kết nối    Không kết nối được máy chủ. Vui lòng kiểm tra mạng và thử lại.   ▸ Chi tiết kỹ thuật
```

Trên Vercel → Logs: `2026-12-04T13:35:25Z [ WARNING ] [Cấu hình] NEXT_PUBLIC_SITE_URL chưa đặt – …`

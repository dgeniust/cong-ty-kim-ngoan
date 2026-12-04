# Triển khai lên Vercel (production)

Áp dụng cho nhánh `auth/v1` trở đi. Website **không còn khoá bí mật nào**, nên chỉ cần 2 biến môi trường.

---

## 1. Biến môi trường

Vào Vercel → Project → **Settings → Environment Variables**.

| Biến | Production | Preview | Bắt buộc | Giá trị |
| --- | --- | --- | :---: | --- |
| `NEXT_PUBLIC_SITE_URL` | ✓ | (tuỳ chọn) | ✓ | Tên miền chính thức, không có `/` ở cuối, ví dụ `https://cong-ty-kim-ngoan.vercel.app` hoặc tên miền riêng. Dùng cho canonical, sitemap, robots, Open Graph. Phải trùng tên miền khai báo với Google Search Console. |
| `API_ORIGIN` | ✓ | ✓ | (nên đặt) | `https://backend-phanbon-production.up.railway.app` (không kèm `/api/v1`). Bỏ trống thì code tự dùng đúng giá trị này. |
| `DATA_DIR` | – | – | – | Không cần trên Vercel (xem mục 4). |

**Biến cần xoá nếu còn:**
- `AUTH_SECRET` và `BFF_MAX_BODY_BYTES`: không còn dùng. Nếu còn, log khởi động sẽ nhắc bằng một dòng `[ WARNING ]`.
- `ADMIN_*` (nếu có từ bản rất cũ).

> `API_ORIGIN` được đưa vào mã trình duyệt **lúc build**, dưới tên `NEXT_PUBLIC_API_ORIGIN`, vì trình duyệt gọi
> thẳng backend. Đây là địa chỉ công khai, không phải bí mật. **Đổi `API_ORIGIN` thì phải Redeploy** để trình duyệt
> nhận giá trị mới.

---

## 2. Cấu hình phía backend (Railway)

1. **CORS:**
   - Backend phải cho phép các tên miền website gọi tới, với method `GET, POST, PUT, PATCH, DELETE` và header `authorization, content-type`.
   - Các tên miền cần cho phép: tên miền production, tên miền riêng (nếu có), các bản Preview của Vercel (`https://cong-ty-kim-ngoan-*.vercel.app`) và `http://localhost:3000` khi làm ở máy.
   - Hiện tại (đã kiểm tra ngày 04/12/2026) backend **chấp nhận mọi origin**, nên website chạy được ngay.
   - **Khuyến nghị cho backend:** chỉ cho phép đúng danh sách tên miền trên, thay vì phản hồi lại mọi origin.
2. **Thời hạn token:** access 900 giây, refresh 2.592.000 giây (30 ngày), theo cấu hình JWT của backend. Website tự đọc `exp` trong token nên không cần cấu hình gì thêm.

---

## 3. Các bước deploy

1. Merge nhánh `auth/v1` vào nhánh mà Vercel dùng làm Production (thường là `main`).
2. Kiểm tra biến môi trường như mục 1, xoá `AUTH_SECRET` cũ.
3. Vercel → Deployments → **Redeploy** (bỏ chọn "Use existing build cache" nếu vừa đổi `API_ORIGIN`).
4. Sau khi deploy xong, mở **Vercel → Logs** và tìm dòng `[ INFO ] [Cấu hình] Cấu hình máy chủ hợp lệ`. Nếu có `[ WARNING ]` hoặc `[ ERROR ]` thì làm theo nội dung dòng đó.

---

## 4. Giới hạn trên Vercel cần biết

| Phần | Lưu ở đâu | Trên Vercel |
| --- | --- | --- |
| Sản phẩm, danh mục, tin tức, ảnh, lời nhắn liên hệ, tài khoản admin | Backend | ✅ Hoạt động đầy đủ |
| Thông tin chung, nội dung 3 chuyên trang, bài "Giới thiệu" | Thư mục `DATA_DIR` của website | ⚠️ Vercel không cho ghi ổ đĩa: website **hiển thị** được nội dung mặc định, nhưng **lưu** sẽ báo "máy chủ website không cho ghi dữ liệu" |

Cách khắc phục dứt điểm (bước tiếp theo đã thống nhất "để sau"):
- Chuyển các nội dung này sang API `/api/v1/common` của backend.
- Trong lúc chờ: sửa nội dung ở máy local, commit thư mục dữ liệu mặc định trong code, hoặc chạy website trên máy chủ có ổ đĩa ghi được (VPS/Docker).

Ảnh logo, banner, ảnh SEO và ảnh chèn giữa bài viết:
- Hiện chỉ nhận **đường dẫn ảnh** (`https://…` hoặc `/images/…`), vì backend chưa có API upload ảnh dùng chung.
- Ảnh sản phẩm và ảnh bìa tin tức thì vẫn tải từ máy lên như bình thường; ảnh gửi thẳng lên backend khi bấm Lưu.

---

## 5. Kiểm tra sau khi deploy

1. Mở `https://<tên-miền>/admin`: phải tự chuyển sang `/admin/login`.
2. Nhập sai mật khẩu: thấy "Tên đăng nhập hoặc mật khẩu không đúng…". **Không** còn thấy chữ `AUTH_SECRET`.
3. Đăng nhập đúng: vào trang Tổng quan, góc trên hiện "Chào…, <tên tài khoản>".
4. Mở DevTools (F12) → Console:
   - Có dòng `[ SUCCESS ] Đăng nhập Đã đăng nhập với tài khoản "…"`.
   - Không có token nào bị in ra.
5. DevTools → Application → Session Storage: chỉ có `kn.admin.refresh` và `kn.admin.user`. Mục Cookies không có `kn_session`.
6. Tải lại trang (F5): vẫn còn đăng nhập. Đóng tab rồi mở lại `/admin`: phải đăng nhập lại.
7. Admin → **Tài khoản** → Lịch sử đăng nhập: IP và thiết bị là **của bạn**, không phải IP của Vercel.
8. Sửa tên một sản phẩm → Lưu → mở trang sản phẩm ngoài website: thấy tên mới ngay.
9. Thêm ảnh sản phẩm từ máy → Lưu → ảnh hiện trên trang sản phẩm.
10. Gửi thử form liên hệ ngoài website → Admin → Lời nhắn liên hệ thấy lời nhắn mới → Xoá.
11. Bấm **Đăng xuất**, rồi mở lại `/admin/san-pham/phanbon`: phải chuyển sang trang đăng nhập.

---

## 6. Chạy ở máy (development)

```bash
cp .env.example .env.local   # tuỳ chọn – mọi biến đều có mặc định
npm install
npm run dev                  # http://localhost:3000 (backend đã cho phép origin này)
```

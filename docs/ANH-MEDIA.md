# Ảnh sản phẩm / tin tức: link cố định `/media/…` và thu nhỏ sẵn

> **Cập nhật 05/12/2026 tối:** backend đã chuyển ảnh sang **Cloudflare R2 công khai**
> (`https://pub-194426ef136748488d51d87ac1bc8869.r2.dev/products/…`): link không chữ ký, không hết hạn.
> Web tối ưu thẳng các link này (`images.remotePatterns`, chỉ đúng host đó – `src/lib/image-hosts.ts`), vẫn thu nhỏ
> sẵn như trước. Route `/media/…` chỉ còn dùng cho ảnh cũ ở kho riêng (nếu còn).
> Trước khi sửa, khối "Dòng sản phẩm tiêu biểu" ở trang chủ hiện chữ thay cho ảnh: bộ tối ưu từ chối host mới (HTTP 400).
> Lưu ý cho backend: Cloudflare khuyên **không dùng `*.r2.dev` cho production** (bị giới hạn tốc độ, không có cache CDN) –
> nên gắn tên miền riêng cho bucket (ví dụ `img.kimngoan.com`), rồi thêm host đó vào `PUBLIC_IMAGE_HOSTS`.

Nhánh `media/v1` · 05/12/2026

## 1. Vấn đề cũ

- Backend trả link ảnh có chữ ký (S3 presigned), **hết hạn sau 16 phút**, mỗi lần ký lại là một link khác.
  Đường dẫn file thì cố định: `/products/1/0c975a7b….webp`. Chỉ phần `?X-Amz-…` đổi.
- Mọi bộ nhớ đệm (trình duyệt, CDN, bộ tối ưu ảnh của Next.js) đều coi link mới là **ảnh mới**. Mỗi lần ký lại,
  web phải tải lại ảnh gốc (có ảnh 5 MB) từ kho, thu nhỏ lại, nên ảnh chậm.
- Trang được cache lâu hơn 16 phút thì chứa link đã hết hạn, nên ảnh lỗi tới khi khách tải lại trang.
- Kể cả khi link ổn định, **khách đầu tiên** của mỗi ảnh vẫn phải chờ ảnh được thu nhỏ (0,5–3 giây).

Các bản vá trước (`expireTime: 780`, cache dữ liệu 7 phút, `router.refresh()` khi ảnh lỗi) chỉ giảm triệu chứng.
Nhánh này đã gỡ hết các bản vá đó.

## 2. Giải pháp

| Thành phần | File | Việc làm |
| --- | --- | --- |
| Đổi link | `src/lib/media/url.ts` | `toMediaUrl()`: link kho ảnh → `/media/<đường dẫn file>`. Dùng trong mapper sản phẩm (`lib/backend/catalog.server.ts`), ảnh bìa tin (`lib/articles/server.ts`) và form sửa sản phẩm. |
| Phục vụ ảnh | `src/app/media/[...path]/route.ts` | Kiểm tra đường dẫn (chỉ webp/png/jpg/gif/avif, không `..`). Lấy link ký còn hạn, tải ảnh từ kho, trả về với `Cache-Control: public, max-age=31536000, s-maxage=31536000, immutable`. Kho từ chối link (hết hạn, lệch giờ) → ký lại 1 lần. File không có trong API công khai → 404, cache 60 giây. |
| Tra link ký | `src/lib/media/signed.server.ts` | Bảng nhớ trong RAM: đường dẫn → link ký + hạn (tính từ `X-Amz-Date` + `X-Amz-Expires`). Nạp từ danh sách sản phẩm và tin công khai: trước tiên từ cache dữ liệu, thiếu hoặc sắp hết hạn (< 60 giây) thì gọi thẳng backend. Gọi thẳng tối đa 1 lần/15 giây và không chạy song song. |
| Thu nhỏ sẵn | `src/lib/media/warm.server.ts` | Gọi trước `/_next/image` cho mọi chiều rộng trang có thể dùng (128 → 1920 px, WebP, q75). Mỗi ảnh thử 1 kích cỡ trước; đã có trong cache thì bỏ qua. Chạy 4 ảnh cùng lúc, mỗi ảnh tối đa 1 lần/giờ trên mỗi máy chủ. |
| Khi nào thu nhỏ sẵn | `app/admin/actions.ts`, `app/api/media/warm/route.ts`, `vercel.json` | (1) Ngay sau khi admin lưu sản phẩm/tin: ảnh của mục đổi trong 24 giờ. (2) Mỗi đêm 2:00 (giờ VN) bằng Vercel Cron: toàn bộ ảnh. (3) Khi `/media` được gọi cho một ảnh: các kích cỡ còn lại của ảnh đó. (4) Thủ công sau mỗi lần deploy. |
| Cấu hình ảnh | `next.config.ts` | Bỏ `remotePatterns` (không còn tối ưu ảnh thẳng từ kho), bỏ `expireTime`. `deviceSizes` giảm còn 5 mức, `imageSizes` còn 5 mức, để mỗi ảnh có ít bản cần thu nhỏ. |
| Cache dữ liệu | `src/lib/api/cache.ts` | Sản phẩm/tin: 7 phút → 1 giờ (trang không còn chứa link hết hạn; admin lưu vẫn cập nhật ngay). |

Kết quả:
- HTML chỉ chứa `/media/…`, không còn link `storageapi.dev`. Link không bao giờ hết hạn, không còn lỗi "phải tải lại trang".
- Mỗi ảnh chỉ thu nhỏ **một lần cho mỗi kích cỡ**, và việc đó làm **trước khi có khách**. Sau đó ảnh lấy từ cache 30 ngày
  (máy chủ) hoặc 1 năm (trình duyệt/CDN).
- Ảnh đổi thì backend đặt tên file mới, nên link mới. Không bao giờ hiện ảnh cũ.
- Chia sẻ Zalo/Facebook dùng link `/media/…` cố định, nên ảnh xem trước không hỏng sau 16 phút.
- Route chỉ phục vụ file mà API công khai đã trả ra, không phải proxy mở.

## 3. Việc cần làm khi deploy

1. Vercel → Settings → Environment Variables: thêm `CRON_SECRET` (Production), chuỗi ngẫu nhiên ≥ 16 ký tự
   (`openssl rand -hex 24`). Redeploy.
2. Sau khi deploy xong, thu nhỏ sẵn toàn bộ ảnh một lần:
   ```
   curl -H "Authorization: Bearer <CRON_SECRET>" https://<tên-miền>/api/media/warm
   ```
   Kết quả dạng `{"photos":120,"cached":0,"warmed":120,"failed":0,"skipped":0}`.
3. Kiểm tra: mở trang sản phẩm → F12 → Network → lọc `media`. Link ảnh dạng `/_next/image?url=%2Fmedia%2F…`; header
   `x-vercel-cache: HIT`.

Chi phí Vercel: mỗi ảnh × 8 kích cỡ = 8 lần "image transformation", **một lần duy nhất** (cache 30 ngày, các lần sau
chỉ là đọc cache). Ví dụ 100 sản phẩm × 3 ảnh ≈ 2.400 lần lúc đầu, sau đó chỉ ảnh mới.

## 4. Giới hạn còn lại

- Nếu deploy ngoài Vercel, chạy nhiều máy chủ: mỗi máy có cache ảnh riêng. Đặt CDN (Cloudflare) phía trước để cache
  `/_next/image` và `/media` (header đã cho phép CDN cache 1 năm).
- Cache ảnh đã thu nhỏ của Vercel bị xoá khi đổi cấu hình ảnh hoặc sau 30 ngày không dùng. Cron hằng đêm tự thu nhỏ lại.
- Ảnh trong admin (bìa tin nháp đọc thẳng từ trình duyệt) vẫn dùng link ký của backend, không qua `/media`.
  Admin luôn lấy dữ liệu mới nên link còn hạn.

## 5. Phía backend (không bắt buộc nữa)

Backend có thể thêm `GET /api/v1/media/<path>` trả 302 sang link vừa ký. Khi đó `signed.server.ts` thay được bằng
một lời gọi đơn giản và bỏ được việc đọc danh sách. Không cần làm để web chạy đúng.

## 6. Đã kiểm tra (backend + kho ảnh giả có chữ ký thật, hết hạn thật)

- HTML trang sản phẩm, danh sách, tin tức: 0 link kho ảnh, toàn bộ là `/media/…`.
- `/media/…` trả 200, `immutable`, đúng `Content-Type`. Đường dẫn lạ, `.svg`, `..`, file không tồn tại → 404.
- Sau khi `/media` được gọi 1 lần, cả 8 kích cỡ đã có sẵn (`X-Nextjs-Cache: HIT`, 2–6 ms).
- Kho đổi khoá ký (link cũ bị 403) → route tự ký lại, trả 200; lần sau không gọi thêm backend.
- `/api/media/warm`: không có khoá → 401; có khoá → thu nhỏ sẵn 7/7 ảnh.
- Chrome giả lập điện thoại 3x, xoá cache: mọi ảnh tải xong, ảnh chậm nhất 30 ms.
- Admin sửa sản phẩm có ảnh rồi lưu, không đổi ảnh: không tải lại ảnh nào lên backend (`files: []`).

# API common – field, cách tải và giải pháp cache

09/12/2026

Kết luận: **API common không bị gọi dồn dập.** Mỗi khoảng 5 phút web chỉ gọi backend tối đa **1 lần**, và lần đó lấy cả 17 khoá. Vẫn còn 3 điểm yếu cần sửa tận gốc (mục 4).

## 1. Trang nào dùng khoá nào

Khoá dùng chung cho mọi trang:

- `web.settings`: thông tin công ty, số điện thoại, Zalo, SEO của 3 ngành. Header, footer, metadata và ảnh chia sẻ đều đọc khoá này.
- `web.hub.nav`: menu trang tổng.
- `web.pages.heads`: ảnh đầu các trang Sản phẩm, Tin tức, Liên hệ.
- `web.product.detail`: nội dung trang chi tiết sản phẩm.

| Chuyên trang | Khoá riêng |
|---|---|
| Trang tổng `/` | `web.hub.home` |
| Phân bón `/phanbon` | `web.phanbon.content`, `web.phanbon.media`, `web.phanbon.plant-doctor`, `web.phanbon.articles` |
| Lốp xe `/lopxe` | `web.lopxe.content`, `web.lopxe.media`, `web.lopxe.tyre-tiers`, `web.lopxe.articles` |
| Sắt thép `/satthep` | `web.satthep.content`, `web.satthep.media`, `web.satthep.calculator`, `web.satthep.articles` |

## 2. Field theo từng khoá

Lấy từ dữ liệu thật trên backend; kích thước là JSON của khoá.

### Trang tổng

- `web.hub.home` (48 field, 6,0 KB):
  - `hero`: `primaryCta{label,href}` và `slides[]{id, eyebrow, titleLines[], lead, image, alt, focus, cta{label,href}}`;
  - `stats[]{value,label}`;
  - `about`: `eyebrow, title, story[]{id,label,text}, quote, quoteBy, image, alt, caption`;
  - `commitments[]{icon,title,text}`;
  - `products`: `eyebrow, title, sectors[]{id, tab, title, text, image, alt, caption}`;
  - `cta{eyebrow,title,text}`;
  - `news{eyebrow, title, allLabel, featureTag}`;
  - `contact{eyebrow, title, lead, formTitle, mapHint, directions}`.
- `web.hub.nav` (2,7 KB): `[]{label, href, kind}`.

### Phân bón

- `web.phanbon.content` (57 field, 5,5 KB):
  - `site{companyName, companyPrefix, logo, phone, email, address, facebook, slogan, seoTitle, seoDescription}`;
  - `nav[]`;
  - `hero{autoplay, slides[]{eyebrow, titleLine1, titleLine2, tagline, description, image, ctaLabel, ctaHref}, stats[]}`;
  - `products{title, subtitle, items[]{title, bullets[], image, ctaLabel, ctaHref}}`;
  - `crops{title, subtitle, items[]{name, description, image}}`;
  - `features[]{icon,title,description}`;
  - `about{title, quote, paragraphs[], image, highlights[], ctaLabel, ctaHref}`;
  - `stories{title, subtitle, items[]}`;
  - `contact{title, subtitle, addressLabel}`;
  - `footer{sloganLine1, sloganLine2, copyright, links[]}`.
- `web.phanbon.media` (2,6 KB):
  - `media.heroVideo` và `media.fieldVideo`, mỗi cái `{sources[], poster, firstFrame, label, credit}`;
  - `copy.field{kicker, title, highlight, lead, tips[]}`;
  - `fieldCrops[]{crop, src, alt, tip}`.
- `web.phanbon.plant-doctor` (9,5 KB, khoá lớn nhất): `zones[]{id,label,hint}` và `symptoms[]{id, zone, icon, tag, title, why, cause, todo[], links[]{label,href}}`.
- `web.phanbon.articles` (3,1 KB): `[]{slug, site, section, title, excerpt, cover, date, author, readingMinutes, tags[], content[]{type,text}}`.

### Lốp xe

- `web.lopxe.content` (35 field, 3,8 KB):
  - `hero{eyebrow, title, highlight, after, description, note, stats[]}`;
  - `sections.{finder, safety, categories, tiers, featured, process, news}`, mỗi mục `{title, highlight, after, subtitle}`;
  - `usps[]`, `services[]`, `about{title, paragraphs[]}`, `cta{title, description}`.
- `web.lopxe.media` (4,0 KB):
  - `media.heroVideo`, `media.roadVideo`;
  - `media.categories.<slug danh mục>{src, alt, credit}`;
  - `media.finder`, `media.promise`, `media.quote`, `media.gallery[]`;
  - `copy.road{kicker, title, highlight, lead, tips[]{tag,title,text}}` và `copy.gallery{…}`.
- `web.lopxe.tyre-tiers` (1,2 KB): `[]{id, name, tagline, brands[], fits[], scores[]{label,value}}`.
- `web.lopxe.articles`: đang trống `[]`.

### Sắt thép

- `web.satthep.content` (3,2 KB):
  - `hero{…}`;
  - `quote{title, status, documents, prices[], notes[]}`;
  - `sections.{categories, tool, genuine, commitments, news}`;
  - `usps[]`, `services[]`, `about`, `cta`.
- `web.satthep.media` (3,8 KB):
  - `media.heroVideo`, `media.siteVideo`;
  - `media.categories.<slug>`, `media.services[]`, `media.promise`, `media.gallery[]`;
  - `copy.site{…tips[]}` và `copy.gallery{…}`.
- `web.satthep.calculator` (0,3 KB): `barLength`, `perM2{low,high}`, `split[]{d,label,share}`.
- `web.satthep.articles`: đang trống `[]`.

### Khoá dùng chung

- `web.settings` (43 field, 2,7 KB):
  - `company{name, legalName, prefix, slogan, hotline, email, address, area, mapQuery, openingHours, zalo, facebook, founded}`;
  - `verticals.{phanbon, lopxe, satthep}`, mỗi ngành `{name, short, tagline, description, phone, phone2, address, contactLabel, seoTitle, seoDescription}`.
- `web.pages.heads` (1,2 KB): `{phanbon|lopxe|satthep}.{san-pham, tin-tuc, lien-he, …}{src, alt}`.
- `web.product.detail` (6,5 KB): `{phanbon|lopxe|satthep}.{band{title,text}, trust[], faq[]{q,a}, faqTitle, moreTitle, ctaKicker, ctaNote, quoteLabel, zaloLabel}`.

## 3. Code đang tải thế nào, có bị gọi dồn dập không

Các bước tải nằm trong `src/lib/common/server.ts`:

1. **Một request lấy cả 17 khoá**: `GET /api/v1/common?per_page=100`.
2. **Dùng chung trong một lượt render**: hàm `cache` của React giúp trang chủ gọi `getWebContent` 6 lần (cùng `getSettings`) mà chỉ tốn 1 lần lấy dữ liệu.
3. **Dùng chung giữa các lượt truy cập**: data cache của Next, tag `common`, sống 300 giây.
4. **Admin lưu thì xoá cache**: `refreshPublicCacheAction` chạy `revalidateTag("common")`, lượt xem kế tiếp lấy dữ liệu mới.
5. **Mỗi khoá được trộn và kiểm tra**: giá trị đã lưu trộn lên giá trị dự phòng rồi kiểm tra bằng schema zod; sai schema hoặc mất kết nối thì dùng dự phòng.

Số đo thật trên backend:

- Gói 17 khoá: 75,7 KB chưa nén, 16,7 KB khi gzip (backend có bật gzip).
- Mỗi lần gọi: khoảng 0,43–0,59 giây.
- 1.000 người xem cùng lúc vẫn chỉ tạo 1 request mỗi 5 phút, cộng 1 request sau mỗi lần admin lưu.

## 4. Ba điểm yếu cần sửa tận gốc

1. **Backend sập đúng lúc cache hết hạn thì web mất nội dung.** Không có bản cache cũ để dùng, toàn trang hiện "Chưa có nội dung". Từ khi tắt nội dung mẫu, rủi ro này rõ hơn. Thường xảy ra ngay sau khi admin lưu hoặc lần đầu sau deploy.
2. **Sửa từ ngoài admin của web thì phải chờ cache tự hết hạn.** Sửa qua Swagger, công cụ khác hoặc admin khác thì web không biết để xoá cache, phải chờ tới 5 phút. Tin tức đang gặp đúng lỗi này, nhưng chờ tới 1 giờ.
3. **Chi phí nhỏ, chưa phải lỗi:**
   - JSON trả về dạng `\uXXXX` nên to hơn bản UTF-8 khoảng 29%;
   - mỗi lần gọi `getWebContent` lại trộn và kiểm tra zod từ đầu;
   - mỗi lần cache hết hạn lại tải cả gói dù trang chỉ cần vài khoá (17 khoá, 16 KB nén: chấp nhận được).

## 5. Đề xuất cách lưu ở backend

Giữ mô hình key/value, mỗi khoá là một khối JSON, bổ sung:

- **Bảng `common`**: `key` (khoá chính), `value` (jsonb), `version` (int, tăng mỗi lần sửa), `updated_at`, `updated_by`.
- **Bảng `common_history`**: lưu lịch sử để khôi phục khi admin lỡ tay.
- **Số phiên bản chung** `site_revision`, tăng sau mỗi lần ghi bất kỳ khoá nào.
- **Đầu đọc công khai**:
  - `GET /api/v1/common` (đã có) trả thêm `revision`;
  - trả JSON UTF-8 thay vì `\uXXXX`;
  - gửi `ETag: "<revision>"`, hỗ trợ `If-None-Match` để trả 304 rỗng khi không đổi;
  - tuỳ chọn `?keys=` hoặc `?prefix=web.lopxe.` để chỉ lấy khoá cần dùng.
- **Webhook sau mỗi lần ghi** vào common, news, products hoặc categories, dù ghi từ đâu:
  - backend gọi `POST https://<web>/api/revalidate` kèm header bí mật (`REVALIDATE_SECRET`) và body `{tags:["common"]}`;
  - sửa luôn lỗi tin tức chậm ở `/phanbon/tin-tuc`.

## 6. Giải pháp phía web

1. **Cache lâu, làm mới theo sự kiện.** Cache `common` 1 ngày hoặc không tự hết hạn; làm mới ngay nhờ admin của web và webhook backend. Backend chỉ bị gọi khi nội dung thật sự đổi.
2. **Giữ bản tốt gần nhất.** Mỗi lần tải thành công thì lưu snapshot; lúc build ghi thêm `common.snapshot.json` làm bản đầu tiên. Backend lỗi thì dùng snapshot, không để trang trống. "Chưa có nội dung" chỉ hiện khi admin thật sự để trống.
3. **Xoá cache thay vì hết hạn ngay.** Khi admin lưu, dùng `revalidateTag(tag, "max")`: người xem vẫn thấy bản cũ trong lúc web tải bản mới ở nền, không còn khoảnh khắc thiếu cache.
4. **Nhớ kết quả kiểm tra của từng khoá.** Mỗi khoá chỉ trộn và kiểm tra zod 1 lần cho mỗi bản dữ liệu.
5. **Thêm route `/api/revalidate`.** Kiểm tra secret, chỉ nhận tag `common`, `news`, `products`, `categories`. Đã có sẵn một nửa trong stash `fix/cache-freshness`.

## Checklist

- ☑ Liệt kê field của 17 khoá và bản đồ trang nào dùng khoá nào (đọc từ dữ liệu thật).
- ☑ Đo số request, kích thước và độ trễ: không bị gọi dồn dập.
- ☐ Backend: thêm `revision`, ETag/304, trả JSON UTF-8, webhook revalidate, bảng `common_history`.
- ☐ Web: route `/api/revalidate`, snapshot bản tốt gần nhất, cache 1 ngày, `revalidateTag(…, "max")`, nhớ kết quả kiểm tra theo khoá.

## Nơi kiểm tra

- Cách tải: `src/lib/common/server.ts` (`loadAll`, `getAll`, `resolve`). Thời gian cache: `src/lib/api/cache.ts`. Xoá cache khi admin lưu: `src/app/admin/actions.ts`.
- Danh sách khoá và schema: `src/lib/common/registry.ts`.
- Dữ liệu thật: `https://backend-phanbon-production.up.railway.app/api/v1/common?per_page=100`.

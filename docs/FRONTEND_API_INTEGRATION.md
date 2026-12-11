# Hợp đồng API backend dành cho agent Frontend

Đối chiếu mã nguồn và OpenAPI ngày **10/12/2026**. Tài liệu tự đầy đủ để agent FE tích hợp website công khai và trang quản trị; không chứa domain production hoặc credentials thật.

Phạm vi: **39 thao tác API nghiệp vụ/hệ thống**, cộng đường dẫn tài liệu Swagger. Mô tả mã nguồn hiện tại, chưa xác nhận Railway đã deploy cùng phiên bản. ID, slug, token và URL ví dụ chỉ minh họa, không phải dữ liệu seed có sẵn.

## Chỉ dẫn bàn giao cho AI làm frontend

Đọc toàn bộ tài liệu này trước khi sửa FE. Dùng API và kiểu dữ liệu bên dưới để thay dữ liệu giả trong website/admin hiện có, giữ framework và quy ước của dự án FE. Base URL lấy từ cấu hình FE được cung cấp; nếu chưa có, báo thiếu cấu hình thay vì tự đoán domain. Không cần đọc lịch sử chat để hiểu hợp đồng API.

1. Đối chiếu các màn hình hiện có với bảng endpoint ở mục 2. Tạo hoặc cập nhật API client, types, bộ lọc, form và xử lý lỗi theo hợp đồng này; không tự thêm endpoint hoặc query.
2. Product có `flag` và `is_published` trong list/detail. Form quản trị cho nhập nhãn tự do tối đa 100 ký tự; website chỉ hiển thị nhãn khi khác chuỗi rỗng. GET product vẫn trả cả hai trạng thái xuất bản; lọc `items` tại FE không làm `total/pages` thành số sản phẩm đã xuất bản.
3. Tìm product gửi `name`, lọc nhãn gửi `flag`; tìm news gửi `title`. Dùng `URLSearchParams`, đưa `page` về 1 khi đổi bộ lọc, hủy/bỏ qua response tìm kiếm cũ để không ghi đè kết quả mới. Không dùng query `search` hoặc `q`.
4. Ảnh là URL public cố định trên R2. Dùng URL backend trả về; cấu hình trình hiển thị ảnh theo hostname thực tế nếu framework yêu cầu. Chỉnh ảnh product bằng `image_items[].id` và `image_plan`; thumbnail news là một File riêng.
5. Common đọc public theo `key`, `value` có thể là mọi kiểu JSON. Chỉ dùng key/shape đã được dự án xác định; ví dụ `footer.contact` trong tài liệu không xác nhận key này đã tồn tại. Liên hệ gửi `site_id`, còn category/product/news dùng `site_type`.
6. Đăng nhập/refresh và mọi thao tác admin dùng đúng loại JWT. Khi lưu, chỉ gửi field ghi; lưu ý PUT product giữ field bị bỏ qua, PUT news cần đủ metadata và nên luôn gửi trạng thái xuất bản.
7. Kiểm tra các ca ở mục 8. Báo rõ màn hình đã nối, cấu hình còn thiếu và kiểm tra thực tế đã làm; phân biệt mock/local với backend đã deploy.

Các cập nhật hiện tại đã được đưa vào bảng API và ví dụ: `flag`, tìm `name`/`title`, R2 public, trạng thái product, hộp thư có bộ lọc/trạng thái đọc và thời hạn lưu. Migration head trong checkout là `0022_remove_cache_webhook`; FE không chạy migration hay nhận secrets backend.

## Mục lục

1. [Quy ước tích hợp](#1-quy-ước-tích-hợp)
2. [Danh mục endpoint](#2-danh-mục-đầy-đủ-endpoint)
3. [Kiểu dữ liệu response](#3-kiểu-dữ-liệu-response)
4. [Chi tiết từng API](#4-chi-tiết-từng-api)
5. [Upload và quản lý ảnh](#5-upload-và-quản-lý-ảnh)
6. [Lỗi và xử lý FE](#6-lỗi-và-xử-lý-fe)
7. [Mẫu gọi API](#7-mẫu-gọi-api)
8. [Luồng màn hình và nghiệm thu](#8-luồng-màn-hình-và-nghiệm-thu)
9. [Giới hạn và đối chiếu](#9-giới-hạn-và-đối-chiếu)
10. [Common và lời nhắn liên hệ](#10-common-và-lời-nhắn-liên-hệ)
11. [Trạng thái xuất bản product](#11-trạng-thái-xuất-bản-product)
12. [Mã hóa và thời hạn lời nhắn](#12-mã-hóa-và-thời-hạn-lời-nhắn)
13. [Nhãn sản phẩm flag](#13-nhãn-sản-phẩm-flag)
14. [Tìm kiếm theo tên và tiêu đề](#14-tìm-kiếm-theo-tên-và-tiêu-đề)
15. [Common có phiên bản và cache FE](#15-common-có-phiên-bản-và-cache-fe)

## 1. Quy ước tích hợp

### 1.1 Base URL, method và Content-Type

- `API_ORIGIN` là origin backend do môi trường FE cung cấp: local thường `http://localhost:8000`, production dùng domain API được cấp. Không tự đoán domain.
- Endpoint dưới đây đã có `/api/v1`. Không ghép lặp thành `/api/v1/api/v1/...`.
- `/health`, `/docs`, `/openapi.json` nằm ngoài prefix nghiệp vụ.
- GET dùng query string, không có body; slug trong path dùng `encodeURIComponent(slug)`.
- JSON dùng `Content-Type: application/json`.
- Upload dùng `FormData`; **không set Content-Type thủ công** vì trình duyệt phải thêm boundary.
- Primitive multipart gửi dưới dạng chuỗi; File gửi đối tượng file thật.
- Không gửi field chỉ đọc: id, timestamps, category nested, children, image_items, published_at hoặc URL ảnh.
- Không gửi nguyên object GET vào POST/PUT. Chọn đúng field ghi trong bảng request.
- Số ID là integer. parent_id/category_id nhận ID, không nhận slug hoặc tên.

### 1.2 Response không có envelope data chung

| Nhóm | Cấu trúc thực tế |
| --- | --- |
| Category list/children | Array trực tiếp |
| Product/news/contact-message list | `{items,page,per_page,total,pages}` |
| Common list | `{items,page,per_page,total,pages,revision}` |
| Common GET không đổi | 304 body rỗng khi gửi If-None-Match; tái dùng JSON đã cache |
| Chi tiết/tạo/cập nhật | Object resource trực tiếp |
| Login | `{access_token,refresh_token}` |
| Refresh | `{access_token}` |
| Login-history | Array trực tiếp |
| Check-slug | `{slug,exists,available}` |
| DELETE thành công | 204, body rỗng; không parse JSON |
| Lỗi | `{message,error_code,request_id,details?}` |
| Contact-message POST | `{id,created_at}` (biên nhận, không trả nội dung) |

Timestamp được serialize thành chuỗi ISO 8601; backend dùng UTC. FE parse Date và hiển thị theo timezone mong muốn. Ví dụ trong tài liệu dùng Z; không ghi timestamp lên server hoặc xử lý theo chuỗi ngày trình bày.

### 1.3 site_type

| Giá trị | Chuyên trang |
| --- | --- |
| 1 | Phân bón |
| 2 | Sắt thép |
| 3 | Lốp xe |

Bỏ query site_type để lấy tổng hợp. Không gửi 0, "all", undefined hoặc chuỗi "null". Category phải cùng site_type với cha; product phải cùng site_type với category.

### 1.4 JWT và CORS

- Public GET không cần token; mọi admin endpoint trừ login yêu cầu Bearer token.
- Header `Authorization: Bearer <access-token>`. Riêng refresh phải dùng **refresh token trong header này**, không gửi token trong body.
- Login trả cả hai token; access mặc định 900 giây, refresh 2.592.000 giây, có thể thay đổi theo cấu hình. Response không có expires_in/profile/role.
- Refresh chỉ trả access mới; giữ refresh token hiện tại.
- Token kiểm tra admin còn tồn tại và active.
- Với 401 AUTH_REQUIRED từ request có bảo vệ: auth adapter FE có thể refresh một lần rồi gọi lại; gom các request hết hạn đồng thời vào một lần refresh đang chạy.
- Refresh 401 thì xóa trạng thái đăng nhập và chuyển về login. Không refresh vô hạn; không refresh khi login sai credentials.
- Đổi mật khẩu không trả token mới và chưa thu hồi token cũ.
- Không có API đăng ký admin, me/profile, logout, revoke hoặc quản lý session. Logout ở FE là xóa trạng thái token.
- Không log token/mật khẩu. Cách lưu token theo thiết kế auth của FE; backend không tự dùng cookie session.
- CORS không bật cookie credentials. Origin FE phải được backend cho phép; CORS/network error có thể không có response JSON.
- X-Request-ID được server sinh, trả ở header và JSON lỗi để đối chiếu. FE không tự giả mạo X-Real-IP hoặc User-Agent; trình duyệt tự gửi User-Agent.

### 1.5 Slug

- POST, PUT có slug và check-slug dùng cùng quy tắc: chữ thường ASCII a-z, số 0-9, dấu - đơn giữa các phần.
- Hợp lệ: `phan-bon-npk-16-16-8`, `abc`, `123`.
- Không hợp lệ: `Phan-Bon`, `phân-bón`, `a_b`, `a/b`, `a--b`, `-abc`, `abc-`, khoảng trắng/tab/xuống dòng/ký tự đặc biệt.
- Tối thiểu 1 ký tự. Tối đa category/product/news: **180/220/260**.
- Backend không tự trim, sinh slug, đổi hoa/thường hoặc bỏ dấu. FE có thể gợi ý slug nhưng phải gửi đúng định dạng.
- Sai định dạng/độ dài trả 422 SLUG_INVALID; trùng trả 409 với mã riêng từng loại.
- Cùng slug có thể dùng ở category, product và news khác nhau; trong một loại phải duy nhất trên mọi site_type, kể cả news nháp.
- API check chỉ nhận slug, **không có exclude_id**. Slug của chính bản ghi hiện tại cũng trả exists=true. Khi sửa không đổi slug, bỏ qua precheck; PUT vẫn được phép giữ slug.
- Check không giữ chỗ: POST/PUT có thể 409 dù check trước đó available=true.
- Slug cũ không bị sửa tự động, GET theo slug cũ vẫn hoạt động; slug gửi vào thao tác ghi/check phải theo quy tắc hiện tại.

### Giới hạn field văn bản khi ghi

| Field | Quy tắc |
| --- | --- |
| Category name | Chuỗi 1–160 ký tự, bắt buộc ở POST/PUT |
| Product name | Chuỗi 1–200 ký tự; bắt buộc khi tạo, tùy chọn khi sửa |
| Product flag | Chuỗi tối đa 100 ký tự, không nhận null; tạo bỏ qua là rỗng, sửa bỏ qua giữ nguyên, gửi rỗng để xóa |
| News title | Chuỗi 1–240 ký tự, bắt buộc ở POST/PUT |
| short_description / long_description | Chuỗi, được rỗng; bắt buộc khi tạo product, bỏ qua để giữ nguyên khi sửa |
| News content | Chuỗi, được rỗng nhưng field phải có ở POST/PUT |
| Slug | Quy tắc và giới hạn theo mục 1.5 |

Không gửi null thay cho chuỗi nếu schema không cho phép. Trong multipart, append null/undefined sẽ thành chuỗi không mong muốn; hãy bỏ field khi muốn giữ nguyên dữ liệu của product.

### 1.6 Phân trang và bộ lọc

- Product/news: page mặc định 1, tối thiểu 1; per_page mặc định 20, tối đa 100.
- Response total là tổng bản ghi khớp bộ lọc, pages là số trang, items là trang hiện tại.
- Trang vượt phạm vi trả items rỗng, không tự coi là 404. Đổi filter nên đưa page về 1.
- order=asc/desc, mặc định desc; backend dùng ID làm thứ tự phụ.
- Product sort_by=id/name/created_at/updated_at, mặc định updated_at; có category_id lọc đúng category, không tự lấy con/cháu.
- News sort_by=id/title/published_at/created_at/updated_at, mặc định published_at.
- Category không phân trang, ID tăng dần; tree=true trả cây.
- Product tìm theo `name` (tối đa 200 ký tự), `flag` (tối đa 100); news public/admin tìm theo `title` (tối đa 240). Tìm chuỗi chứa không phân biệt hoa/thường theo database, không tự trim/bỏ dấu; `%`/`_` là ký tự thật. Bỏ qua hoặc rỗng lấy tất cả; bộ lọc kết hợp bằng AND trước phân trang. Xem mẫu ở mục 7.3 và chi tiết mục 14.
- Không có filter giá, query `is_published`, `category_slug`, `search` hoặc `q` trên API list hiện tại; không tự chế query.
- Content/description là chuỗi; định dạng rich text không được model quy định. Nếu FE render HTML, dùng sanitizer theo thiết kế FE.

### 1.7 Rate limit, quyền đọc và giới hạn request

Mặc định 100 request/phút/endpoint/IP; login 20 request/phút/IP, tính cả thành công/thất bại; health được miễn. Deployment có thể thay đổi cấu hình. Debounce check-slug, hủy request cũ khi người dùng gõ tiếp; không retry vòng lặp khi 429.

Tổng request mặc định tối đa 52.000.000 byte; mỗi ảnh tối đa 5.000.000 byte. Xem phần ảnh để phân biệt nhiều images của product với một thumbnail của news.

| Nhu cầu | API đúng |
| --- | --- |
| List category cho website/admin | GET /api/v1/categories |
| List product cho website (chỉ bản đã đăng) | GET /api/v1/products |
| List product cho admin, gồm draft (`is_published`) | GET /api/v1/admin/products |
| Product để hiển thị (draft trả 404) | GET /api/v1/products/{slug} |
| Product để mở form sửa / xoá (gồm draft, có ID ảnh) | GET /api/v1/admin/products/{product_id} |
| News công khai | GET /api/v1/news và /api/v1/news/{slug} |
| News quản trị, gồm draft | GET /api/v1/admin/news và /api/v1/admin/news/{news_id} |

Cập nhật 11/12/2026: `/api/v1/products` và `/api/v1/news` chỉ trả bản đã đăng; admin dùng `GET /api/v1/admin/products` và `GET /api/v1/admin/news` (lọc `is_published`), chi tiết theo ID ở `/admin/.../{id}`. Admin không được dùng API công khai cho sản phẩm/tin (draft sẽ 404). GET list `/api/v1/admin/categories` vẫn không có (405). Category không có GET admin detail theo ID; lấy slug từ list rồi gọi public detail khi cần.


## 2. Danh mục đầy đủ endpoint

| Method | Đường dẫn đầy đủ | Quyền | Chức năng |
| --- | --- | --- | --- |
| POST | `/api/v1/admin/auth/login` | Public | Đăng nhập admin |
| POST | `/api/v1/admin/auth/change-password` | Access JWT | Đổi mật khẩu admin |
| POST | `/api/v1/admin/auth/refresh` | Refresh JWT | Làm mới access token |
| GET | `/api/v1/admin/auth/login-history` | Access JWT | Xem lịch sử đăng nhập |
| GET | `/api/v1/admin/categories/check-slug` | Access JWT | Kiểm tra slug danh mục |
| GET | `/api/v1/categories` | Public | Danh sách danh mục dùng chung website/admin |
| GET | `/api/v1/categories/{slug}` | Public | Chi tiết danh mục theo slug |
| GET | `/api/v1/categories/{slug}/children` | Public | Danh sách danh mục con theo slug cha |
| POST | `/api/v1/admin/categories` | Access JWT | Tạo danh mục |
| PUT | `/api/v1/admin/categories/{category_id}` | Access JWT | Cập nhật danh mục |
| DELETE | `/api/v1/admin/categories/{category_id}` | Access JWT | Xóa danh mục |
| GET | `/api/v1/admin/products/check-slug` | Access JWT | Kiểm tra slug sản phẩm |
| GET | `/api/v1/products` | Public | Danh sách sản phẩm công khai (chỉ bản đã đăng) |
| GET | `/api/v1/admin/products` | Access JWT | Danh sách sản phẩm admin gồm draft (`is_published`) |
| GET | `/api/v1/products/{slug}` | Public | Chi tiết sản phẩm |
| GET | `/api/v1/admin/products/{product_id}` | Access JWT | Chi tiết sản phẩm admin |
| PUT | `/api/v1/admin/products/{product_id}` | Access JWT | Cập nhật sản phẩm và quản lý ảnh |
| DELETE | `/api/v1/admin/products/{product_id}` | Access JWT | Xóa sản phẩm và ảnh đã upload |
| POST | `/api/v1/admin/products` | Access JWT | Tạo sản phẩm |
| GET | `/api/v1/admin/news/check-slug` | Access JWT | Kiểm tra slug tin tức |
| GET | `/api/v1/news` | Public | Danh sách tin công khai đã xuất bản |
| GET | `/api/v1/news/{slug}` | Public | Chi tiết tin tức |
| GET | `/api/v1/admin/news` | Access JWT | Danh sách tin admin gồm bản nháp |
| POST | `/api/v1/admin/news` | Access JWT | Tạo tin tức |
| GET | `/api/v1/admin/news/{news_id}` | Access JWT | Chi tiết tin admin |
| PUT | `/api/v1/admin/news/{news_id}` | Access JWT | Cập nhật tin tức |
| DELETE | `/api/v1/admin/news/{news_id}` | Access JWT | Xóa tin tức |
| GET | `/health` | Public | Kiểm tra trạng thái dịch vụ |
| GET | `/api/v1/common` | Public | List common dùng chung, phân trang |
| GET | `/api/v1/common/{key}` | Public | Lấy value theo key |
| POST | `/api/v1/admin/common` | Access JWT | Tạo common |
| PUT | `/api/v1/admin/common/{key}` | Access JWT | Thay thế common |
| DELETE | `/api/v1/admin/common/{key}` | Access JWT | Xóa common |
| GET | `/api/v1/admin/common/history` | Access JWT | Lịch sử common, lọc key và phân trang |
| POST | `/api/v1/admin/common/history/{history_id}/restore` | Access JWT | Khôi phục snapshot thành phiên bản mới |
| POST | `/api/v1/contact-messages` | Public | Gửi lời nhắn |
| GET | `/api/v1/admin/contact-messages` | Access JWT | List lời nhắn |
| GET | `/api/v1/admin/contact-messages/{message_id}` | Access JWT | Chi tiết lời nhắn |
| PATCH | `/api/v1/admin/contact-messages/{message_id}` | Access JWT | Đánh dấu đã xem/chưa xem |
| DELETE | `/api/v1/admin/contact-messages/{message_id}` | Access JWT | Xóa lời nhắn |



GET /docs trả HTML và GET /openapi.json trả OpenAPI JSON theo đường dẫn mặc định; chỉ tồn tại khi SWAGGER_ENABLED=true. Hai đường dẫn tài liệu không được tính vào 39 thao tác ở trên.

## 3. Kiểu dữ liệu response

Các schema dưới đây mô tả trường serialize; không lấy nguyên response làm payload ghi. Chỉ gửi field trong bảng request của từng API. ProductCreateResponse có cấu trúc giống AdminProduct. Product runtime không có ảnh trả images=[], dù schema dùng chung có nullable/default cho quá trình load. Category chỉ có children trong biến thể CategoryTree. NewsListItem không có content; ProductListItem không có long_description/image_items.

### Schema Category

| Field | Kiểu | Response | Quy tắc / diễn giải |
| --- | --- | --- | --- |
| `id` | number |  |  |
| `site_type` | number |  | enum=[1, 2, 3]; Loại chuyên trang: 1=phân bón, 2=sắt thép, 3=lốp xe. |
| `name` | string |  | minLength=1; maxLength=160; Tên danh mục, 1–160 ký tự. |
| `slug` | string |  | minLength=1; maxLength=180; pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$"; Chữ thường a-z, số 0-9, dấu - đơn giữa các phần; không khoảng trắng, chữ có dấu hoặc dấu - đầu/cuối. Ví dụ: phan-bon-npk-16-16-8. |
| `parent_id` | number \| null | Có thể null | ID danh mục cha; null để tạo danh mục gốc. |

### Schema CategoryTree

| Field | Kiểu | Response | Quy tắc / diễn giải |
| --- | --- | --- | --- |
| `id` | number |  |  |
| `site_type` | number |  | enum=[1, 2, 3]; Loại chuyên trang: 1=phân bón, 2=sắt thép, 3=lốp xe. |
| `name` | string |  | minLength=1; maxLength=160; Tên danh mục, 1–160 ký tự. |
| `slug` | string |  | minLength=1; maxLength=180; pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$"; Chữ thường a-z, số 0-9, dấu - đơn giữa các phần; không khoảng trắng, chữ có dấu hoặc dấu - đầu/cuối. Ví dụ: phan-bon-npk-16-16-8. |
| `parent_id` | number \| null | Có thể null | ID danh mục cha; null để tạo danh mục gốc. |
| `children` | Array<CategoryTree> |  |  |

### Schema ProductListItem

| Field | Kiểu | Response | Quy tắc / diễn giải |
| --- | --- | --- | --- |
| `is_published` | boolean |  | Trạng thái xuất bản sản phẩm. |
| `id` | number |  | ID sản phẩm. |
| `site_type` | number |  | Loại chuyên trang: 1=phân bón, 2=sắt thép, 3=lốp xe. |
| `name` | string |  | Tên sản phẩm. |
| `slug` | string |  | Slug dùng để lấy chi tiết. |
| `category_id` | number |  | ID danh mục. |
| `flag` | string |  | Nhãn tự nhập; chuỗi rỗng nếu không có. |
| `short_description` | string |  | Mô tả ngắn của sản phẩm. |
| `images` | Array<string> |  | URL public cố định của ảnh trên R2. |
| `created_at` | string |  | format=date-time; Thời điểm tạo sản phẩm. |
| `updated_at` | string |  | format=date-time; Thời điểm cập nhật gần nhất. |
| `category` | Category |  | Danh mục liên quan. |

### Schema Product

| Field | Kiểu | Response | Quy tắc / diễn giải |
| --- | --- | --- | --- |
| `is_published` | boolean |  | Trạng thái xuất bản sản phẩm. |
| `id` | number |  |  |
| `site_type` | number |  | enum=[1, 2, 3]; Loại chuyên trang: 1=phân bón, 2=sắt thép, 3=lốp xe. |
| `name` | string |  | minLength=1; maxLength=200; Tên sản phẩm. |
| `slug` | string |  | minLength=1; maxLength=220; pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$"; Chữ thường a-z, số 0-9, dấu - đơn giữa các phần; không khoảng trắng, chữ có dấu hoặc dấu - đầu/cuối. Ví dụ: phan-bon-npk-16-16-8. |
| `category_id` | number |  | ID danh mục sản phẩm. |
| `flag` | string |  | Nhãn tự nhập; chuỗi rỗng nếu không có. |
| `short_description` | string |  | default=""; Mô tả ngắn; có trong API danh sách và chi tiết. |
| `long_description` | string |  | default=""; Mô tả đầy đủ; chỉ tải ở API chi tiết. |
| `images` | Array<string> \| null | Có thể null | maxItems=10; default=null; Các URL public cố định hiện hành trên R2. |
| `created_at` | string |  | format=date-time |
| `updated_at` | string |  | format=date-time |
| `category` | Category |  |  |

### Schema ProductImage

| Field | Kiểu | Response | Quy tắc / diễn giải |
| --- | --- | --- | --- |
| `id` | number |  |  |
| `url` | string |  | maxLength=2048; format=url; URL public cố định của ảnh trên R2. |
| `position` | number |  | Vị trí hiển thị, bắt đầu từ 0. |

### Schema AdminProduct

| Field | Kiểu | Response | Quy tắc / diễn giải |
| --- | --- | --- | --- |
| `is_published` | boolean |  | Trạng thái xuất bản sản phẩm. |
| `id` | number |  |  |
| `site_type` | number |  | enum=[1, 2, 3]; Loại chuyên trang: 1=phân bón, 2=sắt thép, 3=lốp xe. |
| `name` | string |  | minLength=1; maxLength=200; Tên sản phẩm. |
| `slug` | string |  | minLength=1; maxLength=220; pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$"; Chữ thường a-z, số 0-9, dấu - đơn giữa các phần; không khoảng trắng, chữ có dấu hoặc dấu - đầu/cuối. Ví dụ: phan-bon-npk-16-16-8. |
| `category_id` | number |  | ID danh mục sản phẩm. |
| `flag` | string |  | Nhãn tự nhập; chuỗi rỗng nếu không có. |
| `short_description` | string |  | default=""; Mô tả ngắn; có trong API danh sách và chi tiết. |
| `long_description` | string |  | default=""; Mô tả đầy đủ; chỉ tải ở API chi tiết. |
| `images` | Array<string> \| null | Có thể null | maxItems=10; default=null; Các URL public cố định hiện hành trên R2. |
| `created_at` | string |  | format=date-time |
| `updated_at` | string |  | format=date-time |
| `category` | Category |  |  |
| `image_items` | Array<ProductImage> |  |  |

### Schema NewsListItem

| Field | Kiểu | Response | Quy tắc / diễn giải |
| --- | --- | --- | --- |
| `id` | number |  |  |
| `site_type` | number |  | Loại chuyên trang: 1=phân bón, 2=sắt thép, 3=lốp xe. |
| `title` | string |  |  |
| `slug` | string |  |  |
| `thumbnail` | string \| null | Có thể null | format=url; URL public cố định của ảnh đại diện R2 hoặc null; không trả storage key. |
| `is_published` | boolean |  | Trạng thái xuất bản. |
| `published_at` | string \| null | Có thể null | format=date-time; Thời điểm xuất bản gần nhất; null nếu chưa từng xuất bản. Bài chuyển về nháp vẫn giữ mốc cũ. |
| `created_at` | string |  | format=date-time; Thời điểm tạo. |
| `updated_at` | string |  | format=date-time; Thời điểm cập nhật gần nhất. |

### Schema News

| Field | Kiểu | Response | Quy tắc / diễn giải |
| --- | --- | --- | --- |
| `id` | number |  |  |
| `site_type` | number |  | enum=[1, 2, 3]; Loại chuyên trang: 1=phân bón, 2=sắt thép, 3=lốp xe. |
| `title` | string |  | minLength=1; maxLength=240; Tiêu đề, 1–240 ký tự. |
| `slug` | string |  | minLength=1; maxLength=260; pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$"; Chữ thường a-z, số 0-9, dấu - đơn giữa các phần; không khoảng trắng, chữ có dấu hoặc dấu - đầu/cuối. Ví dụ: phan-bon-npk-16-16-8. |
| `content` | string |  | Nội dung đầy đủ của bài viết. |
| `thumbnail` | string \| null | Có thể null | format=url; URL public cố định của ảnh đại diện R2, null nếu chưa có; upload file qua multipart field thumbnail. |
| `is_published` | boolean |  | default=false; Bài có được hiển thị public hay không; mặc định false. |
| `published_at` | string \| null | Có thể null | format=date-time; Thời điểm xuất bản gần nhất; null nếu chưa từng xuất bản. Giữ mốc cũ khi chuyển về nháp; gán lại khi xuất bản lại. |
| `created_at` | string |  | format=date-time; Thời điểm tạo. |
| `updated_at` | string |  | format=date-time; Thời điểm cập nhật gần nhất. |

### Schema ProductPage

| Field | Kiểu | Response | Quy tắc / diễn giải |
| --- | --- | --- | --- |
| `page` | number |  | Trang hiện tại. |
| `per_page` | number |  | Số item mỗi trang. |
| `total` | number |  | Tổng số item khớp điều kiện. |
| `pages` | number |  | Tổng số trang. |
| `items` | Array<ProductListItem> |  |  |

### Schema NewsPage

| Field | Kiểu | Response | Quy tắc / diễn giải |
| --- | --- | --- | --- |
| `page` | number |  | Trang hiện tại. |
| `per_page` | number |  | Số item mỗi trang. |
| `total` | number |  | Tổng số item khớp điều kiện. |
| `pages` | number |  | Tổng số trang. |
| `items` | Array<NewsListItem> |  |  |

### Schema Token

| Field | Kiểu | Response | Quy tắc / diễn giải |
| --- | --- | --- | --- |
| `access_token` | string |  | JWT dùng gọi API cần access authentication. |
| `refresh_token` | string |  | JWT chỉ dùng để làm mới access token. |

### Schema AccessToken

| Field | Kiểu | Response | Quy tắc / diễn giải |
| --- | --- | --- | --- |
| `access_token` | string |  | JWT dùng gọi API cần access authentication. |

### Schema Message

| Field | Kiểu | Response | Quy tắc / diễn giải |
| --- | --- | --- | --- |
| `message` | string |  | Thông báo kết quả thao tác. |

### Schema IPLocation

| Field | Kiểu | Response | Quy tắc / diễn giải |
| --- | --- | --- | --- |
| `country` | string \| null | Có thể null |  |
| `country_code` | string \| null | Có thể null |  |
| `region` | string \| null | Có thể null |  |
| `city` | string \| null | Có thể null |  |

### Schema LoginDevice

| Field | Kiểu | Response | Quy tắc / diễn giải |
| --- | --- | --- | --- |
| `type` | string |  | enum=["desktop", "mobile", "tablet", "bot", "unknown"] |
| `brand` | string \| null | Có thể null |  |
| `model` | string \| null | Có thể null |  |
| `os` | string \| null | Có thể null |  |
| `os_version` | string \| null | Có thể null |  |
| `browser` | string \| null | Có thể null |  |
| `browser_version` | string \| null | Có thể null |  |

### Schema LoginHistory

| Field | Kiểu | Response | Quy tắc / diễn giải |
| --- | --- | --- | --- |
| `id` | number |  | ID bản ghi lịch sử. |
| `ip_address` | string \| null | Có thể null | IP lúc đăng nhập thành công. |
| `user_agent` | string \| null | Có thể null | User-Agent lúc đăng nhập thành công. |
| `location` | IPLocation \| string \| null | Có thể null | Vị trí gần đúng từ MaxMind; Unknow khi không tra được và bật fallback; null khi tắt tra cứu/fallback hoặc là bản ghi cũ. Không phải GPS. |
| `device` | LoginDevice \| object \| null |  | Thiết bị suy ra từ User-Agent đã lưu; có thể bị giả mạo, null nếu thiếu User-Agent. |
| `created_at` | string |  | format=date-time; Thời điểm đăng nhập. |

### Schema SlugCheckResponse

| Field | Kiểu | Response | Quy tắc / diễn giải |
| --- | --- | --- | --- |
| `slug` | string |  |  |
| `exists` | boolean |  | true nếu slug đã tồn tại trong cùng loại. |
| `available` | boolean |  | true nếu có thể dùng tại thời điểm kiểm tra; không giữ chỗ slug. |

### Schema ApiErrorResponse

| Field | Kiểu | Response | Quy tắc / diễn giải |
| --- | --- | --- | --- |
| `message` | string |  | Thông báo an toàn để hiển thị cho client. |
| `error_code` | string |  | Mã lỗi ổn định để FE xử lý. |
| `request_id` | string \| null | Có thể null | Mã đối chiếu log khi cần hỗ trợ. |
| `details` | unknown \| null | Có thể null | Chi tiết validation nếu có. |

### Schema Health

| Field | Kiểu | Response | Quy tắc / diễn giải |
| --- | --- | --- | --- |
| `status` | string |  | Trạng thái process API; giá trị hiện tại là ok. |

## 4. Chi tiết từng API

Các lỗi 429 do limiter và 500 do hệ thống có thể xảy ra ngoài lỗi nghiệp vụ. Không dựa vào thứ tự phát hiện lỗi nếu một request vi phạm nhiều quy tắc.

### POST /api/v1/admin/auth/login

**Quyền:** Public.

**Body application/json:**

| Field | Kiểu | Bắt buộc khi gửi | Quy tắc / diễn giải |
| --- | --- | --- | --- |
| `username` | string | Có | Tên tài khoản admin. |
| `password` | string | Có | Mật khẩu admin. |

Request JSON mẫu:

~~~json
{
  "username": "admin",
  "password": "Example-password-123!"
}
~~~

**Backend xử lý / FE lưu ý:**

- Xác thực username/password và admin active rồi mới ghi lịch sử thành công, tra MaxMind nếu bật và phát hai token. Sai credentials trả 401 INVALID_CREDENTIALS.

- Login không trả profile/role hoặc expires_in. Lịch sử chỉ lưu đăng nhập thành công, mặc định giữ 150 bản ghi/admin theo cấu hình.

**Thành công:** HTTP 200; application/json → Token.

Response ví dụ:

~~~json
{
  "access_token": "<access-jwt>",
  "refresh_token": "<refresh-jwt>"
}
~~~

**Lỗi khai báo:** 401, 422, 429, 500. Xem bảng error_code ở phần 6. Các status chung của limiter/body limit vẫn có thể xảy ra.

### POST /api/v1/admin/auth/change-password

**Quyền:** Access JWT.

**Body application/json:**

| Field | Kiểu | Bắt buộc khi gửi | Quy tắc / diễn giải |
| --- | --- | --- | --- |
| `current_password` | string | Có | minLength=1; Mật khẩu đang sử dụng. |
| `new_password` | string | Có | pattern="\\A(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9\\s])[\\s\\S]{12,256}\\Z"; 12–256 ký tự, gồm chữ thường, chữ hoa, số và ký tự đặc biệt. |

Request JSON mẫu:

~~~json
{
  "current_password": "Old-password-123!",
  "new_password": "New-password-456!"
}
~~~

**Backend xử lý / FE lưu ý:**

- Kiểm tra mật khẩu hiện tại, chính sách 12–256 ký tự đủ chữ thường/hoa/số/ký tự đặc biệt, và khác mật khẩu cũ.

- Chỉ trả message; chưa thu hồi JWT cũ hoặc cấp token mới. Sai mật khẩu hiện tại/không thay đổi trả 400.

**Thành công:** HTTP 200; application/json → Message.

Response ví dụ:

~~~json
{
  "message": "Đổi mật khẩu thành công."
}
~~~

**Lỗi khai báo:** 400, 401, 422, 500. Xem bảng error_code ở phần 6. Các status chung của limiter/body limit vẫn có thể xảy ra.

### POST /api/v1/admin/auth/refresh

**Quyền:** Refresh JWT.

**Body:** không có.

**Backend xử lý / FE lưu ý:**

- Không body. Dùng refresh token trong Authorization; backend phát access_token mới, không xoay hoặc trả lại refresh token.

- FE giữ refresh token hiện tại; nếu refresh 401 thì kết thúc phiên FE. Không refresh vô hạn.

**Thành công:** HTTP 200; application/json → AccessToken.

Response ví dụ:

~~~json
{
  "access_token": "<new-access-jwt>"
}
~~~

**Lỗi khai báo:** 401, 500. Xem bảng error_code ở phần 6. Các status chung của limiter/body limit vẫn có thể xảy ra.

### GET /api/v1/admin/auth/login-history

**Quyền:** Access JWT.

**Body:** không có.

**Backend xử lý / FE lưu ý:**

- Chỉ 20 lần thành công mới nhất của admin trong access token, không phân trang.

- Location là snapshot lúc login, GET không tra mạng lại. Device suy ra từ User-Agent của bản ghi. FE hỗ trợ location object/chuỗi Unknow/null và device null.

**Thành công:** HTTP 200; application/json → Array<LoginHistory>.

Response ví dụ — Có vị trí và thiết bị:

~~~json
[
  {
    "id": 208,
    "ip_address": "203.0.113.10",
    "user_agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "location": {
      "country": "Vietnam",
      "country_code": "VN",
      "region": "Hanoi",
      "city": "Hanoi"
    },
    "device": {
      "type": "desktop",
      "brand": null,
      "model": null,
      "os": "Windows",
      "os_version": "10",
      "browser": "Chrome",
      "browser_version": "131.0.0"
    },
    "created_at": "2026-11-21T10:15:00Z"
  }
]
~~~

Response ví dụ — MaxMind lỗi/key không dùng được, bật fallback:

~~~json
[
  {
    "id": 209,
    "ip_address": "203.0.113.10",
    "user_agent": null,
    "location": "Unknow",
    "device": null,
    "created_at": "2026-12-02T08:00:00Z"
  }
]
~~~

Response ví dụ — Không có vị trí hoặc bản ghi cũ:

~~~json
[
  {
    "id": 207,
    "ip_address": null,
    "user_agent": null,
    "location": null,
    "device": null,
    "created_at": "2026-11-20T08:00:00Z"
  }
]
~~~

**Lỗi khai báo:** 401, 500. Xem bảng error_code ở phần 6. Các status chung của limiter/body limit vẫn có thể xảy ra.

### GET /api/v1/admin/categories/check-slug

**Quyền:** Access JWT.

**Path/query:**

| Tên | Nơi gửi | Kiểu | Bắt buộc | Quy tắc |
| --- | --- | --- | --- | --- |
| `slug` | query | string | Có | minLength=1; maxLength=180; pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$"; Chữ thường a-z, số 0-9, dấu - đơn giữa các phần; không khoảng trắng, chữ có dấu hoặc dấu - đầu/cuối. Ví dụ: phan-bon-npk-16-16-8. |

**Body:** không có.

**Backend xử lý / FE lưu ý:**

- Access JWT; chỉ query slug, gồm mọi site_type và cả news draft. Backend validate rồi trả exists/available.

- Không có exclude_id và không giữ chỗ; giữ slug ban đầu khi sửa thì FE bỏ qua precheck, nhưng vẫn xử lý 409 ở POST/PUT.

**Thành công:** HTTP 200; application/json → SlugCheckResponse.

Response ví dụ — Slug chưa dùng:

~~~json
{
  "slug": "example-slug",
  "exists": false,
  "available": true
}
~~~

Response ví dụ — Slug đã tồn tại:

~~~json
{
  "slug": "example-slug",
  "exists": true,
  "available": false
}
~~~

**Lỗi khai báo:** 401, 422, 500. Xem bảng error_code ở phần 6. Các status chung của limiter/body limit vẫn có thể xảy ra.

### GET /api/v1/categories

**Quyền:** Public.

**Path/query:**

| Tên | Nơi gửi | Kiểu | Bắt buộc | Quy tắc |
| --- | --- | --- | --- | --- |
| `site_type` | query | number \| null | Không | enum=[1, 2, 3, null]; default=null; 1=phân bón, 2=sắt thép, 3=lốp xe; bỏ qua để lấy tất cả chuyên trang. |
| `tree` | query | boolean | Không | default=false; true để trả danh mục gốc kèm cây children; mặc định false trả danh sách phẳng. |

**Body:** không có.

**Backend xử lý / FE lưu ý:**

- Lọc site_type, ID tăng dần; mặc định array phẳng, tree=true chỉ node gốc có children đệ quy, lá children=[].

- Không phân trang. Website/admin dùng chung endpoint; một lần gọi tree=true đủ dựng menu.

**Thành công:** HTTP 200; application/json → Array<CategoryTree>.

Response ví dụ — Mặc định: danh sách phẳng:

~~~json
[
  {
    "id": 3,
    "site_type": 1,
    "name": "Phân bón",
    "slug": "phan-bon",
    "parent_id": null
  },
  {
    "id": 4,
    "site_type": 1,
    "name": "Phân bón lá",
    "slug": "phan-bon-la",
    "parent_id": 3
  }
]
~~~

Response ví dụ — tree=true: danh mục gốc kèm cây con:

~~~json
[
  {
    "id": 3,
    "site_type": 1,
    "name": "Phân bón",
    "slug": "phan-bon",
    "parent_id": null,
    "children": [
      {
        "id": 4,
        "site_type": 1,
        "name": "Phân bón lá",
        "slug": "phan-bon-la",
        "parent_id": 3,
        "children": []
      }
    ]
  }
]
~~~

**Lỗi khai báo:** 422, 500. Xem bảng error_code ở phần 6. Các status chung của limiter/body limit vẫn có thể xảy ra.

### GET /api/v1/categories/{slug}

**Quyền:** Public.

**Path/query:**

| Tên | Nơi gửi | Kiểu | Bắt buộc | Quy tắc |
| --- | --- | --- | --- | --- |
| `slug` | path | string | Có | minLength=1 |

**Body:** không có.

**Backend xử lý / FE lưu ý:**

- Trả node theo slug kèm toàn bộ cây con, kể cả khi node là category con. Không trả ancestor chain/parent object.

- Không có slug trả 404; dùng parent_id để biết cha.

**Thành công:** HTTP 200; application/json → CategoryTree.

Response ví dụ:

~~~json
{
  "id": 3,
  "site_type": 1,
  "name": "Phân bón",
  "slug": "phan-bon",
  "parent_id": null,
  "children": []
}
~~~

**Lỗi khai báo:** 404, 500. Xem bảng error_code ở phần 6. Các status chung của limiter/body limit vẫn có thể xảy ra.

### GET /api/v1/categories/{slug}/children

**Quyền:** Public.

**Path/query:**

| Tên | Nơi gửi | Kiểu | Bắt buộc | Quy tắc |
| --- | --- | --- | --- | --- |
| `slug` | path | string | Có | minLength=1 |

**Body:** không có.

**Backend xử lý / FE lưu ý:**

- Chỉ con trực tiếp, ID tăng dần, không có grandchildren/children nested.

- Cha tồn tại nhưng không con trả []; cha không tồn tại trả 404.

**Thành công:** HTTP 200; application/json → Array<Category>.

Response ví dụ:

~~~json
[
  {
    "id": 4,
    "site_type": 1,
    "name": "Phân bón lá",
    "slug": "phan-bon-la",
    "parent_id": 3
  }
]
~~~

**Lỗi khai báo:** 404, 500. Xem bảng error_code ở phần 6. Các status chung của limiter/body limit vẫn có thể xảy ra.

### POST /api/v1/admin/categories

**Quyền:** Access JWT.

**Body application/json:**

| Field | Kiểu | Bắt buộc khi gửi | Quy tắc / diễn giải |
| --- | --- | --- | --- |
| `site_type` | number | Có | enum=[1, 2, 3]; Loại chuyên trang: 1=phân bón, 2=sắt thép, 3=lốp xe. |
| `name` | string | Có | minLength=1; maxLength=160; Tên danh mục, 1–160 ký tự. |
| `slug` | string | Có | minLength=1; maxLength=180; pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$"; Chữ thường a-z, số 0-9, dấu - đơn giữa các phần; không khoảng trắng, chữ có dấu hoặc dấu - đầu/cuối. Ví dụ: phan-bon-npk-16-16-8. |
| `parent_id` | number \| null | Không | ID danh mục cha; null để tạo danh mục gốc. |

Request JSON mẫu:

~~~json
{
  "site_type": 1,
  "name": "Phân bón",
  "slug": "phan-bon",
  "parent_id": null
}
~~~

**Backend xử lý / FE lưu ý:**

- site_type/name/slug bắt buộc; parent_id bỏ qua hoặc null để tạo gốc. Kiểm tra cha tồn tại và cùng site_type.

- Không có thumbnail category. Kiểm tra slug rồi commit và trả resource.

**Thành công:** HTTP 201; application/json → Category.

Response ví dụ:

~~~json
{
  "id": 3,
  "site_type": 1,
  "name": "Phân bón",
  "slug": "phan-bon",
  "parent_id": null
}
~~~

**Lỗi khai báo:** 400, 401, 404, 409, 422, 500. Xem bảng error_code ở phần 6. Các status chung của limiter/body limit vẫn có thể xảy ra.

Lỗi 409 mẫu:

~~~json
{
  "message": "Slug danh mục đã tồn tại. Vui lòng chọn slug khác.",
  "error_code": "CATEGORY_SLUG_EXISTS",
  "request_id": "<request-id>"
}
~~~

### PUT /api/v1/admin/categories/{category_id}

**Quyền:** Access JWT.

**Path/query:**

| Tên | Nơi gửi | Kiểu | Bắt buộc | Quy tắc |
| --- | --- | --- | --- | --- |
| `category_id` | path | number | Có | minimum=0 |

**Body application/json:**

| Field | Kiểu | Bắt buộc khi gửi | Quy tắc / diễn giải |
| --- | --- | --- | --- |
| `site_type` | number | Có | enum=[1, 2, 3]; Loại chuyên trang: 1=phân bón, 2=sắt thép, 3=lốp xe. |
| `name` | string | Có | minLength=1; maxLength=160; Tên danh mục, 1–160 ký tự. |
| `slug` | string | Có | minLength=1; maxLength=180; pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$"; Chữ thường a-z, số 0-9, dấu - đơn giữa các phần; không khoảng trắng, chữ có dấu hoặc dấu - đầu/cuối. Ví dụ: phan-bon-npk-16-16-8. |
| `parent_id` | number \| null | Không | ID danh mục cha; null để tạo danh mục gốc. |

Request JSON mẫu:

~~~json
{
  "site_type": 1,
  "name": "Phân bón lá",
  "slug": "phan-bon-la",
  "parent_id": 3
}
~~~

**Backend xử lý / FE lưu ý:**

- Metadata site_type/name/slug vẫn bắt buộc. Bỏ parent_id giữ cha, null chuyển gốc, ID để đổi cha.

- Chặn self-parent/vòng lặp/cha khác site; không đổi site_type khi còn con/product. Giữ slug cũ hợp lệ được phép.

**Thành công:** HTTP 200; application/json → Category.

Response ví dụ:

~~~json
{
  "id": 4,
  "site_type": 1,
  "name": "Phân bón lá",
  "slug": "phan-bon-la",
  "parent_id": 3
}
~~~

**Lỗi khai báo:** 400, 401, 404, 409, 422, 500. Xem bảng error_code ở phần 6. Các status chung của limiter/body limit vẫn có thể xảy ra.

Lỗi 409 mẫu:

~~~json
{
  "message": "Slug danh mục đã tồn tại. Vui lòng chọn slug khác.",
  "error_code": "CATEGORY_SLUG_EXISTS",
  "request_id": "<request-id>"
}
~~~

### DELETE /api/v1/admin/categories/{category_id}

**Quyền:** Access JWT.

**Path/query:**

| Tên | Nơi gửi | Kiểu | Bắt buộc | Quy tắc |
| --- | --- | --- | --- | --- |
| `category_id` | path | number | Có | minimum=0 |

**Body:** không có.

**Backend xử lý / FE lưu ý:**

- Chặn xóa nếu có con/product, trả 409 CATEGORY_HAS_DEPENDENTS. Xóa thành công 204 không body.

**Thành công:** HTTP 204.

Body rỗng; không gọi response.json().

**Lỗi khai báo:** 401, 404, 409, 500. Xem bảng error_code ở phần 6. Các status chung của limiter/body limit vẫn có thể xảy ra.

Lỗi 409 mẫu:

~~~json
{
  "message": "Không thể xóa danh mục đang có danh mục con hoặc sản phẩm.",
  "error_code": "CATEGORY_HAS_DEPENDENTS",
  "request_id": "<request-id>"
}
~~~

### GET /api/v1/admin/products/check-slug

**Quyền:** Access JWT.

**Path/query:**

| Tên | Nơi gửi | Kiểu | Bắt buộc | Quy tắc |
| --- | --- | --- | --- | --- |
| `slug` | query | string | Có | minLength=1; maxLength=220; pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$"; Chữ thường a-z, số 0-9, dấu - đơn giữa các phần; không khoảng trắng, chữ có dấu hoặc dấu - đầu/cuối. Ví dụ: phan-bon-npk-16-16-8. |

**Body:** không có.

**Backend xử lý / FE lưu ý:**

- Access JWT; chỉ query slug, gồm mọi site_type và cả news draft. Backend validate rồi trả exists/available.

- Không có exclude_id và không giữ chỗ; giữ slug ban đầu khi sửa thì FE bỏ qua precheck, nhưng vẫn xử lý 409 ở POST/PUT.

**Thành công:** HTTP 200; application/json → SlugCheckResponse.

Response ví dụ — Slug chưa dùng:

~~~json
{
  "slug": "example-slug",
  "exists": false,
  "available": true
}
~~~

Response ví dụ — Slug đã tồn tại:

~~~json
{
  "slug": "example-slug",
  "exists": true,
  "available": false
}
~~~

**Lỗi khai báo:** 401, 422, 500. Xem bảng error_code ở phần 6. Các status chung của limiter/body limit vẫn có thể xảy ra.

### GET /api/v1/products

**Quyền:** Public.

**Path/query:**

| Tên | Nơi gửi | Kiểu | Bắt buộc | Quy tắc |
| --- | --- | --- | --- | --- |
| `name` | query | string | Không | Tối đa 200 ký tự; tìm chuỗi chứa không phân biệt hoa/thường theo database; bỏ qua/rỗng không lọc; %/_ là ký tự thật. |
| `page` | query | number | Không | minimum=1; default=1; Trang bắt đầu từ 1. |
| `per_page` | query | number | Không | minimum=1; maximum=100; default=20; Số item/trang, từ 1 đến 100. |
| `sort_by` | query | string | Không | enum=["id", "name", "created_at", "updated_at"]; default="updated_at"; Cột sắp xếp được hỗ trợ. |
| `order` | query | string | Không | enum=["asc", "desc"]; default="desc"; Chiều sắp xếp. |
| `category_id` | query | number \| null | Không | minimum=1; default=null; Lọc theo ID danh mục; bỏ qua để lấy tất cả. |
| `site_type` | query | number \| null | Không | enum=[1, 2, 3, null]; default=null; 1=phân bón, 2=sắt thép, 3=lốp xe; bỏ qua để lấy feed tổng hợp. |
| `flag` | query | string | Không | Tối đa 100 ký tự; tìm nhãn chứa chuỗi nhập, không phân biệt hoa/thường theo database. Bỏ qua hoặc rỗng lấy mọi nhãn. Backend tự thêm % hai đầu; %/_ nhập vào là ký tự thật. |

**Body:** không có.

**Backend xử lý / FE lưu ý:**

- Lọc site_type/category_id/flag/name rồi phân trang, sắp xếp. category_id chỉ đúng danh mục đó, không tự lấy product trong các con.

- Chỉ tải short_description, không tải long_description. Có category nested và images URL. Admin cũng dùng list này.

**Thành công:** HTTP 200; application/json → ProductPage.

Response ví dụ:

~~~json
{
  "items": [
    {
      "id": 41,
      "site_type": 1,
      "name": "NPK 16-16-8",
      "slug": "npk-16-16-8",
      "category_id": 3,
      "is_published": true,
      "flag": "Hàng mới",
      "short_description": "Phân bón hỗn hợp NPK.",
      "images": [
        "https://pub-example.r2.dev/products/41/photo.jpg"
      ],
      "created_at": "2026-11-21T10:00:00Z",
      "updated_at": "2026-11-21T10:30:00Z",
      "category": {
        "id": 3,
        "site_type": 1,
        "name": "Phân bón",
        "slug": "phan-bon",
        "parent_id": null
      }
    }
  ],
  "page": 1,
  "per_page": 20,
  "total": 1,
  "pages": 1
}
~~~

**Lỗi khai báo:** 422, 500. Xem bảng error_code ở phần 6. Các status chung của limiter/body limit vẫn có thể xảy ra.

### GET /api/v1/products/{slug}

**Quyền:** Public.

**Path/query:**

| Tên | Nơi gửi | Kiểu | Bắt buộc | Quy tắc |
| --- | --- | --- | --- | --- |
| `slug` | path | string | Có | minLength=1 |

**Body:** không có.

**Backend xử lý / FE lưu ý:**

- Trả cả hai mô tả, category và images URL; không có image_items. Product trả is_published; GET hiện trả cả hai trạng thái.

**Thành công:** HTTP 200; application/json → Product.

Response ví dụ:

~~~json
{
  "id": 41,
  "site_type": 1,
  "name": "NPK 16-16-8",
  "slug": "npk-16-16-8",
  "category_id": 3,
  "is_published": true,
  "flag": "Hàng mới",
  "short_description": "Phân bón hỗn hợp NPK.",
  "long_description": "Phân bón hỗn hợp NPK.",
  "images": [
    "https://pub-example.r2.dev/products/41/photo.jpg"
  ],
  "created_at": "2026-11-21T10:00:00Z",
  "updated_at": "2026-11-21T10:30:00Z",
  "category": {
    "id": 3,
    "site_type": 1,
    "name": "Phân bón",
    "slug": "phan-bon",
    "parent_id": null
  }
}
~~~

**Lỗi khai báo:** 404, 500. Xem bảng error_code ở phần 6. Các status chung của limiter/body limit vẫn có thể xảy ra.

### GET /api/v1/admin/products

**Quyền:** Access JWT. **Query:** giống `GET /api/v1/products` (`name, flag, page, per_page, sort_by, order, category_id, site_type`) + `is_published` (`true` = đã đăng, `false` = nháp, bỏ trống = cả hai).

**Kết quả:** `200 ProductPage { items, page, per_page, total, pages }`. **Lỗi:** 401, 422, 500.

Web dùng ở: bảng sản phẩm admin (15/trang, các tab Tất cả / Đã đăng / Nháp), số đếm ở sidebar và trang tổng quan, kiểm tra slug trùng khi nhập Excel. Không cache (có token).

### GET /api/v1/admin/products/{product_id}

**Quyền:** Access JWT.

**Path/query:**

| Tên | Nơi gửi | Kiểu | Bắt buộc | Quy tắc |
| --- | --- | --- | --- | --- |
| `product_id` | path | number | Có | minimum=0 |

**Body:** không có.

**Backend xử lý / FE lưu ý:**

- Trả đầy đủ theo ID, thêm image_items={id,url,position}[] phục vụ editor. Không suy ID ảnh từ URL hoặc chỉ số array.

**Thành công:** HTTP 200; application/json → AdminProduct.

Response ví dụ:

~~~json
{
  "id": 41,
  "site_type": 1,
  "name": "NPK 16-16-8",
  "slug": "npk-16-16-8",
  "category_id": 3,
  "is_published": true,
  "flag": "Hàng mới",
  "short_description": "Phân bón hỗn hợp NPK.",
  "long_description": "Phân bón hỗn hợp NPK.",
  "images": [
    "https://pub-example.r2.dev/products/41/photo.jpg"
  ],
  "image_items": [
    {
      "id": 91,
      "url": "https://pub-example.r2.dev/products/41/photo.jpg",
      "position": 0
    }
  ],
  "created_at": "2026-11-21T10:00:00Z",
  "updated_at": "2026-11-21T10:30:00Z",
  "category": {
    "id": 3,
    "site_type": 1,
    "name": "Phân bón",
    "slug": "phan-bon",
    "parent_id": null
  }
}
~~~

**Lỗi khai báo:** 401, 404, 500. Xem bảng error_code ở phần 6. Các status chung của limiter/body limit vẫn có thể xảy ra.

### PUT /api/v1/admin/products/{product_id}

**Quyền:** Access JWT.

**Path/query:**

| Tên | Nơi gửi | Kiểu | Bắt buộc | Quy tắc |
| --- | --- | --- | --- | --- |
| `product_id` | path | number | Có | minimum=0 |

**Body multipart/form-data:**

| Field | Kiểu | Bắt buộc khi gửi | Quy tắc / diễn giải |
| --- | --- | --- | --- |
| `site_type` | number | Không | enum=[1, 2, 3] |
| `name` | string | Không |  |
| `slug` | string | Không | minLength=1; maxLength=220; pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$"; Chữ thường a-z, số 0-9, dấu - đơn giữa các phần; không khoảng trắng, chữ có dấu hoặc dấu - đầu/cuối. Ví dụ: phan-bon-npk-16-16-8. |
| `category_id` | number | Không |  |
| `flag` | string | Không | Nhãn tùy chọn tối đa 100 ký tự; POST mặc định rỗng, PUT bỏ qua giữ nguyên và gửi chuỗi rỗng để xóa. |
| `short_description` | string | Không |  |
| `long_description` | string | Không |  |
| `image_plan` | string | Không | JSON array theo thứ tự cuối; mỗi item là {image_id} hoặc {file_index}. |
| `is_published` | boolean | Không | Bỏ qua giữ nguyên trạng thái. FormData gửi chuỗi true/false. |
| `images` | Array<File> | Không | Tối đa 10 file ảnh, 5 MB/file. |

Primitive gửi dạng chuỗi trong FormData, File gửi file thật. Xem mẫu gọi ở phần 7; không set Content-Type thủ công.

**Backend xử lý / FE lưu ý:**

- Chỉ multipart; metadata đều tùy chọn. Bỏ field giữ nguyên; chuỗi mô tả rỗng xóa nội dung mô tả.

- Đổi site_type cần category_id cùng site mới. Không gửi ảnh/plan giữ ảnh; có file không plan nối cuối; có plan thì đó là toàn bộ danh sách cuối.

- Upload mới rồi chỉnh metadata/thứ tự, xóa object cũ bị bỏ và commit. Lỗi rollback/dọn file mới; xem phần ảnh về giới hạn transaction Bucket/DB.

**Thành công:** HTTP 200; application/json → AdminProduct.

Response ví dụ:

~~~json
{
  "id": 41,
  "site_type": 1,
  "name": "NPK 16-16-8 mới",
  "slug": "phan-bon-npk-16-16-8",
  "category_id": 3,
  "is_published": true,
  "flag": "Hàng mới",
  "short_description": "Mô tả đã cập nhật.",
  "long_description": "Mô tả đã cập nhật.",
  "images": [
    "https://pub-example.r2.dev/products/41/new-image.jpg"
  ],
  "image_items": [
    {
      "id": 92,
      "url": "https://pub-example.r2.dev/products/41/new-image.jpg",
      "position": 0
    }
  ],
  "created_at": "2026-11-21T10:00:00Z",
  "updated_at": "2026-11-21T10:30:00Z",
  "category": {
    "id": 3,
    "site_type": 1,
    "name": "Phân bón",
    "slug": "phan-bon",
    "parent_id": null
  }
}
~~~

**Lỗi khai báo:** 400, 401, 404, 409, 413, 415, 422, 500. Xem bảng error_code ở phần 6. Các status chung của limiter/body limit vẫn có thể xảy ra.

Lỗi 409 mẫu:

~~~json
{
  "message": "Slug sản phẩm đã tồn tại. Vui lòng chọn slug khác.",
  "error_code": "PRODUCT_SLUG_EXISTS",
  "request_id": "<request-id>"
}
~~~

### DELETE /api/v1/admin/products/{product_id}

**Quyền:** Access JWT.

**Path/query:**

| Tên | Nơi gửi | Kiểu | Bắt buộc | Quy tắc |
| --- | --- | --- | --- | --- |
| `product_id` | path | number | Có | minimum=0 |

**Body:** không có.

**Backend xử lý / FE lưu ý:**

- Xóa product cùng toàn bộ ảnh Bucket; chỉ hoàn tất DB khi Bucket báo thành công. 204 không body, storage lỗi trả 500.

**Thành công:** HTTP 204.

Body rỗng; không gọi response.json().

**Lỗi khai báo:** 401, 404, 500. Xem bảng error_code ở phần 6. Các status chung của limiter/body limit vẫn có thể xảy ra.

### POST /api/v1/admin/products

**Quyền:** Access JWT.

**Body multipart/form-data:**

| Field | Kiểu | Bắt buộc khi gửi | Quy tắc / diễn giải |
| --- | --- | --- | --- |
| `site_type` | number | Có | enum=[1, 2, 3] |
| `name` | string | Có |  |
| `slug` | string | Có | minLength=1; maxLength=220; pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$"; Chữ thường a-z, số 0-9, dấu - đơn giữa các phần; không khoảng trắng, chữ có dấu hoặc dấu - đầu/cuối. Ví dụ: phan-bon-npk-16-16-8. |
| `category_id` | number | Có |  |
| `flag` | string | Không | Nhãn tùy chọn tối đa 100 ký tự; POST mặc định rỗng, PUT bỏ qua giữ nguyên và gửi chuỗi rỗng để xóa. |
| `short_description` | string | Có |  |
| `long_description` | string | Có |  |
| `is_published` | boolean | Không | Mặc định true. FormData gửi chuỗi true/false. |
| `images` | Array<File> | Không | Tối đa 10 file ảnh, 5 MB/file. |

Primitive gửi dạng chuỗi trong FormData, File gửi file thật. Xem mẫu gọi ở phần 7; không set Content-Type thủ công.

**Backend xử lý / FE lưu ý:**

- Chỉ multipart. site_type/name/slug/category_id/short_description/long_description bắt buộc; hai mô tả có thể rỗng.

- images là nhiều File lặp cùng key, tối đa 10, không gửi image_id/image_plan lúc tạo.

- Kiểm tra slug/site/category/file, tạo ID, upload rồi commit; lỗi rollback DB và cố gắng dọn file mới. Response 201 có image_items do backend sinh.

**Thành công:** HTTP 201; application/json → ProductCreateResponse.

Response ví dụ:

~~~json
{
  "id": 41,
  "site_type": 1,
  "name": "Phân bón NPK 16-16-8",
  "slug": "phan-bon-npk-16-16-8",
  "category_id": 3,
  "is_published": true,
  "flag": "Hàng mới",
  "short_description": "Phân bón hỗn hợp NPK.",
  "long_description": "Phân bón hỗn hợp NPK.",
  "images": [
    "https://pub-example.r2.dev/products/41/image.jpg"
  ],
  "image_items": [
    {
      "id": 91,
      "url": "https://pub-example.r2.dev/products/41/image.jpg",
      "position": 0
    }
  ],
  "created_at": "2026-11-21T10:00:00Z",
  "updated_at": "2026-11-21T10:00:00Z",
  "category": {
    "id": 3,
    "site_type": 1,
    "name": "Phân bón",
    "slug": "phan-bon",
    "parent_id": null
  }
}
~~~

**Lỗi khai báo:** 400, 401, 404, 409, 413, 415, 422, 500. Xem bảng error_code ở phần 6. Các status chung của limiter/body limit vẫn có thể xảy ra.

Lỗi 409 mẫu:

~~~json
{
  "message": "Slug sản phẩm đã tồn tại. Vui lòng chọn slug khác.",
  "error_code": "PRODUCT_SLUG_EXISTS",
  "request_id": "<request-id>"
}
~~~

### GET /api/v1/admin/news/check-slug

**Quyền:** Access JWT.

**Path/query:**

| Tên | Nơi gửi | Kiểu | Bắt buộc | Quy tắc |
| --- | --- | --- | --- | --- |
| `slug` | query | string | Có | minLength=1; maxLength=260; pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$"; Chữ thường a-z, số 0-9, dấu - đơn giữa các phần; không khoảng trắng, chữ có dấu hoặc dấu - đầu/cuối. Ví dụ: phan-bon-npk-16-16-8. |

**Body:** không có.

**Backend xử lý / FE lưu ý:**

- Access JWT; chỉ query slug, gồm mọi site_type và cả news draft. Backend validate rồi trả exists/available.

- Không có exclude_id và không giữ chỗ; giữ slug ban đầu khi sửa thì FE bỏ qua precheck, nhưng vẫn xử lý 409 ở POST/PUT.

**Thành công:** HTTP 200; application/json → SlugCheckResponse.

Response ví dụ — Slug chưa dùng:

~~~json
{
  "slug": "example-slug",
  "exists": false,
  "available": true
}
~~~

Response ví dụ — Slug đã tồn tại:

~~~json
{
  "slug": "example-slug",
  "exists": true,
  "available": false
}
~~~

**Lỗi khai báo:** 401, 422, 429, 500. Xem bảng error_code ở phần 6. Các status chung của limiter/body limit vẫn có thể xảy ra.

### GET /api/v1/news

**Quyền:** Public.

**Path/query:**

| Tên | Nơi gửi | Kiểu | Bắt buộc | Quy tắc |
| --- | --- | --- | --- | --- |
| `title` | query | string | Không | Tối đa 240 ký tự; tìm chuỗi chứa không phân biệt hoa/thường theo database; bỏ qua/rỗng không lọc; %/_ là ký tự thật. |
| `page` | query | number | Không | minimum=1; default=1; Trang bắt đầu từ 1. |
| `per_page` | query | number | Không | minimum=1; maximum=100; default=20; Số item/trang, từ 1 đến 100. |
| `sort_by` | query | string | Không | enum=["id", "title", "published_at", "created_at", "updated_at"]; default="published_at"; Cột sắp xếp được hỗ trợ. |
| `order` | query | string | Không | enum=["asc", "desc"]; default="desc"; Chiều sắp xếp. |
| `site_type` | query | number \| null | Không | enum=[1, 2, 3, null]; default=null; 1=phân bón, 2=sắt thép, 3=lốp xe; bỏ qua để lấy feed tổng hợp. |

**Body:** không có.

**Backend xử lý / FE lưu ý:**

- Chỉ is_published=true; list có thumbnail nhưng không tải content. Không có query để mở draft cho public.

**Thành công:** HTTP 200; application/json → NewsPage.

Response ví dụ:

~~~json
{
  "items": [
    {
      "id": 6,
      "site_type": 1,
      "title": "Thị trường phân bón",
      "slug": "thi-truong-phan-bon",
      "is_published": true,
      "published_at": "2026-11-20T08:00:00Z",
      "created_at": "2026-11-19T08:00:00Z",
      "updated_at": "2026-11-20T08:00:00Z",
      "thumbnail": null
    }
  ],
  "page": 1,
  "per_page": 20,
  "total": 1,
  "pages": 1
}
~~~

**Lỗi khai báo:** 422, 429, 500. Xem bảng error_code ở phần 6. Các status chung của limiter/body limit vẫn có thể xảy ra.

### GET /api/v1/news/{slug}

**Quyền:** Public.

**Path/query:**

| Tên | Nơi gửi | Kiểu | Bắt buộc | Quy tắc |
| --- | --- | --- | --- | --- |
| `slug` | path | string | Có | minLength=1 |

**Body:** không có.

**Backend xử lý / FE lưu ý:**

- Có content và thumbnail. Bài nháp và slug không tồn tại đều trả 404.

- content là chuỗi, backend không tự sanitize HTML hoặc định nghĩa format editor; FE thống nhất format và sanitize nếu render HTML.

**Thành công:** HTTP 200; application/json → News.

Response ví dụ:

~~~json
{
  "id": 6,
  "site_type": 1,
  "title": "Thị trường phân bón",
  "slug": "thi-truong-phan-bon",
  "content": "Nội dung bài viết...",
  "is_published": true,
  "published_at": "2026-11-20T08:00:00Z",
  "created_at": "2026-11-19T08:00:00Z",
  "updated_at": "2026-11-20T08:00:00Z",
  "thumbnail": null
}
~~~

**Lỗi khai báo:** 404, 429, 500. Xem bảng error_code ở phần 6. Các status chung của limiter/body limit vẫn có thể xảy ra.

### GET /api/v1/admin/news

**Quyền:** Access JWT.

**Path/query:**

| Tên | Nơi gửi | Kiểu | Bắt buộc | Quy tắc |
| --- | --- | --- | --- | --- |
| `title` | query | string | Không | Tối đa 240 ký tự; tìm chuỗi chứa không phân biệt hoa/thường theo database; bỏ qua/rỗng không lọc; %/_ là ký tự thật. |
| `page` | query | number | Không | minimum=1; default=1; Trang bắt đầu từ 1. |
| `per_page` | query | number | Không | minimum=1; maximum=100; default=20; Số item/trang, từ 1 đến 100. |
| `sort_by` | query | string | Không | enum=["id", "title", "published_at", "created_at", "updated_at"]; default="published_at"; Cột sắp xếp được hỗ trợ. |
| `order` | query | string | Không | enum=["asc", "desc"]; default="desc"; Chiều sắp xếp. |
| `site_type` | query | number \| null | Không | enum=[1, 2, 3, null]; default=null; 1=phân bón, 2=sắt thép, 3=lốp xe; bỏ qua để lấy feed tổng hợp. |

**Body:** không có.

**Backend xử lý / FE lưu ý:**

- Có cả bản nháp và bài xuất bản; phân trang/sort/site_type như public. List không có content.

- Không có filter is_published trong query hiện tại; mở editor phải gọi detail.

**Thành công:** HTTP 200; application/json → NewsPage.

Response ví dụ:

~~~json
{
  "items": [
    {
      "id": 7,
      "site_type": 1,
      "title": "Bản nháp thị trường",
      "slug": "ban-nhap-thi-truong",
      "is_published": false,
      "published_at": null,
      "created_at": "2026-11-21T08:00:00Z",
      "updated_at": "2026-11-21T08:00:00Z",
      "thumbnail": null
    }
  ],
  "page": 1,
  "per_page": 20,
  "total": 1,
  "pages": 1
}
~~~

**Lỗi khai báo:** 401, 422, 429, 500. Xem bảng error_code ở phần 6. Các status chung của limiter/body limit vẫn có thể xảy ra.

### POST /api/v1/admin/news

**Quyền:** Access JWT.

**Body application/json:**

| Field | Kiểu | Bắt buộc khi gửi | Quy tắc / diễn giải |
| --- | --- | --- | --- |
| `site_type` | number | Có | enum=[1, 2, 3]; Loại chuyên trang: 1=phân bón, 2=sắt thép, 3=lốp xe. |
| `title` | string | Có | minLength=1; maxLength=240; Tiêu đề, 1–240 ký tự. |
| `slug` | string | Có | minLength=1; maxLength=260; pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$"; Chữ thường a-z, số 0-9, dấu - đơn giữa các phần; không khoảng trắng, chữ có dấu hoặc dấu - đầu/cuối. Ví dụ: phan-bon-npk-16-16-8. |
| `content` | string | Có | Nội dung đầy đủ của bài viết. |
| `is_published` | boolean | Không | default=false; Bài có được hiển thị public hay không; mặc định false. |
| `remove_thumbnail` | boolean | Không | default=false; true để xóa thumbnail; không gửi cùng file thumbnail mới. |

Request JSON mẫu:

~~~json
{
  "site_type": 1,
  "title": "Thị trường phân bón",
  "slug": "thi-truong-phan-bon",
  "content": "Nội dung...",
  "is_published": true
}
~~~

**Body multipart/form-data:**

| Field | Kiểu | Bắt buộc khi gửi | Quy tắc / diễn giải |
| --- | --- | --- | --- |
| `site_type` | number | Có | enum=[1, 2, 3] |
| `title` | string | Có | minLength=1; maxLength=240 |
| `slug` | string | Có | minLength=1; maxLength=260; pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$"; Chữ thường a-z, số 0-9, dấu - đơn giữa các phần; không khoảng trắng, chữ có dấu hoặc dấu - đầu/cuối. Ví dụ: phan-bon-npk-16-16-8. |
| `content` | string | Có |  |
| `is_published` | boolean | Không | default=false |
| `thumbnail` | File | Không | Một ảnh JPEG/PNG/GIF/WebP/AVIF, tối đa 5 MB. |
| `remove_thumbnail` | boolean | Không | default=false; Xóa ảnh hiện tại; không gửi cùng file thumbnail. |

Primitive gửi dạng chuỗi trong FormData, File gửi file thật. Xem mẫu gọi ở phần 7; không set Content-Type thủ công.

**Backend xử lý / FE lưu ý:**

- JSON khi không upload hoặc multipart khi có thumbnail. site_type/title/slug/content bắt buộc; is_published mặc định false.

- Một thumbnail File tối đa 5 MB, không nhận URL ảnh trong JSON. Xuất bản tự gán published_at, lỗi upload rollback/dọn file mới.

- Không tự sinh ảnh từ content, resize hoặc nén ảnh.

**Thành công:** HTTP 201; application/json → News.

Response ví dụ:

~~~json
{
  "id": 6,
  "site_type": 1,
  "title": "Thị trường phân bón",
  "slug": "thi-truong-phan-bon",
  "content": "Nội dung bài viết...",
  "is_published": true,
  "published_at": "2026-11-21T08:00:00Z",
  "created_at": "2026-11-21T08:00:00Z",
  "updated_at": "2026-11-21T08:00:00Z",
  "thumbnail": null
}
~~~

**Lỗi khai báo:** 400, 401, 409, 413, 415, 422, 429, 500. Xem bảng error_code ở phần 6. Các status chung của limiter/body limit vẫn có thể xảy ra.

Lỗi 409 mẫu:

~~~json
{
  "message": "Slug tin tức đã tồn tại. Vui lòng chọn slug khác.",
  "error_code": "NEWS_SLUG_EXISTS",
  "request_id": "<request-id>"
}
~~~

### GET /api/v1/admin/news/{news_id}

**Quyền:** Access JWT.

**Path/query:**

| Tên | Nơi gửi | Kiểu | Bắt buộc | Quy tắc |
| --- | --- | --- | --- | --- |
| `news_id` | path | number | Có | minimum=0 |

**Body:** không có.

**Backend xử lý / FE lưu ý:**

- Trả đầy đủ content/thumbnail/trạng thái, hỗ trợ draft. Lấy bản này để điền editor trước PUT.

**Thành công:** HTTP 200; application/json → News.

Response ví dụ:

~~~json
{
  "id": 7,
  "site_type": 1,
  "title": "Bản nháp thị trường",
  "slug": "ban-nhap-thi-truong",
  "content": "Nội dung bản nháp...",
  "is_published": false,
  "published_at": null,
  "created_at": "2026-11-21T08:00:00Z",
  "updated_at": "2026-11-21T08:00:00Z",
  "thumbnail": null
}
~~~

**Lỗi khai báo:** 401, 404, 429, 500. Xem bảng error_code ở phần 6. Các status chung của limiter/body limit vẫn có thể xảy ra.

### PUT /api/v1/admin/news/{news_id}

**Quyền:** Access JWT.

**Path/query:**

| Tên | Nơi gửi | Kiểu | Bắt buộc | Quy tắc |
| --- | --- | --- | --- | --- |
| `news_id` | path | number | Có | minimum=0 |

**Body application/json:**

| Field | Kiểu | Bắt buộc khi gửi | Quy tắc / diễn giải |
| --- | --- | --- | --- |
| `site_type` | number | Có | enum=[1, 2, 3]; Loại chuyên trang: 1=phân bón, 2=sắt thép, 3=lốp xe. |
| `title` | string | Có | minLength=1; maxLength=240; Tiêu đề, 1–240 ký tự. |
| `slug` | string | Có | minLength=1; maxLength=260; pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$"; Chữ thường a-z, số 0-9, dấu - đơn giữa các phần; không khoảng trắng, chữ có dấu hoặc dấu - đầu/cuối. Ví dụ: phan-bon-npk-16-16-8. |
| `content` | string | Có | Nội dung đầy đủ của bài viết. |
| `is_published` | boolean | Không | default=false; Bài có được hiển thị public hay không; mặc định false. |
| `remove_thumbnail` | boolean | Không | default=false; true để xóa thumbnail; không gửi cùng file thumbnail mới. |

Request JSON mẫu:

~~~json
{
  "site_type": 1,
  "title": "Thị trường phân bón",
  "slug": "thi-truong-phan-bon",
  "content": "Nội dung...",
  "is_published": true
}
~~~

**Body multipart/form-data:**

| Field | Kiểu | Bắt buộc khi gửi | Quy tắc / diễn giải |
| --- | --- | --- | --- |
| `site_type` | number | Có | enum=[1, 2, 3] |
| `title` | string | Có | minLength=1; maxLength=240 |
| `slug` | string | Có | minLength=1; maxLength=260; pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$"; Chữ thường a-z, số 0-9, dấu - đơn giữa các phần; không khoảng trắng, chữ có dấu hoặc dấu - đầu/cuối. Ví dụ: phan-bon-npk-16-16-8. |
| `content` | string | Có |  |
| `is_published` | boolean | Không | default=false |
| `thumbnail` | File | Không | Một ảnh JPEG/PNG/GIF/WebP/AVIF, tối đa 5 MB. |
| `remove_thumbnail` | boolean | Không | default=false; Xóa ảnh hiện tại; không gửi cùng file thumbnail. |

Primitive gửi dạng chuỗi trong FormData, File gửi file thật. Xem mẫu gọi ở phần 7; không set Content-Type thủ công.

**Backend xử lý / FE lưu ý:**

- JSON/multipart, vẫn bắt buộc site_type/title/slug/content. Luôn gửi is_published mong muốn; bỏ qua sẽ mặc định false và có thể chuyển bài thành nháp.

- Không file giữ thumbnail; file mới thay ảnh; remove_thumbnail=true xóa. Không gửi file kèm remove=true.

- Chuyển nháp sang xuất bản tự gán published_at mới; chuyển về nháp giữ published_at cũ. Sửa bài đang xuất bản giữ mốc hiện tại.

**Thành công:** HTTP 200; application/json → News.

Response ví dụ:

~~~json
{
  "id": 6,
  "site_type": 1,
  "title": "Thị trường phân bón mới",
  "slug": "thi-truong-phan-bon-moi",
  "content": "Nội dung đã cập nhật...",
  "is_published": true,
  "published_at": "2026-11-21T09:00:00Z",
  "created_at": "2026-11-21T08:00:00Z",
  "updated_at": "2026-11-21T09:00:00Z",
  "thumbnail": null
}
~~~

**Lỗi khai báo:** 400, 401, 404, 409, 413, 415, 422, 429, 500. Xem bảng error_code ở phần 6. Các status chung của limiter/body limit vẫn có thể xảy ra.

Lỗi 409 mẫu:

~~~json
{
  "message": "Slug tin tức đã tồn tại. Vui lòng chọn slug khác.",
  "error_code": "NEWS_SLUG_EXISTS",
  "request_id": "<request-id>"
}
~~~

### DELETE /api/v1/admin/news/{news_id}

**Quyền:** Access JWT.

**Path/query:**

| Tên | Nơi gửi | Kiểu | Bắt buộc | Quy tắc |
| --- | --- | --- | --- | --- |
| `news_id` | path | number | Có | minimum=0 |

**Body:** không có.

**Backend xử lý / FE lưu ý:**

- Xóa bài và thumbnail; xóa Bucket lỗi không xóa record. 204 không body.

**Thành công:** HTTP 204.

Body rỗng; không gọi response.json().

**Lỗi khai báo:** 401, 404, 429, 500. Xem bảng error_code ở phần 6. Các status chung của limiter/body limit vẫn có thể xảy ra.

### GET /health

**Quyền:** Public.

**Body:** không có.

**Backend xử lý / FE lưu ý:**

- Chỉ xác nhận Flask process, không kiểm tra DB/Bucket; được miễn rate limit. Kiểm tra thêm một list và upload/mở ảnh cho smoke test đầy đủ.

**Thành công:** HTTP 200; application/json → Health.

Response ví dụ:

~~~json
{
  "status": "ok"
}
~~~

**Lỗi khai báo:** 500. Xem bảng error_code ở phần 6. Các status chung của limiter/body limit vẫn có thể xảy ra.

API `/sitemap.xml` hiện tạm tắt, trả 404 và không có trong Swagger. FE không gọi API này. Code backend được giữ lại để bật lại khi cần.

## 5. Upload và quản lý ảnh

### 5.1 Quy tắc chung

- File thật trong multipart, không base64/URL. Field product là **images** lặp lại; field news là **thumbnail** một file.
- Không đổi field thành images[], files hoặc image.
- JPEG/PNG/GIF/WebP/AVIF; backend kiểm tra MIME/header, không chỉ phần mở rộng.
- Mỗi file tối đa 5.000.000 byte; product tối đa 10 ảnh cuối cùng, news một thumbnail.
- Để browser tự đặt Content-Type và multipart boundary.
- Backend upload/xóa bằng S3 credentials; FE không cần credentials, không upload trực tiếp vào Bucket.
- `images`, `image_items[].url` và `thumbnail` trả URL public cố định trên Cloudflare R2, không có chữ ký hết hạn. Test dùng `r2.dev`; khi có custom domain, backend đổi `IMAGE_PUBLIC_BASE_URL` và FE tiếp tục dùng URL API trả về. Không hardcode domain hoặc tự thêm query chống cache.
- Không có URL cache/ký lại trong backend; giữ ảnh hoặc sửa metadata không đổi URL. Thay ảnh upload key UUID mới nên URL mới khác URL cũ.
- Public URL cho phép bất kỳ ai có link đọc ảnh, kể cả thumbnail bài nháp. Xóa object không thu hồi ngay bản browser/CDN đã cache.
- Dùng ID ảnh cho chỉnh sửa, không lưu URL thay ID. Nếu ảnh 404, refetch trạng thái resource và báo lỗi; không có thao tác làm mới chữ ký. Không chuyển ảnh cũ trong đợt triển khai này.
- `r2.dev` dành cho test và có rate limit: [Tài liệu Cloudflare](https://developers.cloudflare.com/r2/buckets/public-buckets/).
- Preview File mới có thể dùng URL.createObjectURL rồi revoke khi bỏ; đây là trạng thái FE.
- Không có API resize/crop/nén ảnh; không có thumbnail riêng cho product/category.

### 5.2 Nhiều ảnh product

Swagger cho phép chọn nhiều ảnh; control có thể khác theo phiên bản UI. Trong FE dùng input multiple:

~~~html
<input type="file" multiple accept="image/jpeg,image/png,image/gif,image/webp,image/avif">
~~~

~~~javascript
for (const file of files) form.append("images", file);
~~~

Backend lấy danh sách bằng getlist("images"). Tạo mới **không gửi image_id hoặc image_plan**. ID ảnh do backend sinh, trả trong image_items[].id.

### 5.3 image_plan khi sửa product

| Field | Ý nghĩa |
| --- | --- |
| image_id | ID ProductImage đã tồn tại, lấy từ image_items[].id |
| file_index | Chỉ số 0-based của File mới theo thứ tự append trong images |
| position | Thứ tự backend trả/lưu từ 0; không gửi trực tiếp |
| image_plan | Chuỗi JSON array của toàn bộ danh sách ảnh cuối cùng |

Mỗi phần tử chỉ là `{"image_id":12}` hoặc `{"file_index":0}`. ID phải là số và thuộc product đang sửa; không lặp ID/file, không tham chiếu file_index ngoài danh sách. Nếu có plan, mọi file upload phải được tham chiếu đúng một lần; ảnh cũ không có trong plan bị xóa.

Giả sử ảnh cũ ID 12 và 15:

| Nhu cầu | image_plan |
| --- | --- |
| Đảo hai ảnh cũ | [{"image_id":15},{"image_id":12}] |
| Xóa 12, giữ 15 | [{"image_id":15}] |
| Thay 12 bằng file mới đầu tiên | [{"file_index":0},{"image_id":15}] |
| Hai file mới: file thứ hai trước, giữ 15, file đầu cuối | [{"file_index":1},{"image_id":15},{"file_index":0}] |
| Xóa hết ảnh | [] |

- Không file/không plan: giữ nguyên.
- Có file/không plan: nối cuối.
- Có plan: danh sách cuối cùng, không phải tập thao tác delta.
- Gửi plan bằng JSON.stringify(plan), không append array trực tiếp.
- Plan [] không được kèm file mới chưa tham chiếu.
- Sau update đồng bộ state ảnh bằng image_items mới, không giữ ID ảnh đã thay/xóa.

### 5.4 Thumbnail news

Field thumbnail trong request là File, trong response là URL/null.

Swagger POST/PUT news ưu tiên `multipart/form-data`: bấm **Try it out** để chọn file `thumbnail`. Chuyển sang `application/json` nếu chỉ gửi metadata. Schema JSON chỉ có site_type/title/slug/content/is_published/remove_thumbnail; gửi thumbnail (kể cả null/URL), id hoặc timestamps trả 422 `VALIDATION_ERROR`. JSON sai cú pháp trả 400 `BAD_REQUEST`; file sai MIME/chữ ký/rỗng trả 422 `IMAGE_INVALID`. Giới hạn mỗi file là 5.000.000 byte. Cả 8 thao tác news có khai báo 429 do rate limit.

| Update | Kết quả |
| --- | --- |
| Bỏ file và remove flag | Giữ ảnh |
| Một file thumbnail mới | Thay ảnh |
| remove_thumbnail=true, không file | Xóa ảnh |
| File và remove=true cùng lúc | 422 VALIDATION_ERROR |

PUT news vẫn cần đủ site_type/title/slug/content và nên luôn gửi is_published đúng trạng thái mong muốn. Bỏ is_published mặc định false có thể làm bài thành nháp. News không nhận thumbnail URL trong JSON; product không dùng remove_thumbnail.

### 5.5 Giới hạn transaction

Backend cố gắng rollback DB và dọn file mới khi lỗi. Bucket và DB không có transaction chung: object cũ có thể đã bị xóa trước khi commit DB lỗi. Không hứa với người dùng mọi ảnh luôn còn nguyên sau 500; tải lại trạng thái và giữ request_id. Không tự retry mutation vô hạn. Chưa có API recovery/đối soát ảnh.

## 6. Lỗi và xử lý FE

### 6.1 Envelope

~~~json
{
  "message": "Slug sản phẩm đã tồn tại. Vui lòng chọn slug khác.",
  "error_code": "PRODUCT_SLUG_EXISTS",
  "request_id": "e733478f06d449c3936d390dbd1541c82"
}
~~~

details có thể có ở 422; không đảm bảo là map lỗi theo field, có thể là chuỗi. Xử lý theo error_code, hiển thị message. X-Request-ID còn có trên header; giữ ID để hỗ trợ, không log token/mật khẩu.

### 6.2 Mã lỗi thực tế cần quan tâm

| HTTP | error_code | Ý nghĩa |
| --- | --- | --- |
| 400 | CURRENT_PASSWORD_INCORRECT | Mật khẩu hiện tại sai |
| 400 | NEW_PASSWORD_UNCHANGED | Mật khẩu mới trùng cũ |
| 400 | CATEGORY_SELF_PARENT | Chính category làm cha |
| 400 | CATEGORY_CYCLE | Vòng lặp cha/con/cháu |
| 400 | CATEGORY_PARENT_SITE_MISMATCH | Cha category khác site |
| 400 | CATEGORY_SITE_MISMATCH | Category product khác site |
| 400 | PRODUCT_IMAGE_LIMIT | Ảnh cuối cùng vượt 10 |
| 400 | BAD_REQUEST | Có thể do JSON sai cú pháp |
| 401 | INVALID_CREDENTIALS | Login sai hoặc admin không active |
| 401 | AUTH_REQUIRED | JWT thiếu/sai/hết hạn/sai loại, admin không còn dùng được |
| 401 | ADMIN_NOT_AVAILABLE | Nhánh kiểm tra admin trong change-password |
| 404 | NOT_FOUND | ID/slug không tồn tại; public news có thể là draft |
| 404 | CATEGORY_PARENT_NOT_FOUND | parent_id không tồn tại |
| 404 | CATEGORY_NOT_FOUND | category_id product không tồn tại |
| 409 | CATEGORY_SLUG_EXISTS | Trùng slug category |
| 409 | PRODUCT_SLUG_EXISTS | Trùng slug product |
| 409 | NEWS_SLUG_EXISTS | Trùng slug news, kể cả draft |
| 409 | CATEGORY_HAS_DEPENDENTS | Category còn con/product nên chưa xóa được |
| 409 | CATEGORY_SITE_HAS_DEPENDENTS | Không đổi site khi còn con/product |
| 413 | IMAGE_TOO_LARGE | File vượt dung lượng |
| 413 | REQUEST_ENTITY_TOO_LARGE | Tổng request quá lớn |
| 415 | UNSUPPORTED_MEDIA_TYPE | Sai Content-Type |
| 422 | SLUG_INVALID | Slug sai định dạng/độ dài |
| 422 | VALIDATION_ERROR | Body/form/plan/site_type không hợp lệ |
| 422 | UNPROCESSABLE_ENTITY | Validation từ schema/query |
| 422 | IMAGE_INVALID | MIME/header/filename/nội dung ảnh sai |
| 429 | TOO_MANY_REQUESTS | Rate limit; chờ trước khi thử lại |
| 405 | METHOD_NOT_ALLOWED | Sai method hoặc GET admin list đã bỏ |
| 500 | INTERNAL_ERROR | Lỗi DB/Bucket/hệ thống, hiển thị message chung và request_id |

Không phải mọi validation có mã riêng theo field. Envelope có thể dùng 403 FORBIDDEN nếu phát sinh; chưa có hợp đồng ma trận nhiều role cho FE. Lỗi CORS/mất mạng/timeout có thể làm fetch reject mà không có HTTP response; không giả thành 401/409.

### 6.3 Validation FE

Chọn site/category hợp lệ; kiểm tra metadata bắt buộc và độ dài. Slug theo mục 1.5, tránh cả whitespace/newline. Password mới đủ 12–256 ký tự và bốn nhóm. Kiểm tra số/dung lượng/MIME ảnh trước upload nhưng backend vẫn là nơi quyết định. Plan chỉ dùng ID của product hiện tại, mọi file_index đúng một lần.

## 7. Mẫu gọi API

Mẫu chuẩn fetch/FormData, không phụ thuộc framework FE. API_ORIGIN lấy từ cấu hình FE. Không đưa JWT secret, Bucket credentials hoặc MaxMind key vào bundle.

### 7.1 Client chung

~~~javascript
export function createApiClient(apiOrigin) {
  const base = apiOrigin.replace(/\/+$/, "");
  return async function request(path, { method = "GET", token, body, signal } = {}) {
    const headers = { Accept: "application/json" };
    if (token) headers.Authorization = "Bearer " + token;
    const isForm = typeof FormData !== "undefined" && body instanceof FormData;
    if (body !== undefined && !isForm) headers["Content-Type"] = "application/json";
    const response = await fetch(base + path, {
      method, headers, signal, credentials: "omit",
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
    if (response.status === 204) return undefined;
    const isJson = (response.headers.get("content-type") || "").includes("json");
    const payload = isJson ? await response.json() : await response.text();
    if (!response.ok) {
      const data = payload && typeof payload === "object" ? payload : {};
      const error = new Error(data.message || "API request failed");
      error.status = response.status;
      error.code = data.error_code;
      error.requestId = response.headers.get("X-Request-ID") || data.request_id;
      error.details = data.details;
      throw error;
    }
    return payload;
  };
}
// const api = createApiClient(API_ORIGIN);
// Chưa tự refresh/retry: auth adapter thực hiện theo mục 1.4.
~~~

### 7.2 Auth

~~~javascript
const tokens = await api("/api/v1/admin/auth/login", {
  method: "POST", body: { username, password },
});
const refreshed = await api("/api/v1/admin/auth/refresh", {
  method: "POST", token: tokens.refresh_token,
});
// Lưu access mới, giữ refresh token hiện tại.
await api("/api/v1/admin/auth/change-password", {
  method: "POST", token: refreshed.access_token,
  body: { current_password: currentPassword, new_password: newPassword },
});
~~~

### 7.3 List, detail, check slug

~~~javascript
const tree = await api("/api/v1/categories?site_type=1&tree=true");
const query = new URLSearchParams({
  site_type: "1", page: "1", per_page: "20",
  sort_by: "updated_at", order: "desc",
});
if (selectedCategoryId != null) query.set("category_id", String(selectedCategoryId));
if (nameFilter !== "") query.set("name", nameFilter);
if (flagFilter !== "") query.set("flag", flagFilter);
const page = await api("/api/v1/products?" + query.toString());
const product = await api("/api/v1/products/" + encodeURIComponent(slug));

const newsQuery = new URLSearchParams({
  site_type: "1", page: "1", per_page: "20",
  sort_by: "published_at", order: "desc",
});
if (titleFilter !== "") newsQuery.set("title", titleFilter);
const publicNews = await api("/api/v1/news?" + newsQuery.toString());
const adminNews = await api("/api/v1/admin/news?" + newsQuery.toString(), {
  token: accessToken,
}); // Có thể gồm bản nháp; publicNews chỉ có bài đã xuất bản.

const slugQuery = new URLSearchParams({ slug: draftSlug });
const check = await api("/api/v1/admin/products/check-slug?" + slugQuery.toString(), {
  token: accessToken,
});
// Bỏ check nếu slug đang sửa không đổi; vẫn bắt lỗi 409 từ thao tác lưu.
~~~

`nameFilter`, `flagFilter`, `titleFilter` là chuỗi từ state của FE, khởi tạo `""`. Khi xóa ô lọc, bỏ query đó; khi đổi bất kỳ bộ lọc nào, reset page về 1. Dùng `AbortController` và truyền `signal` cho client chung để hủy request cũ; không hiển thị lỗi cho thao tác hủy chủ động. Query key/cache của FE cần chứa toàn bộ bộ lọc, page, sort và ngữ cảnh public/admin.

### 7.4 Tạo product nhiều ảnh

~~~javascript
const form = new FormData();
form.append("site_type", String(siteType));
form.append("name", name);
form.append("slug", slug);
form.append("category_id", String(categoryId));
form.append("flag", flag); // Chuỗi tự nhập tối đa 100 ký tự; rỗng nếu không có.
form.append("short_description", shortDescription);
form.append("long_description", longDescription);
form.append("is_published", String(isPublished)); // Bỏ qua khi tạo: mặc định true.
for (const file of files) form.append("images", file);
const product = await api("/api/v1/admin/products", {
  method: "POST", token: accessToken, body: form,
});
// product.image_items có ID ảnh mới; không gửi image_id lúc tạo.
~~~

### 7.5 Sửa product và thay ảnh

~~~javascript
// Ảnh cũ ID 12,15: thay 12 bằng File mới, giữ 15 đứng sau.
const form = new FormData();
form.append("name", editedName);
form.append("flag", editedFlag); // "" để xóa nhãn; bỏ field nếu không sửa nhãn.
form.append("is_published", String(isPublished)); // Bỏ qua khi sửa: giữ nguyên trạng thái.
form.append("images", newFile); // file_index=0
form.append("image_plan", JSON.stringify([{ file_index: 0 }, { image_id: 15 }]));
const updated = await api("/api/v1/admin/products/" + productId, {
  method: "PUT", token: accessToken, body: form,
});
// Thay state bằng updated.image_items.
~~~

Chỉ đổi metadata: bỏ images/image_plan. Chỉ nối ảnh: gửi images, bỏ plan. Xóa hết: append image_plan với chuỗi "[]".

### 7.6 News có thumbnail

~~~javascript
function newsForm({ siteType, title, slug, content, isPublished, thumbnailFile, removeThumbnail }) {
  const form = new FormData();
  form.append("site_type", String(siteType));
  form.append("title", title);
  form.append("slug", slug);
  form.append("content", content);
  form.append("is_published", String(isPublished));
  if (thumbnailFile) form.append("thumbnail", thumbnailFile);
  if (removeThumbnail) form.append("remove_thumbnail", "true");
  return form;
}
const created = await api("/api/v1/admin/news", {
  method: "POST", token: accessToken,
  body: newsForm({
    siteType, title, slug, content, isPublished: false,
    thumbnailFile: cover, removeThumbnail: false,
  }),
});

// Xóa thumbnail, giữ đúng trạng thái xuất bản:
const saved = await api("/api/v1/admin/news/" + newsId, {
  method: "PUT", token: accessToken,
  body: {
    site_type: siteType, title, slug, content,
    is_published: originalIsPublished, remove_thumbnail: true,
  },
});
~~~

Giữ ảnh thì không file/remove; thay ảnh thì file mới và remove=false. Không gửi isPublished undefined vào form.

### 7.7 DELETE

~~~javascript
await api("/api/v1/admin/products/" + productId, {
  method: "DELETE", token: accessToken,
});
// Không parse JSON. Invalidate list/detail sau thành công.
~~~

## 8. Luồng màn hình và nghiệm thu

### Website

1. Chọn site_type theo chuyên trang.
2. Lấy cây category một lần cho menu.
3. List product với site/category/name/flag/page; card dùng short_description/images/flag, nhãn rỗng thì ẩn. GET vẫn trả cả hai trạng thái is_published.
4. Product detail theo slug mới có long_description.
5. News list public có thumbnail, tìm theo title; detail theo slug mới có content.
6. Có trạng thái rỗng, 404, ảnh null/[] và ảnh tải lỗi; URL R2 public không có thời hạn chữ ký.
7. Không nhúng token admin vào public bundle để đọc website.

### Admin

1. Login và quản lý token bằng auth adapter.
2. List category/product dùng public, check-slug dùng access JWT.
3. Category editor chỉ gửi field ghi, không children/id.
4. Product editor lấy admin detail để có image_items; phân biệt ảnh cũ theo ID và File mới theo file_index.
5. News editor lấy admin detail để có content/is_published, không PUT từ summary thiếu nội dung.
6. UI tách giữ/thay/xóa thumbnail; luôn gửi is_published mong muốn.
7. Slug không đổi thì không dùng exists=true từ check để chặn lưu.
8. Thành công mutation: thay state bằng response và invalidate list/detail/tree liên quan.
9. 204 không parse; 409 hiển thị đúng slug/ràng buộc, 422 validation, 500 giữ request_id.
10. Refresh có kiểm soát; refresh thất bại thì quay về login.
11. Hộp thư dùng access JWT; lọc chính xác số điện thoại, site/trạng thái và ngày giờ; GET không tự đánh dấu đọc, gọi PATCH is_read để cập nhật.
12. Common editor giữ đúng kiểu JSON của value, PUT gửi đủ key/value và thay toàn bộ value.

### Ca nghiệm thu FE

- Login đúng/sai, access hết hạn, refresh sai loại/hết hạn.
- Category phẳng/cây/lá rỗng; chuyển cha hợp lệ; chặn self-parent/vòng lặp/khác site/xóa còn phụ thuộc.
- Product không ảnh, nhiều ảnh, 10 ảnh; reorder/giữ/xóa/thay; sai loại/quá lớn.
- Product update metadata không làm mất ảnh/mô tả bị bỏ qua.
- Product flag: tạo bỏ qua nhận "", lưu Unicode, sửa bỏ qua giữ nguyên, gửi "" xóa, quá 100 ký tự báo validation.
- Tìm name/flag/title: chuỗi con, tiếng Việt, %/_ literal, không khớp, xóa bộ lọc, kết hợp site/category, total/pages và reset page; response cũ không ghi đè kết quả mới.
- Product is_published: tạo bỏ qua mặc định true, PUT bỏ qua giữ nguyên, public GET vẫn thấy cả true/false.
- News JSON không ảnh, multipart có ảnh, giữ/thay/xóa thumbnail; không vô tình unpublish khi lưu.
- Public news không lộ draft; admin đọc được draft.
- Slug sai/trùng/giữ nguyên; chỉ query slug, không exclude_id.
- Site_type/category nhất quán; phân trang/page reset khi đổi filter.
- Parse đúng array/object/204, xử lý ảnh null/[].
- Login-history xử lý location object/"Unknow"/null, device null/unknown.
- Common đọc theo key, value object/array/null; PUT không làm mất thuộc tính cần giữ, trùng key xử lý 409.
- Liên hệ gửi thành công mới reset form; 429 giữ nội dung; lọc số có + bằng URLSearchParams, ngày Việt Nam dùng offset +07:00, PATCH đọc/chưa đọc và xử lý 404 khi tin đã bị xóa.
- CORS đúng origin, đọc request_id, ảnh R2 tải lỗi có fallback và không retry vô hạn.

## 9. Giới hạn và đối chiếu

Đối chiếu routes/schemas/services và OpenAPI sinh từ mã nguồn local, không xác nhận dữ liệu/config Railway. Domain/admin/token/Bucket thật do môi trường tích hợp cấp.

Không tự giả định có: đăng ký admin, me/profile, logout/revoke, PATCH category/product/news/common, GET admin list category/product, tìm kiếm chung bằng q/search, query is_published, upload trực tiếp Bucket, thumbnail riêng category/product, resize ảnh, reservation slug hoặc exclude_id trên API check. PATCH hiện chỉ có cho is_read của contact message; tìm chuỗi hiện có name/flag của product và title của news.

Nguồn owning code: app/auth/routes.py, app/categories/routes.py, app/products/routes.py, app/news/routes.py, app/common/routes.py, app/contact_messages/routes.py, app/schemas.py, app/slugs.py, app/storage.py, app/contact_messages/cleanup.py, app/error_handlers.py, app/system_routes.py và service/model tương ứng. Khi API thay đổi, cập nhật tài liệu này; Swagger là nguồn đối chiếu runtime khi bật.

Không cần đọc lịch sử thay đổi để tích hợp. Các request ví dụ là hợp đồng minh họa, không phải yêu cầu tự thực thi mutation lên production khi chưa có môi trường/dữ liệu được cấp.

## 10. Common và lời nhắn liên hệ

### 10.1 Quy ước chung

Chỉ lời nhắn dùng field `site_id`: `1` = phân bón, `2` = sắt thép, `3` = lốp xe, tương ứng `site_type` của category/product/news. Không có bảng site riêng hoặc API tạo site. Cả hai model kế thừa BaseModel và có `created_at`/`updated_at` do backend quản lý. Common không có site_id; key dùng chung toàn hệ thống. Giữ `id` số để tương thích FE; mỗi item có `version` và `updated_by` chỉ đọc. Backend cần áp dụng toàn bộ migration tới head hiện tại `0022_remove_cache_webhook`; migration contact mới nhất là `0019_contact_privacy_retention`.

### 10.2 Common key/value

Common dùng cho nội dung/cấu hình công khai như hotline, footer, banner; không lưu credentials. `key` phân biệt hoa/thường, 1–160 ký tự ASCII gồm chữ, số, `_`, `.`, `-`, duy nhất toàn hệ thống; common không có field site_id. `value` bắt buộc có mặt và nhận mọi kiểu JSON: string, number hữu hạn, boolean, object, array hoặc null. Backend trả nguyên kiểu JSON đã lưu.

Tạo bằng POST `/api/v1/admin/common` với access JWT:

```json
{"key":"footer.contact","value":{"phone":"0901234567","address":"Hà Nội"}}
```

Response 201 (ID/timestamps minh họa):

```json
{"id":1,"key":"footer.contact","value":{"phone":"0901234567","address":"Hà Nội"},"version":1,"updated_by":1,"created_at":"2026-12-03T03:00:00Z","updated_at":"2026-12-03T03:00:00Z"}
```

| Thao tác | Request | Response |
| --- | --- | --- |
| Đọc theo key | GET `/api/v1/common/footer.contact`, public | 200 object như trên; dùng `result.value` lấy giá trị |
| Danh sách | GET `/api/v1/common?page=1&per_page=20`, public | 200 `{items:[common],page:1,per_page:20,total:1,pages:1,revision:1}` |
| Tạo | POST `/api/v1/admin/common`, JWT; đủ key/value | 201 common |
| Thay thế | PUT `/api/v1/admin/common/footer.contact`, JWT; value bắt buộc, key đổi tên tùy chọn | 200 common; có thể đổi key, thay toàn bộ value |
| Xóa | DELETE `/api/v1/admin/common/footer.contact`, JWT | 204 body rỗng |

List hỗ trợ `keys`/`prefix` và ETag/304, xem mục 15. List không dùng site_id, mặc định page=1/per_page=20, per_page 1–100, sắp key tăng dần. Không có API admin list/detail riêng: dùng GET public để đọc. Khi ghép path hãy `encodeURIComponent(key)`. Muốn cập nhật một thuộc tính trong value object phải gửi lại toàn bộ value mong muốn.

Không tìm thấy key common trong URL trả 404. Tạo/sửa trùng `key` trả 409 `COMMON_KEY_EXISTS` (kể cả xung đột đồng thời tại DB); lỗi validation trả 422; JWT thiếu/sai/hết hạn trả 401. Gửi thiếu value khác với `value:null`: thiếu trả 422, null được lưu. Key khác hoa/thường được coi là key khác.

### 10.3 Lời nhắn liên hệ

POST `/api/v1/contact-messages` không cần JWT, JSON bắt buộc:

```json
{"phone_number":"0901234567","full_name":"Nguyễn Văn An","site_id":1,"content":"Tôi muốn được tư vấn sản phẩm."}
```

| Field | Validation |
| --- | --- |
| phone_number | Chuỗi để giữ số 0 đầu; 7–15 chữ số, tối đa 32 ký tự; cho phép `+` ở đầu, khoảng trắng, `(`, `)`, `-`; ví dụ `+84 (90) 123-4567` |
| full_name | Chuỗi 1–160 ký tự, không chỉ chứa khoảng trắng |
| site_id | Integer thuộc 1/2/3 |
| content | Chuỗi 1–10.000 ký tự, không chỉ chứa khoảng trắng |

Response 201 chỉ có biên nhận `{"id":1,"created_at":"2026-12-03T03:00:00Z"}`. Không có API public list/detail lời nhắn. Giới hạn riêng 5 request/phút/IP, gồm request validation thất bại; vượt trả 429. FE giữ nguyên form khi lỗi, chỉ reset sau 201; không tự retry POST liên tục vì có thể tạo nhiều lời nhắn.

API hiện lưu lời nhắn vào hộp thư DB; không có logic gửi email thông báo trong luồng này. FE chỉ báo gửi lời nhắn thành công sau 201, không báo đã gửi email.

| Thao tác admin (access JWT) | Query / response |
| --- | --- |
| GET `/api/v1/admin/contact-messages` | page=1, per_page=20 (1–100), phone_number/site_id/is_read tùy chọn, created_from/created_to hoặc period; bỏ bộ lọc lấy tất cả; trả `{items,page,per_page,total,pages}` |
| GET `/api/v1/admin/contact-messages/1` | 200 object đầy đủ bên dưới; 404 nếu không tồn tại |
| PATCH `/api/v1/admin/contact-messages/1` | JSON `{"is_read":true}` hoặc `{"is_read":false}`; 200 object đầy đủ; 404 nếu không tồn tại |
| DELETE `/api/v1/admin/contact-messages/1` | 204 body rỗng; 404 nếu không tồn tại |

List sắp `created_at DESC, id DESC` (mới nhất trước). Item list và detail cùng cấu trúc:

```json
{"id":1,"phone_number":"0901234567","full_name":"Nguyễn Văn An","site_id":1,"content":"Tôi muốn được tư vấn sản phẩm.","is_read":false,"created_at":"2026-12-03T03:00:00Z","updated_at":"2026-12-03T03:00:00Z"}
```

PATCH chỉ nhận is_read bắt buộc; true = đã xem, false = chưa xem; không nhận field sửa nội dung người gửi. Tin mới và tin cũ sau migration mặc định chưa xem. GET list/detail không tự đánh dấu đã xem; FE gọi PATCH khi admin mở tin thành công, sau đó cập nhật trạng thái trong list từ response. Gọi lặp cùng giá trị vẫn trả 200. Chỉ cập nhật UI sau khi PATCH thành công; lỗi giữ trạng thái trước đó. JWT thiếu/sai/hết hạn trả 401; body/query không hợp lệ trả 422. Khi hiển thị full_name/content/value dạng văn bản, render như text, không chèn trực tiếp vào HTML.



### Bộ lọc thời gian hộp thư contact message

Các query thời gian dưới đây lọc theo `created_at`, kết hợp được với `phone_number`, `site_id`, `is_read`, `page`, `per_page`. Kết quả và total/pages đều tính sau khi lọc, sắp mới nhất trước.

| Query | Quy tắc |
| --- | --- |
| `is_read=true` / `is_read=false` | Đã xem / chưa xem; bỏ qua lấy cả hai |
| `created_from` | `created_at >=` mốc, dùng riêng hoặc với created_to |
| `created_to` | `created_at <=` mốc, bao gồm hai đầu khoảng |
| `period=today` | Ngày hiện tại **UTC**, từ 00:00 (bao gồm) tới 00:00 ngày mai (không bao gồm) |
| `period=last_7_days` | **168 giờ** trước thời điểm request đến thời điểm request, bao gồm hai đầu |

Mốc tự chọn nhận `YYYY-MM-DD` hoặc ISO 8601 datetime. Ngày thuần và datetime thiếu timezone tính theo UTC; datetime có offset được đổi về UTC. `created_from=2026-12-01` là 00:00 UTC; `created_to=2026-12-03` bao gồm hết ngày 03/12 UTC đến 23:59:59.999999. Muốn lọc một ngày Việt Nam, FE truyền hai mốc datetime với offset +07:00. Dùng URLSearchParams để dấu `+` được mã hóa `%2B`. Không gửi period cùng created_from/created_to; range ngược, ngày không tồn tại, period hoặc is_read sai trả 422.

Ví dụ query:

- Trong range ngày: `?created_from=2026-12-01&created_to=2026-12-03`.
- Từ một thời điểm: `?created_from=2026-12-01T08:00:00Z`.
- Đến một thời điểm: `?created_to=2026-12-03T12:00:00Z`.
- Hôm nay UTC, chưa xem, site 1: `?period=today&is_read=false&site_id=1`.
- Trong 7 ngày qua: `?period=last_7_days&page=1&per_page=20`.

```ts
const filters = new URLSearchParams({
  created_from: "2026-12-03T00:00:00+07:00",
  created_to: "2026-12-03T23:59:59.999999+07:00",
  is_read: "false",
  site_id: "1",
});
const inbox = await fetch(`${API_ORIGIN}/api/v1/admin/contact-messages?${filters}`, {
  headers: { Authorization: `Bearer ${accessToken}` },
});
const updated = await fetch(`${API_ORIGIN}/api/v1/admin/contact-messages/${messageId}`, {
  method: "PATCH",
  headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
  body: JSON.stringify({ is_read: true }),
});
```

Migration `0016_contact_message_is_read` thêm cột và index phục vụ site/trạng thái/khoảng thời gian; chạy `flask --app wsgi:app db upgrade` trước phiên bản này. Chưa xác nhận migration/query plan trên PostgreSQL production.


### Lọc lời nhắn theo số điện thoại

GET `/api/v1/admin/contact-messages?phone_number=0901234567` (access JWT) lọc **khớp chính xác** chuỗi số điện thoại đã lưu, giữ nguyên số 0 đầu và định dạng +/khoảng trắng/()/-. Không tìm một phần, không đổi `090...` thành `+8490...`. Bỏ query để lấy mọi số; nếu gửi phải có 1–32 ký tự và không chỉ khoảng trắng, sai trả 422. Không khớp trả 200 với items rỗng. Lọc kết hợp được với site_id/is_read/created_from/created_to/period; total/pages và phân trang tính trên kết quả sau lọc.

```ts
const query = new URLSearchParams({
  phone_number: "+84 (90) 123-4567",
  is_read: "false",
  period: "last_7_days",
  page: "1",
  per_page: "20",
});
const response = await fetch(`${API_ORIGIN}/api/v1/admin/contact-messages?${query}`, {
  headers: { Authorization: `Bearer ${accessToken}` },
});
```

URLSearchParams tự mã hóa dấu + thành %2B. Khi xóa ô lọc, FE bỏ phone_number khỏi query (không gửi chuỗi rỗng) và đặt page về 1. Index lịch sử ở 0017 dùng số điện thoại thuần; chạy tới `0019_contact_privacy_retention` để mã hóa dữ liệu và thay index bằng `(phone_number_hash, created_at, id)`, không đổi hợp đồng lọc của FE.

## 11. Trạng thái xuất bản product

POST/PUT product hỗ trợ `form.append("is_published", String(isPublished))`. POST bỏ qua mặc định true; PUT bỏ qua giữ nguyên; giá trị không hợp lệ trả 422. Response list/detail public/admin và tạo/sửa đều có boolean is_published. GET product vẫn trả cả hai trạng thái, chưa có query lọc trạng thái. Migration thêm trạng thái là `0018_product_is_published`; head hiện tại là `0022_remove_cache_webhook`; backend chạy db upgrade trước khi dùng phiên bản mới. FE không thể dùng trạng thái này làm cơ chế bảo vệ dữ liệu chưa công khai vì API public vẫn trả chúng.

## 12. Mã hóa và thời hạn lời nhắn

Backend mã hóa `phone_number` và `full_name` của contact message trong DB bằng khóa `CONTACT_ENCRYPTION_KEY`; GET/PATCH admin trả chuỗi đã giải mã. Frontend giữ nguyên request/response và cách lọc số điện thoại, không nhận hoặc lưu khóa mã hóa. Common giữ nguyên. Migration contact `0019_contact_privacy_retention` chuyển cả dữ liệu contact cũ và đổi index điện thoại sang HMAC; cần cấu hình khóa ở backend trước khi upgrade/deploy. Head toàn repository hiện là `0022_remove_cache_webhook`.

Contact message được xóa vĩnh viễn theo cutoff UTC hiện tại trừ 6 tháng lịch (cuối tháng lấy ngày hợp lệ cuối cùng), chạy nền mặc định mỗi 2 ngày. Không phân biệt site hoặc trạng thái đã xem. Lời nhắn hết hạn có thể còn xuất hiện tới lượt dọn kế tiếp; sau khi xóa, GET/PATCH/DELETE theo ID trả 404 theo hợp đồng hiện có. Không cần tạo timer hoặc gọi API dọn từ frontend.

## 13. Nhãn sản phẩm flag

Product có `flag` kiểu string tùy chọn, tối đa 100 ký tự; nhập tự do như `Hàng mới`, `Hàng hot`, `Nổi bật`. POST multipart bỏ qua sẽ lưu `""`; PUT bỏ qua giữ nguyên, gửi `flag=""` để xóa nhãn. List/detail public/admin và response tạo/cập nhật đều trả `flag`; không có nhãn trả `""`. Không nhận null.

FormData: `form.append("flag", "Hàng mới")`; xóa nhãn: `form.append("flag", "")`.

Chạy `flask --app wsgi:app db upgrade` tới revision `0020_product_flag` trước khi chạy code mới. Migration thêm VARCHAR(100) NOT NULL, default rỗng cho bản ghi cũ/mới; downgrade chỉ bỏ cột flag. Chưa áp dụng migration lên Railway trong thay đổi này.

GET `/api/v1/products` hỗ trợ query `flag` tùy chọn, tối đa 100 ký tự. Lọc nhãn chứa chuỗi nhập bằng ILIKE/LOWER LIKE (không phân biệt hoa/thường theo database), backend tự thêm `%` hai đầu; ví dụ `?flag=hot` tìm được `Hàng hot`. Bỏ qua hoặc `?flag=` lấy mọi nhãn; không tự trim. Kết hợp được với `site_type`, `category_id`, phân trang và sắp xếp; `total`/`pages` tính sau khi lọc. Không cần gửi dấu `%`; `%` và `_` trong đầu vào được escape để tìm ký tự thật. Quá 100 ký tự trả 422. Dùng `new URLSearchParams({flag: "Hàng mới"})` để encode query tiếng Việt. Không cần migration mới ngoài `0020_product_flag` đã thêm cho cột.


## 14. Tìm kiếm theo tên và tiêu đề

- GET `/api/v1/products?name=NPK`: query `name` tùy chọn, tối đa 200 ký tự; kết hợp với `site_type`, `category_id`, `flag`.
- GET `/api/v1/news?title=phân` và GET `/api/v1/admin/news?title=phân`: query `title` tùy chọn, tối đa 240 ký tự; kết hợp với `site_type`. Admin cần access JWT; public vẫn chỉ trả bài đã xuất bản.

Tìm chuỗi chứa bằng ILIKE/LOWER LIKE, không phân biệt hoa/thường theo database. Không tự trim hoặc bỏ dấu tiếng Việt; bỏ qua query hoặc gửi chuỗi rỗng để lấy tất cả. Backend tự thêm `%` hai đầu và escape `%`, `_` trong đầu vào thành ký tự thật. Query vượt giới hạn trả 422. Các điều kiện lọc kết hợp bằng AND trước phân trang/sắp xếp; `total`/`pages` tính sau lọc.

FE dùng `new URLSearchParams({name: "Phân bón NPK"})` hoặc `new URLSearchParams({title: "Thị trường phân bón"})` để encode query. Không cần migration mới. Bộ lọc chứa chuỗi chưa có index chuyên dụng; các B-tree hiện có không bảo đảm tăng tốc tìm `%chuỗi%`. Chưa xác nhận kế hoạch truy vấn trên PostgreSQL production.

## 15. Common có phiên bản và cache FE

Tài liệu common riêng để bàn giao AI làm FE: [COMMON_FRONTEND_INTEGRATION.md](COMMON_FRONTEND_INTEGRATION.md). File đó có đủ 7 endpoint, types, 17 key trong registry FE, mẫu history/restore và checklist tích hợp.

### 15.1 Hợp đồng đọc và ghi

Giữ mô hình key/value linh hoạt cho 17 khối nội dung FE hiện tại như `web.settings`, `web.hub.home`, `web.lopxe.media`. Backend không hardcode danh sách hoặc schema của các khối này, không seed nội dung mẫu. FE chịu trách nhiệm kiểm tra shape bằng schema tương ứng. `key` vẫn unique toàn hệ thống, `id` số chỉ là metadata nội bộ; PUT/DELETE dùng key trong URL; PostgreSQL lưu `value` bằng JSONB, SQLite test dùng JSON. URL quản trị dùng key; chưa thay khóa chính database từ id sang key.

Mỗi common trả `{id,key,value,version,updated_by,created_at,updated_at}`. `version` bắt đầu từ 1, tăng sau mỗi lần ghi thành công, kể cả PUT cùng giá trị; bỏ qua field không phải partial update: PUT bắt buộc value, body.key tùy chọn khi muốn đổi tên; bỏ qua giữ key trong URL. `updated_by` là ID admin từ access JWT, null cho dữ liệu cũ/ghi nội bộ không có JWT. Không gửi version/updated_by/id/timestamps trong body ghi.

List vẫn trả `{items,page,per_page,total,pages}` và thêm `revision` chung. Revision tăng trong cùng transaction với create/update/delete/restore, kể cả khi sửa một key ngoài filter hiện tại. Ghi thất bại hoặc rollback không đổi revision/history. Sau xóa, key có thể được tạo lại với version tiếp theo theo lịch sử. Revision không thay thế phân trang; nếu tải nhiều trang mà thấy revision thay đổi giữa các trang, tải lại bộ dữ liệu để tránh ghép các phiên bản khác nhau.

| Query của GET /api/v1/common | Cách dùng |
| --- | --- |
| page / per_page | Mặc định 1/20, per_page 1–100; sắp key tăng dần |
| keys | CSV từ 1–100 key hợp lệ, mỗi key 1–160 ký tự; phân biệt hoa/thường, không tự trim; ví dụ `web.settings,web.hub.home`; key không tồn tại không tạo placeholder |
| prefix | Tiền tố key theo nghĩa đen, 1–160 ký tự cùng tập ký tự của key; ví dụ `web.lopxe.`; `_` là ký tự thật |
| keys và prefix cùng gửi | AND, sau đó phân trang; total/pages tính sau lọc |

Dùng `new URLSearchParams({keys: ["web.settings", "web.hub.home"].join(","), per_page: "100"})`. Muốn bỏ filter thì bỏ query; gửi keys/prefix rỗng, key sai định dạng hoặc quá giới hạn trả 422. Không có query site_id/site_type trên common.

Ví dụ chọn đúng hai key: `?keys=web.lopxe.articles,web.lopxe.media`; dùng dấu phẩy `,`, không dùng dấu chấm phẩy `;` hoặc thêm khoảng trắng. Ví dụ lấy nhóm: `?prefix=web.hub` lấy key bắt đầu bằng `web.hub`, không bắt buộc dấu chấm cuối; `web.hub.` giúp giới hạn nhóm có dấu chấm phân cách. Trong Swagger để trống filter không dùng; gửi cả keys và prefix sẽ lọc AND.

### 15.2 ETag, 304 và UTF-8

GET list và GET theo key trả `ETag`, `X-Common-Revision` và `Cache-Control: public, no-cache`. List có revision trong JSON, detail lấy revision từ header. JSON trả chữ tiếng Việt UTF-8 trực tiếp. CORS cho phép request `If-None-Match` và expose `ETag`/`X-Common-Revision` cho trình duyệt.

ETag là chuỗi opaque dạng `"common-<revision>-<hash>"`: bao gồm revision và hash response để phân biệt page/filter/detail. Lưu nguyên ETag gồm dấu ngoặc kép; không tự dựng từ revision. Request sau gửi `If-None-Match: <etag>` của đúng URL/query. Không đổi trả 304 với body rỗng; FE giữ JSON trước đó, không gọi response.json(). Header ETag không tự làm mới cache Next; FE cần triển khai conditional fetch riêng hoặc cơ chế revalidation.

Ví dụ helper dành cho server FE, không lưu secret trong bundle:

```ts
type CommonRecord = {
  id: number; key: string; value: unknown; version: number; updated_by: number | null;
  created_at: string; updated_at: string;
};
type CommonPage = {
  items: CommonRecord[]; page: number; per_page: number;
  total: number; pages: number; revision: number;
};
type SavedCommon = { url: string; etag: string | null; data: CommonPage };

async function fetchCommon(url: string, saved?: SavedCommon): Promise<SavedCommon> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (saved?.url === url && saved.etag) headers["If-None-Match"] = saved.etag;
  const response = await fetch(url, { headers, cache: "no-store" });
  if (response.status === 304) {
    if (saved?.url !== url) throw new Error("Missing cached body for 304");
    return saved;
  }
  if (!response.ok) throw new Error(`Common API failed: ${response.status}`);
  const data = (await response.json()) as CommonPage; // Kiểm tra schema thực tế trước lưu snapshot.
  return { url, etag: response.headers.get("ETag"), data };
}
```

FE cần snapshot tốt gần nhất và common.snapshot.json lúc build theo plan. Cache 1 ngày, max và memo kết quả phải triển khai phía FE, chưa có trong checkout hiện tại; không tự coi cache schema Zod là cache kết quả. Backend ETag/history không tự cung cấp snapshot khi mất kết nối.

### 15.3 Lịch sử và khôi phục (access JWT)

| API | Request và response |
| --- | --- |
| GET `/api/v1/admin/common/history` | Query `key` chính xác tùy chọn, page=1/per_page=20 (1–100). Trả `{items,page,per_page,total,pages}`, id giảm dần |
| POST `/api/v1/admin/common/history/{history_id}/restore` | Không body. Trả 200 common hiện hành; 404 nếu không có history_id |

Item history: `{id,common_id,key,value,version,revision,operation,updated_by,created_at,updated_at}`. **id là history_id**, không phải common_id. Operation là `baseline`, `create`, `update`, `delete`, `restore`. Snapshot delete giữ giá trị ngay trước khi xóa; lịch sử không bị xóa theo common hoặc admin. Không có API public đọc history hoặc API xóa history; chưa có chính sách tự dọn lịch sử.

Restore ghi lại key/value của snapshot thành phiên bản mới; ghi đè key đang có hoặc tạo lại key đã xóa (ID có thể khác), cập nhật người sửa/revision và ghi snapshot restore. Nó không tua lùi số version/revision và không sửa bản lịch sử. Nếu key đã đổi tên, restore chỉ tác động key trong snapshot, giữ key tên mới. Đây là thao tác ghi đè có chủ đích; UI cần hiển thị key/value đích trước khi người dùng khôi phục.

### 15.4 Flow cache FE theo đúng plan

Plan gốc `API-common-field-cach-tai-giai-phap-cache.md` giữ nguyên các yêu cầu: common cache 1 ngày/86400 giây; lưu snapshot tốt gần nhất sau tải thành công; common.snapshot.json lúc build làm bản ban đầu; backend lỗi dùng snapshot; revalidateTag(tag, "max") giữ bản cũ khi tải lại nền; mỗi key merge/validate một lần cho mỗi bản dữ liệu.

Chỉ đổi trigger: **FE gọi API ghi → BE commit/trả 200/201/204 → callback FE gọi Server Action → xác thực token → revalidateTag("common", "max") → tải lại nền và cập nhật cache/snapshot khi thành công.** BE không gọi ngược FE, không yêu cầu route nhận webhook. Lỗi cache sau commit không được biến thành lỗi lưu hay khiến FE tự lặp mutation.

Checkout FE đã có browser-transport/admin-auth-gate gọi refreshPublicCacheAction sau request thành công; cần tái sử dụng callback này, không gọi hai lần. Tuy nhiên service update/remove còn truyền ID, action hiện expire:0, cache common=300, chưa có snapshot/memo kết quả. AI FE phải đổi service sang key, CommonUpdate body.value bắt buộc/body.key tùy chọn, action common sang max, cache86400 và các bước snapshot/memo theo plan. Chưa có các thay đổi FE này trong đợt backend/tài liệu hiện tại. Xem ví dụ request/response và checklist ở [COMMON_FRONTEND_INTEGRATION.md](COMMON_FRONTEND_INTEGRATION.md).

Cache dùng chung trên server Next.js, không phải cookie từng browser. Revalidate max có thể phục vụ bản cũ khi tải nền; trang đã mở cần reload/refetch. Sửa từ công cụ ngoài FE không có callback tức thì, là giới hạn của việc bỏ webhook; không tự thêm cơ chế push khác.

### 15.5 Migration và triển khai

Head hiện tại: `0022_remove_cache_webhook`. Migration 0021 giữ version/updated_by, JSONB PostgreSQL, common_revision/common_history và baseline dữ liệu cũ. Migration 0022 chỉ bỏ bảng `revalidation_event` và index của queue cũ; xóa thông báo đang chờ nhưng giữ nguyên common/history/revision. Giữ file 0021 để database đã áp dụng revision này vẫn upgrade được; database mới chạy lần lượt 0021 rồi 0022. Downgrade 0022 tạo lại queue rỗng, không khôi phục thông báo đã bỏ.

Chạy `flask --app wsgi:app db upgrade` trước deploy. Chưa migrate hoặc xác nhận PostgreSQL/Railway thực tế. API common vẫn có version/revision, ETag/304, UTF-8, keys/prefix và lịch sử/restore; hợp đồng endpoint vẫn 39 thao tác.

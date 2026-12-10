# Common API — tài liệu tích hợp frontend

Đối chiếu backend và checkout FE `kim-ngoan` ngày **10/12/2026**. Có thể đưa riêng file này cho AI làm FE; không cần đọc lịch sử chat. Domain, ID, nội dung và token trong ví dụ là minh họa. Chưa xác nhận backend production đã deploy hoặc migrate cùng phiên bản.

## 1. Yêu cầu triển khai cho AI làm FE

1. Dùng common để lưu các khối nội dung website theo `key`; giữ registry và schema của từng khối trong FE.
2. Đọc public không cần JWT; tạo/sửa/xóa/đọc lịch sử/khôi phục cần access JWT.
3. Sau khi backend trả thành công, dùng callback/Server Action có sẵn của FE để làm mới cache Next.js. Backend không gửi webhook về FE.
4. Cập nhật types và service FE theo hợp đồng bên dưới. Không gửi nguyên object GET làm payload ghi.
5. Thực hiện đúng plan cache: common có tag, cache 1 ngày; lưu snapshot tốt gần nhất và common.snapshot.json lúc build; dùng revalidateTag(tag, "max") sau ghi; trộn/kiểm tra mỗi key một lần cho mỗi phiên bản dữ liệu. Admin đọc mới bằng no-store.
6. Phân biệt dữ liệu chưa lưu, JSON null, lỗi mạng và lỗi schema; không biến lỗi mạng thành dữ liệu rỗng rồi ghi đè DB.
7. Kiểm tra theo mục 12, báo rõ kiểm tra local/mock hay backend triển khai thật. Không tự chạy mutation lên production để thử ví dụ.

## 2. Common dùng để làm gì

Common là kho **key/value toàn hệ thống**, không chia theo site_id hoặc site_type. Các khối nội dung thuộc chuyên trang được phân biệt bằng tên key, ví dụ `web.phanbon.content` và `web.lopxe.content`.

- `key` là khóa nghiệp vụ unique, phân biệt hoa/thường; `id` là ID nội bộ chỉ đọc; PUT/DELETE tra cứu bằng key trong URL, không cần ID.
- `value` nhận mọi kiểu JSON hợp lệ: object, array, string, number hữu hạn, boolean hoặc null.
- Đọc common là public, vì vậy chỉ lưu nội dung được phép hiển thị công khai.
- Backend không giới hạn common vào danh sách 17 key của FE, không hardcode schema nội dung của từng key và không tự seed dữ liệu.
- Ảnh/video trong common là URL hoặc metadata JSON theo schema FE. Common không có API upload file/multipart riêng.
- Tin tức dùng API news. Các key `*.articles` của FE hiện dành cho bài viết riêng, không thay thế API news.

### Quy tắc key và payload

| Thành phần | Quy tắc |
| --- | --- |
| key | Bắt buộc, 1–160 ký tự ASCII `A-Z`, `a-z`, `0-9`, `_`, `.`, `-`; không khoảng trắng hoặc `/` |
| Phân biệt hoa/thường | `web.settings` khác `Web.Settings` |
| value | Field bắt buộc có mặt; null hợp lệ; undefined không phải JSON và thường bị JSON.stringify bỏ mất |
| Số | Không nhận NaN/Infinity hoặc object không serialize được thành JSON |
| Chuyên trang | Không gửi site_id/site_type trong body hoặc query common |
| Field ghi | POST đủ `{key,value}`; PUT bắt buộc `{value}`, key trong body tùy chọn để đổi tên; id/version/updated_by/timestamps chỉ đọc |
| PUT | URL xác định key hiện tại; bỏ body.key giữ tên cũ, gửi body.key để đổi tên; value thay toàn bộ JSON |

Muốn đổi một thuộc tính con, FE lấy dữ liệu hiện có, tạo object đầy đủ mong muốn rồi PUT toàn bộ value. Không lấy fallback/rỗng do lỗi tải làm cơ sở ghi đè. Chọn lưu `null`, `false`, `0`, `""`, `[]` là các lựa chọn khác nhau; không tự biến tất cả thành null.

## 3. URL, headers và toàn bộ endpoint

`API_ORIGIN` lấy từ cấu hình FE, ví dụ local `http://localhost:8000`. Các path bên dưới đã có `/api/v1`; không ghép prefix hai lần. `key` trong path dùng `encodeURIComponent(key)`; query dùng URLSearchParams.

JSON write dùng `Content-Type: application/json`. Endpoint private gửi `Authorization: Bearer <access-token>`; không dùng refresh token. Backend không yêu cầu cookie session. Refresh access token theo auth adapter sẵn có của FE.

| Method | Path | Quyền | Thành công |
| --- | --- | --- | --- |
| GET | `/api/v1/common` | Public | 200 CommonPage hoặc 304 nếu conditional GET khớp |
| GET | `/api/v1/common/{key}` | Public | 200 CommonItem hoặc 304 |
| POST | `/api/v1/admin/common` | Access JWT | 201 CommonItem |
| PUT | `/api/v1/admin/common/{key}` | Access JWT | 200 CommonItem |
| DELETE | `/api/v1/admin/common/{key}` | Access JWT | 204, body rỗng |
| GET | `/api/v1/admin/common/history` | Access JWT | 200 CommonHistoryPage |
| POST | `/api/v1/admin/common/history/{history_id}/restore` | Access JWT | 200 CommonItem, không cần body |

Không có GET admin detail/list của common hiện hành; dùng GET public để đọc. Không có PATCH common, batch write, history delete hoặc endpoint riêng chỉ trả revision. Header/field revision được mô tả ở mục 7.

## 4. Types TypeScript

```ts
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

export interface CommonItem<V = JsonValue> {
  id: number;
  key: string;
  value: V;
  version: number;
  updated_by: number | null;
  created_at: string;
  updated_at: string;
}

export interface CommonWrite<V = JsonValue> {
  key: string;
  value: V;
}

export interface CommonUpdate<V = JsonValue> {
  value: V;
  key?: string; // Chỉ gửi khi muốn đổi tên; URL chứa key hiện tại.
}

export interface Page<T> {
  items: T[];
  page: number;
  per_page: number;
  total: number;
  pages: number;
}

export interface CommonPage<V = JsonValue> extends Page<CommonItem<V>> {
  revision: number;
}

export interface CommonListQuery {
  page?: number;
  per_page?: number;
  keys?: string; // CSV, không phải array/object JSON
  prefix?: string;
}

export type CommonHistoryOperation =
  | "baseline"
  | "create"
  | "update"
  | "delete"
  | "restore";

export interface CommonHistoryItem<V = JsonValue> extends CommonItem<V> {
  // id kế thừa là history_id, không phải ID common hiện hành.
  common_id: number;
  revision: number;
  operation: CommonHistoryOperation;
}

export type CommonHistoryPage<V = JsonValue> = Page<CommonHistoryItem<V>>;
export interface CommonHistoryQuery {
  key?: string;
  page?: number;
  per_page?: number;
}
```

Datetime là ISO 8601 theo UTC; parse bằng Date và hiển thị timezone của người dùng. Không gửi timestamps ngược vào POST/PUT. Types generic chỉ giúp TypeScript; vẫn cần kiểm tra schema thực tế của value ở ranh giới đọc/ghi FE. Trang nhiều key có các shape khác nhau nên không cast toàn bộ items thành cùng một schema nội dung.

## 5. Đọc dữ liệu, lọc và phân trang

### 5.1 Lấy danh sách

```http
GET /api/v1/common?page=1&per_page=100
```

```json
{
  "items": [
    {
      "id": 7,
      "key": "web.settings",
      "value": {"company":{"name":"Tên công ty"}},
      "version": 3,
      "updated_by": 1,
      "created_at": "2026-12-09T03:00:00Z",
      "updated_at": "2026-12-10T03:00:00Z"
    }
  ],
  "page": 1,
  "per_page": 100,
  "total": 1,
  "pages": 1,
  "revision": 12
}
```

Ví dụ value trên chỉ minh họa envelope, không phải cấu hình web.settings đầy đủ để ghi vào FE.

| Query | Mặc định và hành vi |
| --- | --- |
| page | 1, integer >= 1 |
| per_page | 20, integer 1–100 |
| keys | CSV 1–100 key hợp lệ, mỗi key 1–160 ký tự; khớp chính xác, không tự trim |
| prefix | 1–160 ký tự cùng tập ký tự key; tiền tố literal, phân biệt hoa/thường |

List sắp key tăng dần, không có query sort_by/order. `keys` và `prefix` kết hợp AND, sau đó phân trang. total/pages tính theo bộ lọc. Key không tồn tại bị bỏ khỏi items, không có placeholder. Không khớp hoặc page vượt phạm vi trả 200 với items rỗng, không phải lỗi 404. Khi bỏ bộ lọc hãy bỏ query tương ứng; gửi keys/prefix rỗng trả 422. `_` trong prefix là ký tự thật.

**Để lấy một nhóm nội dung theo đầu key, dùng `prefix`, không dùng `keys`.** Prefix là phép “bắt đầu bằng”, không phải so sánh bằng và không phải tìm chuỗi ở vị trí bất kỳ.

| Request | Ý nghĩa |
| --- | --- |
| `/api/v1/common?prefix=web.phanbon.&per_page=100` | Lấy các bản ghi có key bắt đầu bằng `web.phanbon.`, gồm content/media/plant-doctor/articles nếu đã lưu |
| `/api/v1/common?prefix=web.&per_page=100` | Lấy các key bắt đầu bằng `web.`, kể cả key mới ngoài 17 key trong registry FE; vẫn phải xử lý phân trang |
| `/api/v1/common?keys=web.phanbon.content` | Chỉ lấy bản ghi có key bằng chính xác `web.phanbon.content`, không lấy cả nhóm phân bón |
| `/api/v1/common?keys=web.lopxe.articles,web.lopxe.media&per_page=100` | Lấy đúng hai key bằng danh sách ngăn cách dấu phẩy `,`; không dùng dấu chấm phẩy `;` hoặc thêm khoảng trắng |
| `/api/v1/common?prefix=web.hub&per_page=100` | Lấy các key bắt đầu bằng `web.hub`, ví dụ `web.hub.home` và `web.hub.nav`; không bắt buộc dấu chấm cuối |
| `/api/v1/common/web.phanbon.content` | Detail của đúng một key; trả object thay vì page |
| `/api/v1/admin/common/history?key=web.phanbon.content` | Lịch sử của đúng key này, không phải lịch sử toàn nhóm prefix |

GET list public **không khai báo query `key` số ít**; gửi `?key=web.phanbon.` không phải cách lọc prefix được hỗ trợ. Không tự thay tên query prefix thành key. Prefix không cần thêm `%` hoặc `*`; gửi dấu wildcard này trả validation lỗi. Dấu chấm cuối giúp phân nhóm đúng: `web.lopxe.` khác `web.lopxe` vì chuỗi thứ hai còn có thể khớp key bắt đầu bằng `web.lopxextra`.

Trong Swagger, điền `web.lopxe.articles,web.lopxe.media` vào ô `keys` và để trống `prefix` để chọn đúng hai key; hoặc điền `web.hub` vào ô `prefix` và để trống `keys` để lấy nhóm. Pattern prefix/key tương thích Python và JavaScript; bản deploy cũ còn hiển thị `\A...\Z` cần được cập nhật backend rồi tải lại Swagger.

Bộ lọc chỉ xét **cột key của bản ghi common**, không tìm các field bên trong value. Ví dụ `hero.title` nằm trong value của `web.phanbon.content` không phải một key common riêng; muốn đọc nó hãy lấy bản ghi content rồi truy cập value theo schema FE. Số 17 mô tả 17 bản ghi/nhóm được FE khai báo hiện tại, không giới hạn số key hoặc số field con trong value.

```ts
const query = new URLSearchParams({
  keys: ["web.settings", "web.hub.home", "web.hub.nav"].join(","),
  per_page: "100",
});
// GET /api/v1/common?keys=web.settings%2Cweb.hub.home%2Cweb.hub.nav&per_page=100

const tyreQuery = new URLSearchParams({ prefix: "web.lopxe.", per_page: "100" });
// prefix này không lấy web.settings hoặc các key dùng chung khác.
```

Tải mọi key thì đi tiếp đến `page >= pages`; không giả định mãi chỉ có 17 bản ghi. Nếu tải nhiều trang, so sánh revision giữa các trang; khác nhau thì bộ dữ liệu đã đổi, cần tải lại với số lần thử có giới hạn. Khi đổi filter, đưa page về 1 và phân biệt cache/query key theo URL/query.

### 5.2 Lấy một key

```http
GET /api/v1/common/web.settings
```

Trả object CommonItem trực tiếp, không bọc `{data:...}`. Dùng `result.value` để lấy nội dung. Key không có trả 404. Nếu key có value=null thì trả 200 với value=null; không dùng `item.value ?? default` để kết luận bản ghi chưa tồn tại.

## 6. Tạo, sửa và xóa

### 6.1 Tạo

```http
POST /api/v1/admin/common
Authorization: Bearer <access-token>
Content-Type: application/json
```

```json
{"key":"footer.contact","value":{"phone":"0901234567","links":[]}}
```

Trả 201 CommonItem. Key đã tồn tại trả 409 COMMON_KEY_EXISTS. Ví dụ footer.contact không xác nhận key này đã có sẵn trong DB hoặc có trong registry FE.

### 6.2 Sửa trực tiếp theo key

```http
PUT /api/v1/admin/common/footer.contact
Authorization: Bearer <access-token>
Content-Type: application/json
```

```json
{"value":{"phone":"0912345678","links":[]}}
```

Trả 200 CommonItem. Không có key trong URL trả 404; PUT không tự tạo bản ghi mới. Chỉ value bắt buộc trong body; thiếu field này trả 422, value=null hợp lệ. Không cần GET trước để tìm ID. Key trong path khớp chính xác, không sửa hàng loạt theo prefix.

Muốn đổi tên, gửi body `{"key":"footer.contact.new","value":...}` tới URL chứa key cũ. Nếu key đích thuộc bản ghi khác, trả 409 COMMON_KEY_EXISTS. Bỏ body.key giữ nguyên tên. FE dùng key trong response mới để cập nhật state/URL sau đổi tên.

Đường dẫn số như `/api/v1/admin/common/7` được hiểu là key chuỗi `"7"`, không phải id=7; trả 404 nếu không có key đó. Không có alias cập nhật theo ID. Database vẫn giữ id nội bộ và history.common_id; thay đổi URL không cần migration schema.

Không có optimistic concurrency bằng version/If-Match: PUT có thể ghi đè thay đổi admin khác. Không tự gửi version để mong BE chặn. Đọc version chỉ cung cấp thông tin phiên bản, không phải điều kiện ghi.

### 6.3 Xóa theo key

```http
DELETE /api/v1/admin/common/footer.contact
Authorization: Bearer <access-token>
```

Trả 204 không body; không parse JSON. Key không tồn tại trả 404. Backend giữ history, tăng revision và không tự tạo value thay thế. Delete để reset về default là quyết định hiển thị của FE; value=null vẫn khác xóa bản ghi.

### 6.4 Luồng lưu FE cần tích hợp

1. Kiểm tra value bằng schemaOf(key) của FE.
2. Gọi PUT trực tiếp `/api/v1/admin/common/${encodeURIComponent(key)}` với `{value}`.
3. Chỉ khi BE trả 404 do key chưa tồn tại mới POST `{key,value}` để tạo. Lỗi mạng/500 không được coi là chưa có key.
4. Nếu POST trùng do tab khác vừa tạo, đọc/xác nhận trạng thái rồi quyết định PUT theo key; không cần tìm ID.
5. Sau response ghi thành công, FE gọi Server Action theo mục 9 và cập nhật state/query quản trị từ response.

Checkout FE hiện còn dùng service.update(existing.id, ...) và service.remove(existing.id). AI tích hợp cần đổi các chữ ký sang update(key: string, body: CommonUpdate)/remove(key: string) và encode key bằng seg(key) tại `src/services/common.service.ts`; sửa call site trong `src/lib/common/client.ts`. Đây là việc FE cần thực hiện; đợt này thay BE và tài liệu, chưa thay code FE. GET vẫn hữu ích để tải dữ liệu form nhưng không bắt buộc trước mutation chỉ để tìm ID.

## 7. Version, revision, ETag và 304

| Giá trị | Ý nghĩa |
| --- | --- |
| item.version | Phiên bản của item/key; bản mới bắt đầu từ 1, sau ghi tăng tiếp dựa trên bản hiện tại và lịch sử key |
| item.updated_by | ID admin ghi gần nhất; null cho dữ liệu cũ hoặc ghi nội bộ không có JWT; không có API trả tên admin từ field này |
| list.revision | Revision chung của toàn bộ common, tăng sau mỗi create/update/delete/restore thành công |
| X-Common-Revision | Header revision chung của GET list và detail |
| ETag | Validator opaque của representation và revision; lưu nguyên giá trị gồm dấu ngoặc kép |

PUT cùng value vẫn tạo version và history mới. Ghi rollback không tăng revision hoặc history. Xóa lưu snapshot delete có version tiếp theo; tạo lại/restore key dùng version tiếp theo theo lịch sử. Vì thế version không phải số lượng bản ghi đang có.

Revision tăng cả khi key thay đổi nằm ngoài filter của request hiện tại. Chỉ GET list có field revision trong body; GET detail không có field này, dùng header. Write response là CommonItem, không có revision chung trong body.

GET list/detail trả `Cache-Control: public, no-cache`, ETag và X-Common-Revision. `no-cache` cho phép lưu response nhưng yêu cầu revalidation trước khi tái sử dụng theo HTTP cache; không tự thay thế cache tag/TTL của Next.js. JSON trả tiếng Việt trực tiếp bằng UTF-8. CORS expose ETag/X-Common-Revision/X-Request-ID và cho phép If-None-Match.

Request conditional gửi ETag đã lưu của chính URL/query bằng `If-None-Match`. Không đổi trả **304, body rỗng**; giữ JSON trước đó. Đổi trả 200 với JSON/ETag mới. Không tự ghép ETag từ revision, không parse response.json() hoặc coi !response.ok là lỗi trước khi xử lý nhánh 304.

Helper minh họa cho client muốn tự quản lý conditional GET:

```ts
type CachedResponse<T> = { url: string; etag: string | null; data: T };

async function conditionalGet<T>(
  url: string,
  previous?: CachedResponse<T>,
): Promise<CachedResponse<T>> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (previous?.url === url && previous.etag) {
    headers["If-None-Match"] = previous.etag;
  }
  const response = await fetch(url, { headers, credentials: "omit", cache: "no-store" });
  if (response.status === 304) {
    if (previous?.url !== url) throw new Error("Missing cached body for 304");
    return previous;
  }
  if (!response.ok) throw new Error(`Common GET failed: ${response.status}`);
  const data = (await response.json()) as T; // Kiểm tra schema runtime trước khi dùng/lưu.
  return { url, etag: response.headers.get("ETag"), data };
}
```

Helper này là lựa chọn tích hợp, chưa có sẵn trong API transport FE hiện tại. Nếu đang dùng fetch cache của Next.js và không quản lý ETag thủ công, cứ dùng GET 200 bình thường. Không cần thêm cache thứ hai chỉ để dùng ETag. Map trong một process không phải snapshot bền vững khi serverless/restart/nhiều instance.

## 8. Lịch sử và khôi phục

### 8.1 Lấy lịch sử

```http
GET /api/v1/admin/common/history?key=web.settings&page=1&per_page=20
Authorization: Bearer <access-token>
```

key tùy chọn, khớp chính xác; nếu gửi phải hợp lệ 1–160 ký tự như key common. Bỏ key lấy mọi lịch sử. page/per_page có giới hạn như list public. Kết quả mới nhất trước theo history.id giảm dần. Không có filter common_id, operation, ngày hoặc sort_by trên endpoint này.

```json
{
  "items": [
    {
      "id": 25,
      "common_id": 7,
      "key": "web.settings",
      "value": {"company":{"name":"Tên công ty"}},
      "version": 3,
      "revision": 12,
      "operation": "update",
      "updated_by": 1,
      "created_at": "2026-12-10T03:00:00Z",
      "updated_at": "2026-12-10T03:00:00Z"
    }
  ],
  "page": 1,
  "per_page": 20,
  "total": 1,
  "pages": 1
}
```

HistoryPage không có revision chung ở root; từng snapshot có revision tại thời điểm ghi. **id=25 là history_id**, common_id=7 là ID bản ghi gốc, có thể không còn tồn tại.

| operation | Snapshot |
| --- | --- |
| baseline | Dữ liệu hiện hữu được chụp khi migration nâng cấp |
| create | Giá trị sau tạo |
| update | Giá trị sau sửa |
| delete | Giá trị ngay trước xóa, kèm version/revision của thao tác xóa |
| restore | Giá trị được khôi phục thành một bản mới |

Lịch sử vẫn còn khi xóa common hoặc admin. Không có API xóa lịch sử và chưa có chính sách tự dọn history.

### 8.2 Khôi phục snapshot

```http
POST /api/v1/admin/common/history/25/restore
Authorization: Bearer <access-token>
```

Không body. Trả 200 CommonItem hiện hành, dù phải tạo lại key đã xóa. Không có history_id trả 404.

- Khôi phục key/value của snapshot, ghi đè common đang có cùng key hoặc tạo lại key chưa tồn tại.
- Tăng version/revision, cập nhật updated_by là người restore và thêm snapshot restore.
- Không sửa bản lịch sử, không tua lùi version/revision về số cũ.
- Khi tạo lại key đã xóa, ID có thể khác; luôn đồng bộ state bằng response mới.
- Nếu key đã đổi tên, restore snapshot tên cũ chỉ tác động key tên cũ, không xóa hoặc đổi key tên mới.
- UI hiển thị key và giá trị đích để admin hiểu thao tác ghi đè trước khi thực hiện.
- Sau restore cũng chạy flow clear cache common như sau PUT.

Trong `createCommonService(t)` hiện tại, thêm hai method tương ứng sau khi thêm các types ở mục 4:

```ts
history(query: CommonHistoryQuery = {}) {
  return t.request<CommonHistoryPage>({
    path: `${API_PREFIX}/admin/common/history`,
    query: { ...query },
    auth: true,
    cache: "no-store",
  });
},
restore(historyId: number) {
  return t.request<CommonItem>({
    method: "POST",
    path: `${API_PREFIX}/admin/common/history/${historyId}/restore`,
    auth: true,
  });
},
```

Đây là đoạn bổ sung trong object service đã có, không phải file độc lập; API_PREFIX và ApiTransport dùng import hiện hành. Hai method chưa được thêm vào FE trong đợt viết tài liệu này.

## 9. Plan cache FE — giữ đúng MD gốc, đổi nơi kích hoạt

Đây là yêu cầu FE cần triển khai theo `API-common-field-cach-tai-giai-phap-cache.md`. **Chỉ đổi trigger:** FE chờ response ghi thành công rồi gọi Server Action; BE không gọi webhook. Các cơ chế còn lại giữ như plan:

| Hạng mục | Yêu cầu tích hợp FE |
| --- | --- |
| Cache nội dung | Tag common, TTL 1 ngày (86400 giây); không giữ thiết kế cache 300 giây làm flow đích |
| Snapshot runtime | Mỗi lần tải/kiểm tra thành công lưu bản tốt gần nhất; backend lỗi dùng bản đó, không thay bằng dữ liệu rỗng |
| Snapshot lúc build | Ghi common.snapshot.json làm bản ban đầu; dùng khi chưa có bản tải thành công mới hơn |
| Làm mới cache | Sau BE commit/trả thành công, FE gọi Server Action thực thi revalidateTag(tag, "max") |
| Khi làm mới | Giữ dữ liệu cũ trong lúc tải lại nền; chỉ thay bằng dữ liệu mới tải thành công |
| Trộn và kiểm tra | Mỗi key chỉ merge/default và kiểm tra Zod một lần cho mỗi phiên bản dữ liệu; dùng kết quả đã kiểm tra lại cho các lần gọi khác |

```text
Admin FE gửi PUT/POST/DELETE/restore
  → BE validate, commit, trả 200/201/204
  → FE gọi Server Action sau response thành công
  → Action xác thực admin, revalidateTag("common", "max")
  → Cache cũ tiếp tục phục vụ trong khi tải mới ở nền
  → Tải + kiểm tra thành công: cập nhật cache và snapshot tốt gần nhất
  → Backend lỗi: dùng snapshot runtime, hoặc common.snapshot.json ban đầu
```

Nếu dùng browser transport đã đăng ký callback, nối flow này tại callback, không gọi thêm một lần sau mỗi form save. Ngoài transport/admin shell cần tự gọi action sau thành công. Key history restore cũng là resource common nên dùng cùng callback. Access JWT vẫn kiểm tra quyền action; không dùng cookie từng browser để quyết định cache public.

Không chạy action ở nhánh API ghi thất bại. Nếu BE đã lưu nhưng action lỗi, dữ liệu vẫn đã lưu; cho retry việc làm mới, không tự POST/PUT lại. Sửa từ Swagger/công cụ khác không có callback FE tức thì; đó là giới hạn của việc bỏ webhook theo lựa chọn hiện tại, không thêm cơ chế push khác để thay thế.

Snapshot phải giữ đúng dữ liệu đã tải thành công; dữ liệu admin thực sự để trống không được biến thành lỗi rồi thay bằng mẫu. Nơi lưu snapshot runtime cần phù hợp deployment FE; MD gốc chưa quy định hạ tầng lưu cụ thể, tài liệu này không tự chọn thêm dịch vụ hay giao thức khác. Map trong process không được coi là snapshot bền sau restart/nhiều instance.

### Trạng thái code FE đã kiểm tra

- `src/lib/api/browser-transport.ts` + `admin-auth-gate.tsx` đã gọi callback sau request ghi thành công: tái sử dụng đường gọi này.
- `src/app/admin/actions.ts` hiện dùng `{expire: 0}` và revalidatePath; cần đổi cơ chế common sang `revalidateTag("common", "max")` để giữ bản cũ khi refresh. Không giữ expire:0 cho cùng dữ liệu common rồi vẫn gọi là cơ chế max.
- `src/lib/api/cache.ts` hiện common=300; cần đổi common thành 86400 theo plan.
- `src/lib/common/server.ts` hiện chưa có snapshot runtime/build theo plan; cần bổ sung common.snapshot.json lúc build, snapshot tốt gần nhất khi tải thành công và fallback khi lỗi.
- `resolve()` hiện merge/validate mỗi lần gọi. `schemaOf()` đã cache schema nhưng chưa cache kết quả parse/merge; cần ghi nhớ kết quả theo key và phiên bản dữ liệu.
- Các hạng mục trên là việc AI làm FE phải triển khai, không phải tính năng đã hoàn tất trong checkout FE.

### 9.1 Demo xuyên suốt: request BE → response → xử lý FE

Demo dùng key **`web.demo.banner`**, chưa nằm trong registry và không xác nhận đã có trên DB. Đây là dữ liệu minh họa để hiểu hợp đồng, không tự tạo key demo trên production. Giả sử DB đã có bản ghi này ở version=1, revision chung=12. ID, số revision, timestamp và history_id bên dưới chỉ minh họa; FE luôn dùng giá trị API thật trả về.

#### Bước 1 — FE đọc nhóm bằng prefix

```http
GET /api/v1/common?prefix=web.demo.&per_page=100&page=1
Accept: application/json
```

```http
HTTP/1.1 200 OK
Content-Type: application/json
ETag: "common-12-<hash-response-cu>"
X-Common-Revision: 12
Cache-Control: public, no-cache
```

```json
{
  "items": [
    {
      "id": 41,
      "key": "web.demo.banner",
      "value": {"title":"Nội dung ban đầu","visible":true},
      "version": 1,
      "updated_by": 1,
      "created_at": "2026-12-10T01:00:00Z",
      "updated_at": "2026-12-10T01:00:00Z"
    }
  ],
  "page": 1,
  "per_page": 100,
  "total": 1,
  "pages": 1,
  "revision": 12
}
```

FE lấy `items.find(item => item.key === "web.demo.banner")`, giữ key để sửa và value để điền form. ID=41 chỉ là metadata nội bộ. Public page đọc từ data cache Next; form admin đọc mới, bỏ qua cache public. Các phần `<hash-...>` trong ETag là ký hiệu minh họa, không được tự tạo header như vậy khi tích hợp.

#### Bước 2 — Admin gửi toàn bộ value cần lưu

```http
PUT /api/v1/admin/common/web.demo.banner
Authorization: Bearer <access-token>
Content-Type: application/json

{"value":{"title":"Nội dung đã sửa","visible":true}}
```

Không gửi id/version/revision/updated_by/timestamps. Giữ visible=true vì PUT thay toàn bộ value, không chỉ merge title.

#### Bước 3 — BE commit rồi trả object mới

```http
HTTP/1.1 200 OK
Content-Type: application/json
```

```json
{
  "id": 41,
  "key": "web.demo.banner",
  "value": {"title":"Nội dung đã sửa","visible":true},
  "version": 2,
  "updated_by": 1,
  "created_at": "2026-12-10T01:00:00Z",
  "updated_at": "2026-12-10T02:00:00Z"
}
```

Response là CommonItem trực tiếp; FE dùng object này để đồng bộ state. Revision chung trong DB đã tăng lên 13 nhưng không nằm trong body PUT. Đọc lại GET list mới thấy revision=13. Backend không gửi thêm HTTP request nào về FE sau thao tác lưu.

#### Bước 4 — FE tự clear cache trên server Next.js

Khi đã dùng browserApi trong admin shell hiện tại:

```ts
const saved = await browserApi.common.update(item.key, {
  value: editedValue,
});
// Sau khi AI đã đổi service.update sang key, dùng như đoạn này.
// Browser transport await callback afterWrite sau response BE thành công.
// Callback gọi refreshPublicCacheAction(accessToken, "common").
// Action common cần đổi sang max theo mục 9; code FE hiện tại còn expire:0.
// Server Action xác thực token rồi gọi revalidateTag("common", "max").
// Không gọi thêm action lần hai ở đây.
// Sau đó cập nhật form/query quản trị từ saved theo state manager đang dùng.
```

Nếu viết client khác ngoài transport hiện có, cần tự triển khai chuỗi: **await API ghi thành công → gọi Server Action revalidateTag("common", "max") bằng access token → cập nhật state/query quản trị**. Server Action là hàm chạy trên Next.js; không thay nó bằng một API webhook tự đặt tên. Dùng auth adapter và cơ chế refresh JWT sẵn có.

#### Bước 5 — GET lại nhận dữ liệu mới

Với revalidateTag("common", "max"), lượt đọc public có thể tiếp tục thấy bản cache cũ trong lúc FE tải lại nền. Sau khi tải mới thành công, cache và snapshot nhận dữ liệu mới; không hứa request đầu tiên ngay sau lưu luôn thấy bản mới. Nếu client conditional gửi ETag cũ, BE trả **200** với nội dung đã sửa, version=2, revision=13 và ETag mới. Nếu gửi ETag mới và nội dung chưa đổi, BE trả:

```http
HTTP/1.1 304 Not Modified
ETag: "common-13-<hash-response-moi>"
X-Common-Revision: 13
Cache-Control: public, no-cache
```

Body rỗng; giữ JSON đã lưu. Nếu FE không quản lý ETag thì dùng GET thường và đọc response 200. Cookie của browser admin không quyết định nội dung cache mà browser khách nhận được.

#### Bước 6 — Các nhánh lỗi cần nối đúng

| Kết quả | FE xử lý |
| --- | --- |
| PUT trả 422/409/500 | Giữ form, báo lỗi API; không chạy nhánh success hoặc tự tăng version |
| PUT thành công, action clear cache lỗi | Dữ liệu đã được lưu; không đổi thành “lưu thất bại”, không PUT lại; cho thử làm mới cache và giữ TTL dự phòng |
| PUT lỗi mạng, không biết BE đã commit chưa | Refetch bản ghi trước khi quyết định gửi lại mutation |
| Trang khách vẫn đang mở | Chỉ thay đổi khi tải lại/refetch theo cơ chế FE; invalidate cache không tự sửa DOM trên browser |

### 9.2 Demo xóa và khôi phục qua lịch sử

Tiếp tục bản ghi ở bước 5:

1. FE gửi `DELETE /api/v1/admin/common/web.demo.banner` với access JWT, BE trả **204 không body**. Không parse JSON. Callback common làm mới cache Next.js; revision chung thành 14.
2. GET nhóm `?prefix=web.demo.&per_page=100` lúc này có thể trả `{"items":[],"page":1,"per_page":100,"total":0,"pages":0,"revision":14}` nếu không còn key nào khác trong nhóm. GET detail key đã xóa trả 404.
3. Admin đọc `GET /api/v1/admin/common/history?key=web.demo.banner`. Ví dụ snapshot thao tác delete có `id=103`, `common_id=41`, `version=3`, `revision=14`, `operation="delete"`, value là nội dung trước xóa.
4. Admin chọn snapshot này và gửi `POST /api/v1/admin/common/history/103/restore`, access JWT, **không body**.
5. BE trả **200 CommonItem** với key/value đã khôi phục, version=4, updated_by là admin restore, timestamps hiện hành; ID hiện tại có thể khác 41. Revision chung thành 15, đọc qua GET list/header.
6. FE dùng id/value/version từ response restore để cập nhật state và chạy cùng callback common clear cache Next.js. Không dùng history_id=103 hoặc common_id để PUT common; luôn dùng key.

Các revision minh họa giả sử không có admin khác ghi common xen giữa. Hãy đọc số thực tế, không tự tính số revision ở FE. CREATE cũng cùng flow cache, nhưng API trả **201 CommonItem** thay cho PUT 200.

## 10. 17 key FE hiện sử dụng

Danh sách dưới đây đối chiếu `src/lib/common/registry.ts`, không xác nhận các key đã được lưu trên production. Shape chính xác của từng value lấy từ registry, schema và default mà registry import; không sao chép object minh họa trong tài liệu để thay cấu hình đầy đủ.

| Key | Nhóm nội dung / nơi dùng |
| --- | --- |
| web.settings | Thông tin công ty, hotline/địa chỉ/mạng xã hội và SEO/thông tin ba chuyên trang; schema settingsSchema |
| web.hub.home | Nội dung trang chủ tổng: hero, giới thiệu, khối ngành hàng, tin tức, liên hệ |
| web.hub.nav | Menu trang tổng và các liên kết |
| web.phanbon.content | Nội dung chuyên trang phân bón: site/nav/hero/sản phẩm/cây trồng/giới thiệu/footer; schema siteContentSchema |
| web.phanbon.media | Ảnh/video và copy hiển thị theo cấu trúc PHANBON_MEDIA_DEFAULT |
| web.phanbon.plant-doctor | Vùng cây và triệu chứng/cách xử lý theo PLANT_DOCTOR_DEFAULT |
| web.phanbon.articles | Bài Giới thiệu/Dịch vụ của phân bón, array theo articleSchema; không phải Tin tức |
| web.lopxe.content | Nội dung chuyên trang lốp xe, schema catalogContentSchema |
| web.lopxe.media | Ảnh/video/copy theo LOPXE_MEDIA_DEFAULT |
| web.lopxe.tyre-tiers | Array cấu hình phân hạng lốp theo TYRE_TIERS |
| web.lopxe.articles | Array bài viết riêng của lốp xe, articleSchema |
| web.satthep.content | Nội dung chuyên trang sắt thép, schema catalogContentSchema |
| web.satthep.media | Ảnh/video/copy theo SATTHEP_MEDIA_DEFAULT |
| web.satthep.calculator | Cấu hình ước tính khối lượng thép theo STEEL_CALC_DEFAULT |
| web.satthep.articles | Array bài viết riêng của sắt thép, articleSchema |
| web.pages.heads | Ảnh đầu các trang con của ba chuyên trang theo PAGE_HEADS_DEFAULT |
| web.product.detail | Nội dung bổ sung trang chi tiết sản phẩm theo PRODUCT_DETAIL_COPY |

`schemaOf(key)` dùng schema viết riêng nếu có, nếu không suy ra từ default bằng schemaFromDefault. FE hiện merge value lên default trước khi kiểm tra: object merge theo key, array/primitive được thay thế. Default/schema thuộc FE; backend không tự merge, không biết field con nào FE bắt buộc. Không tự bỏ schema FE chỉ vì API chấp nhận JSON.

Các màn hình admin chuyên dụng đã được registry khai báo cho settings, nội dung phân bón/lốp xe/sắt thép và bài viết; các key khác dùng editor chung `/admin/noi-dung-web`. Giữ key và schema đồng bộ khi thêm hoặc đổi cấu trúc khối nội dung.

## 11. Lỗi và giới hạn

Lỗi API có dạng `{message,error_code,request_id,details?}`. Giữ request_id để đối chiếu log; thông báo rõ trạng thái tải/lưu, không dùng dữ liệu lỗi làm value. Lỗi CORS/mạng có thể không có JSON response.

| HTTP | Trường hợp / xử lý FE |
| --- | --- |
| 400 | JSON sai cú pháp; kiểm tra cách tạo body |
| 401 | Access JWT thiếu/sai/hết hạn; dùng auth adapter refresh có giới hạn, không dùng refresh token để ghi common |
| 404 | Key common hoặc history ID không tồn tại; phân biệt với lỗi kết nối |
| 409 | COMMON_KEY_EXISTS: key trùng; tải lại và xử lý xung đột rõ ràng |
| 413 | Tổng request quá lớn; giới hạn mặc định backend 52.000.000 byte |
| 415 | Content-Type không phù hợp; ghi metadata bằng application/json |
| 422 | Field thiếu/sai, key không hợp lệ, JSON value không hợp lệ hoặc query sai |
| 429 | Rate limit; không retry liên tục |
| 500 | Lỗi backend; giữ nội dung form và request_id, không tự retry mutation vô hạn |

Rate limit mặc định 100 request/phút/endpoint/IP, có thể thay đổi theo deployment. Các lỗi chung có thể phát sinh dù Swagger của một route chỉ khai báo nhóm lỗi chính. CORS phải cho phép origin FE; cấu hình CORS không thay thế JWT.

## 12. Các thay đổi AI cần làm trong FE và nghiệm thu

FE hiện đã đọc/ghi common và tự clear cache. Các phần mới của API chưa được phản ánh đầy đủ trong service/types FE:

1. `src/types/api/common-kv.types.ts`: thêm CommonUpdate (value bắt buộc, key đổi tên tùy chọn), version/updated_by, revision ở CommonPage, query keys/prefix và types history/restore theo mục 4.
2. `src/services/common.service.ts`: mở rộng query list và thêm history()/restore(); đổi update/remove sang key, PUT nhận CommonUpdate, public list có tag common/TTL 86400, admin fresh/no-store.
3. `src/lib/common/server.ts`: thêm snapshot tốt gần nhất, common.snapshot.json lúc build, fallback khi backend lỗi, và cache kết quả merge/validate theo key/phiên bản; tải nhiều trang cần xử lý revision nhất quán.
4. UI history: hiển thị key/version/operation/thời gian/người sửa dạng ID; dùng history_id để restore và response mới để cập nhật common ID/state.
5. Giữ callback Server Action sau save/delete/restore, tránh clear cache hai lần. Không thêm backend webhook để thay callback này.
6. Theo plan cần giữ ETag/304 đúng representation. Nếu triển khai ETag thủ công, mở rộng transport để giữ response body/ETag theo URL và xử lý 304 trước parse JSON; chưa có cơ chế này thì dùng GET thường.

Ca nghiệm thu:

- Đọc key có sẵn, key thiếu, value=null/false/0/""/[]; không nhầm null với missing.
- keys CSV, prefix phân biệt hoa/thường, hai filter AND, phân trang, rỗng và filter sai; query được encode.
- PUT/DELETE dùng key URL, không lookup ID; key số chỉ là key, không trỏ theo ID.
- PUT chỉ gửi value vẫn thành công; gửi key trong body là đổi tên.
- Tạo/sửa key trùng trả 409; PUT gửi thiếu value trả 422; PUT thay toàn bộ object theo mong muốn.
- Version/revision tăng sau ghi, kể cả cùng giá trị; lỗi không làm UI tự tăng số.
- DELETE 204 không parse JSON; không còn key nhưng history vẫn đọc được bằng JWT.
- History mới nhất trước, lọc key, restore bản cũ hoặc key đã xóa; giữ đúng khác biệt history_id/common_id.
- ETag không đổi → 304 body rỗng, dùng JSON cũ; đổi nội dung → 200; cache phân biệt URL/query.
- Save/delete/restore thành công → clear cache server Next.js, thử lượt tải public từ browser khác.
- Clear cache lỗi sau lưu → vẫn báo lưu thành công, không tự gửi lại mutation; API lỗi không chạy nhánh success.
- Sửa qua công cụ ngoài FE → hiểu giới hạn TTL 1 ngày; không chờ webhook tự chạy.
- Backend lỗi khi cache cần làm mới → vẫn có snapshot tốt gần nhất/build, không ghi đè bằng dữ liệu rỗng.
- Sau lưu → max giữ bản cũ khi refresh nền; không dùng expire:0 cho common.
- Nhiều lần đọc cùng key/phiên bản → reuse kết quả merge/validate, không chỉ cache đối tượng schema.

## 13. Điều kiện backend và nguồn đối chiếu

Migration head trong checkout: `0022_remove_cache_webhook`. Backend cần áp dụng migration bằng `flask --app wsgi:app db upgrade`; FE không tự chạy migration. Version/history/JSONB/baseline nằm ở 0021, 0022 dọn bảng hàng đợi cũ; giữ chuỗi migration để database đã áp dụng bản trước vẫn nâng cấp được. Chưa xác nhận migration PostgreSQL/Railway hoặc kiểm tra nhiều browser thực tế.

Nguồn backend: `app/common/routes.py`, `app/common/service.py`, `app/models/common.py`, `app/schemas.py`, `app/__init__.py`, `tests/test_common_cache_history.py`, `tests/test_common_contact_api.py`. OpenAPI khi bật: GET `/openapi.json`, Swagger UI `/docs`. Quy ước auth toàn hệ thống: [FRONTEND_API_INTEGRATION.md](FRONTEND_API_INTEGRATION.md).

Nguồn FE: registry/schema/default, common service/client/server, API browser transport, admin auth gate, Server Action và cache config đã liệt kê bên trên. Tài liệu mô tả hợp đồng đã đọc từ code, không xác nhận domain hoặc dữ liệu production.

## 14. Đối chiếu với MD gốc — phần nào đã có, phần nào FE cần làm

Đối chiếu `API-common-field-cach-tai-giai-phap-cache.md`. Bảng này phân biệt hợp đồng BE hiện có và plan tích hợp FE; không khẳng định toàn bộ plan đã được triển khai.

| Yêu cầu MD | Trạng thái hiện tại / yêu cầu FE |
| --- | --- |
| Key/value, JSONB | BE đã có JSONB trên PostgreSQL; SQLite test dùng JSON |
| Sửa theo key | PUT/DELETE trực tiếp theo key; không cần lookup ID. ID DB còn giữ nội bộ, key unique; khác đề xuất đổi key thành primary key vật lý nhưng không bắt FE dùng ID |
| Version, updated_at, updated_by | BE đã có; actor lấy từ access JWT |
| Common history, khôi phục | BE đã có snapshots và API history/restore |
| site_revision chung | BE cung cấp revision chung qua CommonPage.revision và X-Common-Revision; không đổi tên field thành site_revision ở FE |
| UTF-8 | BE đã trả JSON tiếng Việt trực tiếp |
| ETag / If-None-Match / 304 | BE đã có; ETag gồm revision + hash representation thay vì chỉ revision để phân biệt page/filter/detail, FE giữ nguyên chuỗi opaque |
| keys/prefix | BE đã có exact CSV keys và prefix bắt đầu bằng; không giới hạn 17 key |
| Cache common 1 ngày | Yêu cầu FE đổi từ 300 sang 86400 giây |
| Snapshot tốt gần nhất + snapshot build | Yêu cầu FE bổ sung, hiện chưa có theo plan |
| revalidateTag(tag, "max") | Yêu cầu FE đổi từ expire:0 cho common; giữ nội dung cũ khi refresh nền |
| Merge/kiểm tra Zod một lần mỗi bản dữ liệu | Yêu cầu FE bổ sung memo kết quả theo key/phiên bản; hiện mới cache schema |
| Trigger làm mới | Theo chỉ dẫn mới: FE đợi response ghi thành công rồi gọi Server Action; không dùng BE webhook hay route nhận webhook |

Các số đo latency/kích thước/cache concurrency trong MD gốc là số liệu tại thời điểm viết tài liệu đó; đợt này không đo lại production và không dùng chúng làm cam kết vận hành hiện tại.

# Tích hợp nhãn sản phẩm cho frontend

Mỗi nhãn thuộc một chuyên trang theo `site_type` gồm `1` phân bón, `2` sắt thép và `3` lốp xe. Sản phẩm có thể dùng một nhãn cùng chuyên trang hoặc để trống.

~~~ts
type ProductFlag = { id: number; name: string };
type SiteType = 1 | 2 | 3;
type ProductFlagCatalogItem = ProductFlag & { site_type: SiteType };
type ProductFlagList = { items: ProductFlagCatalogItem[] };
type ProductFlagField = { flag: ProductFlag | null };
~~~

API danh sách và chi tiết public/admin cùng response tạo và sửa sản phẩm đều có `flag`, ví dụ `{"flag":{"id":1,"name":"Bán chạy"}}` hoặc `{"flag":null}`. Dùng `product.flag?.name` để hiển thị và `product.flag?.id ?? null` cho giá trị đã chọn.

## Danh mục nhãn cho website và admin

GET là endpoint public dùng chung cho website và admin. POST, PUT và DELETE yêu cầu `Authorization: Bearer <access_token>`. POST và PUT dùng `Content-Type: application/json`.

| Thao tác | URL | Body | Thành công |
| --- | --- | --- | --- |
| GET | `/api/v1/product-flags?site_type=1` | Rỗng | 200 `{"items":[{"id":1,"name":"Bán chạy","site_type":1}]}` |
| POST | `/api/v1/admin/product-flags` | `{"name":"Bán chạy","site_type":1}` | 201 `{"id":1,"name":"Bán chạy","site_type":1}` |
| PUT | `/api/v1/admin/product-flags/1` | `{"name":"Nổi bật"}` | 200 `{"id":1,"name":"Nổi bật","site_type":1}` |
| DELETE | `/api/v1/admin/product-flags/1` | Rỗng | 204, body rỗng |

GET trả các nhãn của chuyên trang được chọn, gồm nhãn chưa gắn sản phẩm. Bỏ `site_type` để lấy cả ba. Dùng chuyên trang đang chọn cho dropdown admin và cho bộ lọc website. Danh mục này trả tên nhãn. Để xem sản phẩm tương ứng, gọi list sản phẩm với `site_type` và `flag_id`.  Xóa nhãn tự gỡ khỏi mọi sản phẩm đang dùng. PUT chỉ đổi tên và giữ nguyên ID cùng chuyên trang và tên mới sẽ xuất hiện khi đọc lại các sản phẩm. Tên dài 1–100 ký tự sau khi bỏ khoảng trắng ASCII hai đầu. Kiểm tra trùng theo tên đã trim trong cùng chuyên trang, phân biệt hoa/thường. Tên trùng trả `409 PRODUCT_FLAG_EXISTS`, dữ liệu không hợp lệ trả 422, ID nhãn không tồn tại khi đổi tên/xóa trả `404 PRODUCT_FLAG_NOT_FOUND`. Thiếu hoặc sai JWT trả 401.

Sau khi tạo, đổi tên hoặc xóa, làm mới danh mục admin. Sau khi đổi tên hoặc xóa, làm mới list/detail sản phẩm đang cache và gọi `refreshPublicCacheAction(accessToken, "products")` theo flow FE hiện tại. Nếu xóa nhãn đang được chọn trong form hoặc bộ lọc, xóa lựa chọn đó khỏi state. DELETE thành công có body rỗng.

Ví dụ lấy danh sách cho dropdown admin.

~~~ts
const query = new URLSearchParams({ site_type: String(siteType) });
const response = await fetch(`${apiOrigin}/api/v1/product-flags?${query}`);
if (!response.ok) throw new Error("Không tải được danh mục nhãn");
const { items }: ProductFlagList = await response.json();
~~~

## Gắn, giữ, gỡ và lọc nhãn

| Mục đích | Field gửi trong FormData |
| --- | --- |
| Gắn nhãn ID 1 | `form.set("flag_id", "1")` |
| Giữ nhãn hiện tại khi PUT | Bỏ qua `flag_id` |
| Gỡ nhãn khi PUT | `form.set("flag_id", "")` |
| Tạo sản phẩm chưa gắn nhãn | Bỏ qua `flag_id` |

ID phải là số nguyên dương. Nhãn khác chuyên trang trả `422 PRODUCT_FLAG_SITE_MISMATCH`. Khi đổi chuyên trang của sản phẩm đã gắn nhãn, gửi nhãn của trang mới hoặc gửi `flag_id=` để gỡ. Nếu ID không tồn tại, POST/PUT product trả `422 PRODUCT_FLAG_NOT_FOUND`. Làm mới danh mục để admin chọn lại. Gửi `flag_id` dạng chuỗi qua multipart giống các ID khác.

Hai tham số lọc nhãn đều tùy chọn trên list public và admin.

| Nhu cầu | Query | Kết quả |
| --- | --- | --- |
| Chọn nhãn từ dropdown | `?flag_id=1` | Lọc chính xác theo ID nhãn. |
| Tìm theo từ khóa | `?flag=chạy` | Tìm tên nhãn chứa từ khóa, ví dụ `Bán chạy`. |
| Gửi cả hai | `?flag_id=1&flag=chạy` | Sản phẩm phải thỏa cả hai điều kiện trước khi phân trang. |
| Xóa bộ lọc nhãn | Bỏ cả hai tham số | Lấy cả sản phẩm có nhãn và chưa gắn nhãn, theo các bộ lọc khác đang áp dụng. |

`?flag=` tương đương bỏ qua `flag`. `?flag_id=` trả HTTP `422`, nên FE cần bỏ hẳn tham số `flag_id` khỏi URL khi xóa lựa chọn. Backend tìm `%` và `_` theo nghĩa đen. Dùng `URLSearchParams` để encode tên tiếng Việt.

| API sản phẩm | Hỗ trợ nhãn |
| --- | --- |
| GET `/api/v1/products` | Response `items[].flag`. Lọc theo `flag_id` hoặc tên `flag`. Chỉ lấy sản phẩm đã xuất bản. |
| GET `/api/v1/admin/products` | Response `items[].flag`. Cùng bộ lọc nhãn, có thêm `is_published` để lấy bản nháp. Cần access JWT. |
| GET `/api/v1/products/{slug}` | Response `flag` cho sản phẩm đã xuất bản. |
| GET `/api/v1/admin/products/{product_id}` | Response `flag`, kể cả sản phẩm nháp. Cần access JWT. |
| POST `/api/v1/admin/products` | Nhận `flag_id` trong FormData, trả `flag` trong response 201. |
| PUT `/api/v1/admin/products/{product_id}` | Nhận `flag_id` trong FormData, trả `flag` trong response 200. |

Ví dụ cập nhật nhãn. Khi tạo sản phẩm, thêm `flag_id` vào FormData cùng các trường sản phẩm bắt buộc. Trình duyệt sẽ tự đặt Content-Type multipart.

~~~ts
const body = new FormData();
if (flagChanged) {
  body.set("flag_id", selectedFlagId == null ? "" : String(selectedFlagId));
}
const response = await fetch(`${apiOrigin}/api/v1/admin/products/${productId}`, {
  method: "PUT",
  headers: { Authorization: `Bearer ${accessToken}` },
  body,
});
if (!response.ok) throw await response.json();
const updated: ProductFlagField = await response.json();
~~~

## Chuyển từ hợp đồng cũ

1. Backend chạy migration tới `0026_product_flag_site_type`. Nếu FE cũ đang chạy, backend có thể bật `PRODUCT_FLAG_LEGACY_RESPONSE=true`. Khi đó response tạm trả tên nhãn trong `flag` và thêm `flag_id`. Sản phẩm chưa có nhãn trả `{"flag":"","flag_id":null}`. Form cũ gửi tên `flag` sẽ dùng nhãn có sẵn hoặc tạo nhãn nếu tên mới trong cùng chuyên trang. Gửi một trong hai trường `flag` hoặc `flag_id`.
2. FE chuyển dropdown sang GET `/api/v1/product-flags?site_type=...` và gửi `flag_id`. Trong giai đoạn chuyển tiếp, kiểu đọc có thể là `ProductFlag | string | null` và `flag_id?: number | null`. Nếu `typeof product.flag === "string"`, dùng chuỗi để hiển thị và dùng `product.flag_id` để lấy ID. Trường hợp object, dùng thuộc tính `name` và `id`.
3. Sau khi FE đã xử lý được cả hai dạng, backend tắt biến chuyển tiếp. Hợp đồng mặc định trả object hoặc `null` và nhận multipart `flag_id`. Bộ lọc URL bằng tên vẫn hoạt động.

Xem ví dụ form đầy đủ ở mục 7.4 và 7.5 trong [tài liệu API tổng hợp](FRONTEND_API_INTEGRATION.md#74-tạo-product-nhiều-ảnh).

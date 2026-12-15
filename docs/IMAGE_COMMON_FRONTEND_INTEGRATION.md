# Tích hợp Image Common cho frontend

Image Common lưu mỗi ảnh theo một `key` và trả `image_url` public trên Cloudflare R2. Màn quản trị có thể sao chép URL vào bất kỳ trường JSON nào của Common ở bước lưu riêng.

## Endpoint

| Method | Path | Quyền | Thành công |
| --- | --- | --- | --- |
| GET | `/api/v1/image_common` | Public | 200 `{items,page,per_page,total,pages}` |
| GET | `/api/v1/image_common/{key}` | Public | 200 `{key,image_url}` |
| POST | `/api/v1/admin/image_common` | Access JWT | 201 `{key,image_url}` |
| PUT | `/api/v1/admin/image_common/{key}` | Access JWT | 200 `{key,image_url}` |

`key` dài 1–160 ký tự ASCII, nhận chữ, số, `_`, `.`, `-` và phân biệt hoa/thường. Ví dụ `web.home.banner`. Dùng `encodeURIComponent(key)` khi ghép key vào path.

## Lấy nhiều URL

| Nhu cầu | Ví dụ |
| --- | --- |
| Hai key chính xác | `GET /api/v1/image_common?keys=web.home.banner,web.home.logo` |
| Mọi ảnh thuộc nhóm Home | `GET /api/v1/image_common?prefix=web.home.` |
| Key cụ thể trong nhóm Home | `GET /api/v1/image_common?keys=web.home.banner,web.footer.logo&prefix=web.home.` |
| Trang tiếp theo | `GET /api/v1/image_common?prefix=web.home.&page=2&per_page=20` |

`keys` nhận 1–100 key CSV, mỗi key khớp chính xác và không mang khoảng trắng. `prefix` lọc theo phần đầu nguyên văn. Gửi cả hai khi cần lấy giao của hai bộ lọc. Bỏ cả hai để lấy danh sách toàn bộ theo trang. Backend sắp key tăng dần, mặc định trang 1 và 20 ảnh/trang, tối đa 100 ảnh/trang. Key thiếu trong danh sách sẽ vắng mặt trong `items`. GET theo một key không tồn tại trả 404.

```ts
type ImageCommon = { key: string; image_url: string };

type ImageCommonPage = {
  items: ImageCommon[];
  page: number;
  per_page: number;
  total: number;
  pages: number;
};

const query = new URLSearchParams({
  keys: ["web.home.banner", "web.home.logo"].join(","),
  prefix: "web.home.",
});
const response = await fetch(`${apiOrigin}/api/v1/image_common?${query}`);
if (!response.ok) throw new Error("Không tải được danh sách ảnh");
const page: ImageCommonPage = await response.json();
```

## Upload và thay ảnh trong admin

Gửi `multipart/form-data` gồm một file `image` (JPEG, PNG, GIF, WebP hoặc AVIF, tối đa 5.000.000 byte). Với POST, thêm `key` trong FormData. Với PUT, dùng key hiện tại trên URL và chỉ gửi file. Trình duyệt tự đặt `Content-Type` kèm multipart boundary.

```ts
async function saveImage(
  apiOrigin: string,
  accessToken: string,
  key: string,
  file: File,
  method: "POST" | "PUT",
): Promise<ImageCommon> {
  const form = new FormData();
  form.append("image", file);
  if (method === "POST") form.append("key", key);

  const path = method === "POST"
    ? "/api/v1/admin/image_common"
    : `/api/v1/admin/image_common/${encodeURIComponent(key)}`;
  const response = await fetch(`${apiOrigin}${path}`, {
    method,
    headers: { Authorization: `Bearer ${accessToken}` },
    body: form,
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.message ?? "Không lưu được ảnh");
  }
  return response.json();
}
```

Response ví dụ

```json
{
  "key": "web.home.banner",
  "image_url": "https://media.example.com/image_common/1da6f3f5d59b48c49b04d789b68e19a0.webp"
}
```

Sau PUT, URL mới có tên object mới. Backend dọn file cũ sau khi lưu URL mới và lưu trạng thái dọn để thử lại ở lần PUT kế tiếp trên cùng key nếu R2 tạm lỗi. Nếu Common đang lưu bản sao URL cũ, FE cập nhật tất cả nội dung dùng bản sao khi đổi ảnh và làm mới cache Common sau khi JSON được lưu. Những nơi đọc theo key Image Common có thể tải lại GET để lấy URL mới.

| HTTP | Xử lý trên FE |
| --- | --- |
| 401 | Xử lý access token theo luồng đăng nhập hiện có. |
| 404 | Key chưa tồn tại. Dùng POST nếu muốn tạo ảnh mới. |
| 409 | `IMAGE_COMMON_KEY_EXISTS`. Dùng PUT nếu người dùng muốn thay ảnh ở key đó. |
| 413 | File vượt giới hạn dung lượng. |
| 415 | Gửi đúng FormData. |
| 422 | Hiển thị lỗi key hoặc file dựa trên `error_code` và `message`. |
| 500 | Đọc lại ảnh theo key để xác nhận trạng thái khi gặp lỗi mạng hoặc R2. |

Swagger có nhóm `image_common`, hiển thị trường chọn file trong POST và PUT. Backend cần cấu hình R2 hiện có và migration `0023_image_common` trước khi FE gọi các endpoint này.

## Xóa ảnh theo key (bổ sung theo OpenAPI của backend)

`DELETE /api/v1/admin/image_common/{key}` – cần access JWT. Xóa bản ghi, file hiện tại và file còn chờ dọn trên R2.
Thành công trả `204` (body rỗng); key không tồn tại trả `404` (frontend coi như đã xóa).

Frontend: `browserApi.imageCommon.remove(key)` (services/image-common.service.ts), nút **Xóa** trong Admin → Thư viện ảnh.
Trước khi xóa, admin đọc Nội dung website và báo key đang được dùng ở mục nào; sau khi xóa, tag `image-common` được làm mới,
các chỗ dùng key hiện “Chưa có ảnh”.

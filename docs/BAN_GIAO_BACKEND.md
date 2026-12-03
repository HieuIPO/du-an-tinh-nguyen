# Hậu nhận backend, Hiếu giữ frontend

## 1. Tình trạng khung

Chạy dev frontend không cần API bằng dữ liệu mẫu. Preview cookie chỉ chọn không gian UI, không chứng minh danh tính/quyền trong hệ thống thật. Production/API mode fail closed, chỉ còn login/register UI chưa có hành động xác thực. Không gửi token demo sang backend.

Hậu/Huy tạo .NET11, EF11/SQL theo phân công. Chưa có .slnx/.csproj, CSDL, migration hoặc tài khoản thật. `global.json` chỉ khóa SDK.

## 2. Đầu mối và thứ tự nối

1. Chốt role wire `student` / `organizer`, ID dạng string ở JSON, ngày giờ ISO8601 có offset/UTC, API `/api/v1`.
2. Hậu xây auth/session endpoints; Hiếu thay `getSession()` và `enterDemo()` bằng BFF xác minh/làm mới JWT, cookie HttpOnly/Secure/SameSite, xử lý CSRF/Origin/logout/revoke.
3. Huy cung cấp activity list/detail; Hiếu thêm service đọc API thay `src/data/mock.ts`, không viết fetch trong component trình bày.
4. Kết nối đăng ký/duyệt/QR/kết quả rồi phản hồi/thông báo/Excel. Nút disabled chỉ được mở khi API và test thật có đủ.

`src/proxy.ts` hỗ trợ điều hướng; backend vẫn phải kiểm token/role/owner ở mọi endpoint. Không tin cookie preview, role/organizationId/userId do client gửi.

## 3. Hợp đồng API đề xuất để thống nhất trước code

Đây là hợp đồng khởi tạo, không phải API đã có. Hậu/Huy có thể điều chỉnh qua một lần thống nhất rồi sửa types/service tương ứng. Giữ field nhất quán, không tự đổi âm thầm.

| Endpoint | Mục đích | Chủ trì |
| --- | --- | --- |
| POST /api/v1/auth/register | Chỉ tạo SV | Hậu |
| POST /api/v1/auth/login, /refresh, /logout | Access/refresh, rotation/revoke | Hậu |
| GET /api/v1/auth/me | Danh tính/role đã xác minh | Hậu |
| GET/PATCH /api/v1/me/profile | Hồ sơ chính mình, không tự đổi role | Hiếu, Hậu review |
| GET /api/v1/activities?page=1&pageSize=12&search=&category= | Danh sách đã công bố, bắt auth | Huy |
| GET /api/v1/activities/{id} | Chi tiết phù hợp quyền | Huy |
| POST /api/v1/activities/{id}/registrations | Đăng ký theo claim SV | Hậu |
| PATCH /api/v1/registrations/{id}/status | Hủy/duyệt/từ chối theo role và state | Hậu |
| POST /api/v1/activities/{id}/attendance-sessions | Mở phiên QR | Hậu |
| POST /api/v1/attendance/check-in | Kiểm QR hết hạn/trùng/đúng hoạt động | Hậu |
| POST /api/v1/activities/{id}/finalize | Chốt kết quả toàn hoạt động | Hậu |
| GET /api/v1/activities/{id}/report | Dữ liệu tổng hợp đúng đơn vị | Huy |
| GET /api/v1/activities/{id}/export | File .xlsx đúng quyền | Huy |

Danh sách trả `{ items, page, pageSize, totalCount }`, có tổng trước phân trang. Activity DTO nằm `frontend/src/types/domain.ts`. Giá trị `open/closed/completed` là trạng thái UI; Hậu/Huy thống nhất mapping với enum nghiệp vụ `mo_dang_ky/dong_dang_ky/da_ket_thuc`, thêm draft/cancelled ở DTO quản lý khi triển khai. Không gửi nháp/đơn vị khác qua API SV.

Auth response đề xuất `{ accessToken, refreshToken, expiresAt }`; BFF giữ token phía server/cookie, browser không đọc refresh token qua localStorage. `GET me` trả `{ id, fullName, role, organizationName? }`; quyền sở hữu dùng organizationId từ claim đã kiểm, không so tên như dữ liệu mock.

Lỗi JSON theo ProblemDetails `{ title, detail?, status, traceId? }`. Thiếu token401, sai quyền403, không có404, trùng/xung đột409, lỗi dữ liệu400/422 theo quy ước đã chốt. Không đưa stack trace/token vào response/log.

## 4. Cấu hình và kiểm tra bàn giao

`DOTNET_API_URL` chỉ server-side, là origin http/https không user/password, không NEXT_PUBLIC. `fetchBackendJson<T>()` là adapter JSON/no-store, nhận access token do server xác minh; không tự refresh hoặc xử lý file204/Excel. Khi nối export dùng response file riêng; không parse thành JSON.

Đầu tiên test API→DB→BFF→UI, token hết hạn/sai role/IDOR, dữ liệu rỗng, lỗi/mất kết nối. Sau đó thử đăng ký trùng/hết chỗ và đồng thời, QR lặp/hết hạn, chốt giờ đúng, Excel/phản hồi. Chế độ `DATA_MODE=api` chưa được wire ở khung, không được tuyên bố là API integration đã hoàn thành.

## 5. Nguồn áp dụng

- Next App Router: https://nextjs.org/docs/app/getting-started/installation
- Async cookies: https://nextjs.org/docs/app/api-reference/functions/cookies
- Proxy16: https://nextjs.org/docs/app/api-reference/file-conventions/proxy
- Phiên bản pin theo metadata chính thức đã rà ngày03/12/2026 trong tài liệu03 của nhóm.

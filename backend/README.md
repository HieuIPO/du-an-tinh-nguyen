# Backend & Hạ tầng — Hệ thống Quản lý Hoạt động Tình nguyện Sinh viên

Phần backend được hợp nhất trên kiến trúc **Clean Architecture 4 tầng** dạng **Nguyên khối (Monolith)** với SDK `.NET 11.0.100` (`net11.0`) và **EF Core 11.0.0 / SQL Server**. Các dependency ban đầu dùng ASP.NET Core 11.0.0; runtime thực tế khi chạy cần **.NET/ASP.NET Core 11.0.1+** sau bản vá bảo mật, chưa xác minh trên ứng viên sau sửa.

## 1. Cấu trúc tầng

- `Domain/` (`Volunteer.Domain`): Thực thể (`Organization`, `User`, `RefreshToken`, `Activity`, `ActivityRegistration`, `AttendanceSession`, `AttendanceAuditLog`, `Notification`, `ActivityFeedback`), enum nghiệp vụ (`UserRole`, `ActivityStatus`, `RegistrationStatus`, `AttendanceStatus`, `NotificationType`) và chuẩn hóa tìm kiếm tiếng Việt không dấu (`TextSearchHelper`).
- `Application/` (`Volunteer.Application`): Use case (`Auth`, `Profile`, `Registrations`, `Attendance`, `Finalization`, `Activities`, `Feedbacks`, `Notifications`, `Reports`), `Result<T>` / `PagedResult<T>`, guard quyền sở hữu (`OwnershipGuard`), validator và các interface trừu tượng (`ICurrentUser`, repositories, `INotificationService`, `IActivityQueryService`, `IFeedbackService`, `INotificationInboxService`, `IReportQueryService`).
- `Infrastructure/` (`Volunteer.Infrastructure`): `ApplicationDbContext` (duy nhất), Fluent API configurations, repository EF Core 11, khóa dòng giao dịch SQL Server (`WITH (UPDLOCK, ROWLOCK)`), băm mật khẩu (`AspNetPasswordHasher`), JWT Access / Refresh Token SHA-256 (`JwtTokenService`), dịch vụ truy vấn/thông báo/phản hồi/báo cáo, `DevDataSeeder` (`SeedDevData`) và `VolunteerDbSeeder` (`Database:AutoMigrateAndSeed`).
- `WebAPI/` (`Volunteer.WebAPI`): Host Monolith `/api/v1/*`, chuẩn lỗi `ProblemDetails` kèm `traceId`, CORS, Rate Limiting cho `/auth`, OpenAPI (`/openapi/v1.json` ở Development), và Health Checks (`/health/live`, `/health/ready`, `/health`).
- `../tests/backend/Volunteer.Tests/`: Unit tests, HTTP integration tests (`VolunteerWebApplicationFactory`) và End-to-End SQL Server tests.

## 2. Biến môi trường

Không lưu mật khẩu hoặc khóa ký thật trong `appsettings.json` hay đưa file `.env` lên Git.

| Biến môi trường (ASP.NET Core) | Biến tương ứng trong `.env` (Compose) | Bắt buộc | Mô tả |
| --- | --- | --- | --- |
| `ConnectionStrings__DefaultConnection` | Sinh từ `MSSQL_SA_PASSWORD`, `SQLSERVER_DB` | Có | Chuỗi kết nối SQL Server / Azure SQL (`Encrypt=True`) |
| `Jwt__SigningKey` | `JWT_SIGNING_KEY` | Có (tối thiểu 32 byte) | Khóa bí mật ký và xác minh JWT (fail-closed nếu thiếu/ngắn) |
| `Jwt__Issuer` | `JWT_ISSUER` | Không (mặc định `Volunteer.WebAPI`) | Định danh bên phát hành token |
| `Jwt__Audience` | `JWT_AUDIENCE` | Không (mặc định `Volunteer.Frontend`) | Định danh đối tượng nhận token |
| `SeedDevData` | `SEED_DEV_DATA` | Không (`false`) | Nạp dữ liệu mẫu thu gọn `DevDataSeeder` ở Development/Testing khi `Database__AutoMigrateAndSeed=false` |
| `Database__AutoMigrateAndSeed` | `AUTO_MIGRATE_AND_SEED` | Không (`false` ở Development/Compose; chỉ bật rõ trên DB mới) | Ưu tiên hơn `SeedDevData`: tự `Migrate`/`EnsureCreated` và nạp `VolunteerDbSeeder` khi không phải Production (nếu DB chưa có dữ liệu `Organizations`) |
| `ASPNETCORE_ENVIRONMENT` | `ASPNETCORE_ENVIRONMENT` | Không | `Development` / `Staging` / `Production` |

> **EF Core Migrations & Công cụ cục bộ:** Dự án đã ghim `dotnet-ef 11.0.0` trong [dotnet-tools.json](../dotnet-tools.json) và có sẵn Initial Migration tại `Infrastructure/Persistence/Migrations/20261206021920_InitialCreate.cs`. Chạy `dotnet tool restore` ở gốc repo để sử dụng `dotnet tool run dotnet-ef` mà không sửa cấu hình hệ thống. Khi `ASPNETCORE_ENVIRONMENT=Production`, backend **không** tự chạy `EnsureCreated` hay `AutoMigrateAndSeed`; cần áp migration có kiểm soát trước khi triển khai. Trong Development/Testing, chỉ bật `Database__AutoMigrateAndSeed=true` sau khi đã cấu hình `ConnectionStrings__DefaultConnection` trỏ **DB thử mới, chưa có dữ liệu**. Mặc định hiện không có connection string; start không cấu hình sẽ từ chối thay vì chạm `VolunteerDb`. Xem [hướng dẫn chạy local an toàn](../docs/CHAY_LOCAL_AN_TOAN.md).

## 3. Chạy và kiểm thử trên máy

Từ thư mục gốc repo:

```powershell
# Chỉ khôi phục tool cục bộ sau khi xác minh môi trường .NET đã cập nhật.
# KHÔNG chạy Start-Backend.ps1 mặc định: script ưu tiên portable runtime 11.0.0 hiện chưa vá.
# Cấu hình DB thử GUID + JWT trong docs/CHAY_LOCAL_AN_TOAN.md trước khi start API.
dotnet tool restore
```

Hoặc dùng `dotnet` trực tiếp với `Volunteer.slnx`:

```powershell
dotnet restore Volunteer.slnx
dotnet build Volunteer.slnx -c Release
dotnet test Volunteer.slnx -c Release
```

*(Test SQL giấy xác nhận **bắt buộc** đặt `$env:VOLUNTEER_TEST_SQL_SERVER = ".\SQLEXPRESS"` hoặc instance SQL thử được cấp quyền; nó tạo DB tên GUID và xóa trong `finally`. Các test SQL cũ vẫn có fallback `MSI\MSSQLSERVER01`; khi chạy toàn bộ `Category=SqlServer`, đặt biến này rõ ràng để tránh trỏ nhầm instance. Không chạy test trên DB/volume hiện hữu.)*

Chi tiết báo cáo kỹ thuật và hướng dẫn từng thành viên xem tại [Hau_BaoCao_Migration_Excel3Sheet_QR_v02.md](../docs/handover-hau/Hau_BaoCao_Migration_Excel3Sheet_QR_v02.md).

## 4. Đầu mối API (`/api/v1/*`)

| Nhóm | Method & Route | Quyền |
| --- | --- | --- |
| Health | `GET /health/live`, `GET /health/ready`, `GET /health` | Công khai |
| Auth | `POST /api/v1/auth/register`, `/login`, `/refresh` | Công khai |
| Auth | `POST /api/v1/auth/logout`, `/change-password`, `GET /api/v1/auth/me` | Đã đăng nhập |
| Hồ sơ | `GET/PATCH /api/v1/me/profile` | Đã đăng nhập |
| Hoạt động | `GET /api/v1/activities`, `GET /api/v1/activities/{id}` | Đã đăng nhập |
| Hoạt động (BTC) | `POST /api/v1/activities`, `PUT /api/v1/activities/{id}`, `PATCH /api/v1/activities/{id}/status` | `organizer` (đúng đơn vị) |
| Đăng ký | `POST /api/v1/activities/{activityId}/registrations`, `GET /api/v1/me/registrations`, `GET /api/v1/me/history` | `student` |
| Duyệt/Hủy | `GET /api/v1/activities/{activityId}/registrations`, `PATCH /api/v1/registrations/{registrationId}/status` | `student` (hủy đơn mình) / `organizer` (đơn vị mình) |
| Điểm danh QR | `POST/GET /api/v1/activities/{activityId}/attendance-sessions`, `POST /api/v1/attendance-sessions/{sessionId}/close` | `organizer` (đúng đơn vị) |
| Điểm danh QR | `POST /api/v1/attendance/check-in` | `student` (đã duyệt) |
| Thủ công | `PUT /api/v1/registrations/{registrationId}/attendance`, `GET .../attendance-history` | `organizer` (đúng đơn vị) |
| Chốt giờ | `POST /api/v1/activities/{activityId}/finalize` | `organizer` (đúng đơn vị) |
| Phản hồi | `POST/GET /api/v1/activities/{id}/feedbacks` | `student` (đã tham gia, đã chốt giờ) / `organizer` (đơn vị mình) |
| Thông báo | `GET /api/v1/me/notifications`, `GET .../unread-count`, `PATCH .../{id}/read`, `POST .../read-all` | Đã đăng nhập |
| Báo cáo & Xuất | `GET /api/v1/activities/{id}/report`, `GET /api/v1/reports/organization`, `GET /api/v1/activities/{id}/export` | `organizer` (đúng đơn vị) |
| Giấy xác nhận thử nghiệm | `POST /api/v1/registrations/{registrationId}/certificate`, `GET /api/v1/certificates/{certificateId}/file` | `student` chính chủ / `organizer` cùng đơn vị |

**Quy tắc nghiệp vụ thống nhất 09/12/2026:** Đơn `pending` không giữ chỗ và không đảm bảo được duyệt; chỉ đơn `approved` chiếm sức chứa. Khi số đơn `approved` đã đủ `capacity`, không nhận thêm đơn mới/đăng ký lại; BTC cũng không thể duyệt vượt sức chứa. Chỉ được chốt hoạt động khi `utcNow >= EndsAt`, không còn phiên QR đang mở hoặc đơn `pending`, đúng quyền và trạng thái hợp lệ.

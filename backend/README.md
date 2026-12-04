# Backend — Clean Architecture Monolith (.NET 11)

Phần backend được triển khai theo mô hình **Client–Server**, áp dụng **Clean Architecture 4 tầng** dạng **Nguyên khối (Monolith)** trên `.NET SDK 11.0.100` (`net11.0`) và **EF Core 11.0.0 / SQL Server**.

## Cấu trúc tầng

- `Domain/` (`Volunteer.Domain`): Thực thể (`Organization`, `User`, `RefreshToken`, `Activity`, `ActivityRegistration`, `AttendanceSession`, `AttendanceAuditLog`), enum trạng thái (`UserRole`, `ActivityStatus`, `RegistrationStatus`, `AttendanceStatus`), quy tắc miền; không phụ thuộc package ngoài.
- `Application/` (`Volunteer.Application`): Use case, DTO, validator, guard quyền sở hữu (`OwnershipGuard`) và interface trừu tượng (`IUserRepository`, `IRefreshTokenRepository`, `IActivityRepository`, `IRegistrationRepository`, `IAttendanceSessionRepository`, `IAttendanceAuditRepository`, `IActivityTransactionRunner`, `INotificationService`).
- `Infrastructure/` (`Volunteer.Infrastructure`): `ApplicationDbContext`, Fluent configurations, repository EF Core 11, khóa dòng giao dịch SQL Server (`WITH (UPDLOCK, ROWLOCK)`), băm mật khẩu, JWT Access (30 phút) / Refresh Token SHA-256 (2 ngày), và `DevDataSeeder` (chỉ chạy ở Development khi bật `SeedDevData`). Không commit thư mục `Migrations/` để giữ đầu mối migration cho Huy.
- `WebAPI/` (`Volunteer.WebAPI`): Host Monolith duy nhất phục vụ REST API `/api/v1/*`, chuẩn lỗi `ProblemDetails` kèm `traceId`, CORS, Rate Limiting cho auth, OpenAPI (`/openapi/v1.json` ở Development) và `/health`.
- `../tests/backend/Volunteer.Tests/`: Unit tests, HTTP integration tests (`WebApplicationFactory`) và End-to-End test trực tiếp trên SQL Server.

## Chạy và kiểm thử trên máy

Từ thư mục gốc repo:

```powershell
# Chạy API Development (dùng SDK 11.0.100 portable nếu đã cài ở ../runtime-dotnet)
./Start-Backend.ps1
```

Hoặc dùng `dotnet` trực tiếp trong `backend/`:

```powershell
cd backend
dotnet restore Volunteer.slnx
dotnet build Volunteer.slnx
dotnet test Volunteer.slnx
```

## Dữ liệu mẫu Development (`appsettings.Development.json`)

Khi `ASPNETCORE_ENVIRONMENT=Development` và `SeedDevData=true`, hệ thống tự tạo:
- Sinh viên: `sinhvien.mau@volunteer.local` / `Student@123` (`SV20260001`)
- Ban tổ chức 1 (Đội tình nguyện sinh viên): `btc.doitinhnguyen@volunteer.local` / `Organizer@123`
- Ban tổ chức 2 (Câu lạc bộ vì cộng đồng): `btc.congdong@volunteer.local` / `Organizer@123`
- 3 hoạt động mẫu để kiểm thử luồng đăng ký, duyệt, QR và chốt giờ.

## Danh sách API đã triển khai (Hậu — `member/hau-backend`)

| Nhóm | Method & Route | Quyền |
| --- | --- | --- |
| Auth | `POST /api/v1/auth/register` | Công khai (chỉ tạo `student`, trả `201`) |
| Auth | `POST /api/v1/auth/login`, `/refresh` | Công khai |
| Auth | `POST /api/v1/auth/logout`, `/change-password`, `GET /api/v1/auth/me` | Đã đăng nhập |
| Hồ sơ | `GET/PATCH /api/v1/me/profile` | Đã đăng nhập |
| Đăng ký | `POST /api/v1/activities/{activityId}/registrations` | `student` |
| Đăng ký | `GET /api/v1/me/registrations`, `GET /api/v1/me/history` | `student` |
| Duyệt/Hủy | `GET /api/v1/activities/{activityId}/registrations` | `organizer` (đúng đơn vị) |
| Duyệt/Hủy | `PATCH /api/v1/registrations/{registrationId}/status` | `student` (hủy đơn mình) / `organizer` (duyệt/từ chối đơn vị mình) |
| Điểm danh QR | `POST/GET /api/v1/activities/{activityId}/attendance-sessions` | `organizer` (đúng đơn vị) |
| Điểm danh QR | `POST /api/v1/attendance-sessions/{sessionId}/close` | `organizer` (đúng đơn vị) |
| Điểm danh QR | `POST /api/v1/attendance/check-in` | `student` (đã duyệt) |
| Thủ công | `PUT /api/v1/registrations/{registrationId}/attendance`, `GET .../attendance-history` | `organizer` (đúng đơn vị) |
| Chốt giờ | `POST /api/v1/activities/{activityId}/finalize` | `organizer` (đúng đơn vị) |

Điểm nối hợp đồng với Huy/Hiếu xem thêm tại [docs/BAN_GIAO_BACKEND.md](../docs/BAN_GIAO_BACKEND.md).

## Tài liệu bàn giao phần Nguyễn Trung Hậu

- Báo cáo kỹ thuật & hợp đồng API chi tiết (CNW): [docs/handover-hau/Hau_CNW_BaoCaoBackend_v01.md](../docs/handover-hau/Hau_CNW_BaoCaoBackend_v01.md)
- Bảng kỹ thuật & rủi ro phục vụ ghép hồ sơ (QLDA): [docs/handover-hau/Hau_QLDA_BangKyThuat_v01.md](../docs/handover-hau/Hau_QLDA_BangKyThuat_v01.md)

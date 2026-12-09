# Báo cáo Kỹ thuật & Bàn giao Backend — Nguyễn Trung Hậu (`member/hau-backend`)

- **Môn học:** Công nghệ Web (phần Backend trọng tâm, bảo mật & hợp đồng API)
- **Đề tài:** Website quản lý và đăng ký hoạt động tình nguyện của sinh viên — Nhóm 2
- **Kiến trúc:** Client–Server, Backend áp dụng **Clean Architecture 4 tầng** và triển khai dạng **Nguyên khối (Monolith)**
- **Công nghệ nền:** `.NET SDK 11.0.100` (`net11.0`), `ASP.NET Core 11.0.0`, `EF Core 11.0.0`, `SQL Server` (`MSI\MSSQLSERVER01` dev local), `JwtBearer 11.0.0`, `xUnit 2.9.3`

---

## 1. Kiến trúc hệ thống & Phân tầng mã nguồn

Toàn bộ Backend chạy trong **một tiến trình host duy nhất (`Volunteer.WebAPI`)**, giao tiếp qua HTTP/JSON (`/api/v1/*`) với Frontend Next.js và dùng chung `ApplicationDbContext` trên một CSDL SQL Server:

```mermaid
flowchart LR
    FE["Client (Next.js App Router)"] <-->|"REST JSON + Bearer JWT (/api/v1)"| API["Volunteer.WebAPI (Monolith Host)"]
    subgraph MONO["Clean Architecture Monolith"]
        direction TB
        API --> APP["Volunteer.Application (Use Cases, DTO, Guards, Interfaces)"]
        INF["Volunteer.Infrastructure (EF Core 11, SQL Server, JWT, Hasher, Seeder)"] --> APP
        APP --> DOM["Volunteer.Domain (Entities, Enums, Rules — 0 dependencies)"]
    end
    INF <--> DB[("SQL Server")]
```

| Tầng | Project | Trách nhiệm chính |
| :--- | :--- | :--- |
| **Domain** | `backend/Domain/Volunteer.Domain.csproj` | Thực thể (`Organization`, `User`, `RefreshToken`, `Activity`, `ActivityRegistration`, `AttendanceSession`, `AttendanceAuditLog`), enum trạng thái (`UserRole`, `ActivityStatus`, `RegistrationStatus`, `AttendanceStatus`), quy tắc miền bất biến. |
| **Application** | `backend/Application/Volunteer.Application.csproj` | Use cases (`AuthService`, `ProfileService`, `RegistrationService`, `AttendanceService`, `FinalizationService`), `OwnershipGuard`, validation đầu vào, hợp đồng repository & `INotificationService`. |
| **Infrastructure** | `backend/Infrastructure/Volunteer.Infrastructure.csproj` | `ApplicationDbContext`, Fluent configurations (unique index & chống multiple cascade paths), `ActivityTransactionRunner` (`WITH (UPDLOCK, ROWLOCK)`), PBKDF2 password hashing, JWT/Refresh SHA-256, `DevDataSeeder` (không giữ `Migrations/` để tránh xung đột với Huy). |
| **WebAPI** | `backend/WebAPI/Volunteer.WebAPI.csproj` | Composition Root (`Program.cs`), Controllers (`AuthController`, `ProfileController`, `RegistrationsController`, `AttendanceController`, `FinalizationController`), `ProblemDetails` + `GlobalExceptionHandler`, CORS, Rate Limiting, OpenAPI (Development) & `/health`. |

---

## 2. Bảng hợp đồng API & Request/Response (Bàn giao cho Hiếu & Huy)

Quy ước chung:
- **ID:** UUID chuỗi (`string`). **Thời gian:** ISO 8601 UTC/offset (`DateTimeOffset`).
- **Role wire:** `"student"` | `"organizer"`.
- **Lỗi chuẩn (`ProblemDetails`):** `{ "status": 4xx/5xx, "title": "...", "detail": "...", "traceId": "..." }` (không lộ stack trace hay token).

### 2.1. Xác thực & Hồ sơ cá nhân

| Method & Route | Quyền | Request mẫu | Response / Mã trạng thái |
| :--- | :--- | :--- | :--- |
| `POST /api/v1/auth/register` | Công khai (`student`) | `{ "fullName": "...", "studentCode": "SV20261001", "email": "...", "password": "..." }` | `201 Created`: `{ id, fullName, email, studentCode, role: "student" }` (không cấp token ngay); `400` sai định dạng; `409` trùng email/MSSV |
| `POST /api/v1/auth/login` | Công khai | `{ "email": "...", "password": "..." }` | `200 OK`: `{ accessToken, refreshToken, expiresAt }`; `401` sai thông tin |
| `POST /api/v1/auth/refresh` | Công khai | `{ "refreshToken": "..." }` | `200 OK`: `{ accessToken, refreshToken, expiresAt }`; `401` hết hạn/thu hồi/reuse |
| `POST /api/v1/auth/logout` | Đã đăng nhập | `{ "refreshToken": "..." }` | `204 No Content`; `403` nếu thu hồi token của người khác |
| `POST /api/v1/auth/change-password` | Đã đăng nhập | `{ "currentPassword": "...", "newPassword": "..." }` | `204 No Content` (thu hồi toàn bộ refresh token cũ); `400` mật khẩu cũ sai |
| `GET /api/v1/auth/me` | Đã đăng nhập | — | `200 OK`: `{ id, fullName, role, organizationId, organizationName }` |
| `GET /api/v1/me/profile` | Đã đăng nhập | — | `200 OK`: `{ id, fullName, email, role, studentCode, className, faculty, phoneNumber, organizationId, organizationName }` |
| `PATCH /api/v1/me/profile` | Đã đăng nhập | `{ "fullName": "...", "className": "...", "faculty": "...", "phoneNumber": "..." }` | `200 OK` hồ sơ mới (chặn đổi `role`, `studentCode`, `email`, `organizationId`) |

### 2.2. Đăng ký, Duyệt, Điểm danh QR & Chốt giờ

| Method & Route | Quyền | Request mẫu | Response / Mã trạng thái |
| :--- | :--- | :--- | :--- |
| `POST /api/v1/activities/{activityId}/registrations` | `student` | — | `201 Created`: `RegistrationResponse` (`status: "pending"`); `409` trùng/đã bị từ chối/quá hạn/số đơn `approved` đã đủ sức chứa |
| `GET /api/v1/me/registrations` | `student` | — | `200 OK`: Danh sách đơn đăng ký của sinh viên hiện tại |
| `GET /api/v1/me/history` | `student` | — | `200 OK`: `{ totalConfirmedHours, completedActivitiesCount, items }` |
| `GET /api/v1/activities/{activityId}/registrations` | `organizer` (đúng đơn vị) | — | `200 OK`: Danh sách đơn của hoạt động; `403` đơn vị khác |
| `PATCH /api/v1/registrations/{registrationId}/status` | `student` / `organizer` | `{ "status": "cancelled" \| "approved" \| "rejected", "reason": "..." }` | `200 OK`: `RegistrationResponse`; `400` từ chối thiếu lý do; `403` sai chủ/sai đơn vị; `409` quá hạn hủy hoặc hết chỗ duyệt |
| `POST /api/v1/activities/{activityId}/attendance-sessions` | `organizer` (đúng đơn vị) | `{ "durationMinutes": 15 }` (tùy chọn, 1–240) | `201 Created`: `{ sessionId, activityId, qrToken, openedAt, expiresAt, isOpen: true }` |
| `GET /api/v1/activities/{activityId}/attendance-sessions` | `organizer` (đúng đơn vị) | — | `200 OK`: Danh sách phiên QR của hoạt động |
| `POST /api/v1/attendance-sessions/{sessionId}/close` | `organizer` (đúng đơn vị) | — | `200 OK`: `{ sessionId, activityId, openedAt, expiresAt, closedAt, isOpen: false }` |
| `POST /api/v1/attendance/check-in` | `student` (đã duyệt) | `{ "activityId": "...", "qrToken": "..." }` | `200 OK`: `{ registrationId, activityId, attendanceStatus: "present", checkedInAt, alreadyCheckedIn, message }`; `400` sai hoạt động; `403` chưa duyệt; `409` hết hạn/đã đóng |
| `PUT /api/v1/registrations/{registrationId}/attendance` | `organizer` (đúng đơn vị) | `{ "status": "present" \| "absent", "reason": "..." }` | `200 OK`: `RegistrationResponse`; `400` thiếu lý do; `409` hoạt động đã chốt |
| `GET /api/v1/registrations/{registrationId}/attendance-history` | `organizer` (đúng đơn vị) | — | `200 OK`: Lịch sử `AttendanceAuditLog` (`previousStatus`, `newStatus`, `reason`, `changedByUserId`, `changedAt`) |
| `POST /api/v1/activities/{activityId}/finalize` | `organizer` (đúng đơn vị) | `{ "studentHours": [{ "registrationId": "...", "hours": 4.5 }] }` (tùy chọn) | `200 OK`: `{ activityId, status: "completed", finalizedAt, totalApproved, presentCount, absentCount, totalRecordedHours }`; `409` chưa kết thúc/còn QR mở/còn pending/chốt lặp |

---

## 3. Luồng nghiệp vụ & Bảo mật trọng tâm

### 3.1. Xác thực, Token Rotation & Bảo vệ quyền sở hữu
1. Mật khẩu được băm bằng `PasswordHasher<User>` (PBKDF2).
2. `Login` phát hành **Access Token JWT (30 phút)** chứa claim `sub`, `jti`, `role`, và `organization_id` (đối với Ban tổ chức), kết hợp **Refresh Token (2 ngày)** lưu dưới dạng mã băm **SHA-256** kèm `FamilyId`.
3. Mỗi lần gọi `/refresh`, token cũ bị đánh dấu `RevokedAt` và trỏ `ReplacedByTokenHash` sang token mới. Nếu phát hiện dùng lại một Refresh Token đã từng xoay vòng (`IsRevoked == true`), hệ thống **thu hồi toàn bộ chuỗi token có cùng `FamilyId`**.
4. Khi gọi `/change-password`, toàn bộ Refresh Token còn hiệu lực của tài khoản bị thu hồi ngay lập tức.
5. `JwtOptions` được kiểm tra bằng `ValidateOnStart()` — môi trường `Production` thiếu `Jwt:SigningKey` (>= 32 byte) sẽ từ chối khởi động (`fail closed`).
6. Mọi thao tác của Ban tổ chức đều kiểm tra qua `OwnershipGuard.EnsureOrganizerOwnsResource(currentUser, activity.OrganizationId)` bằng claim `organization_id` từ JWT đã xác minh, không tin dữ liệu client gửi.

### 3.2. Sơ đồ trạng thái Đăng ký hoạt động

> Quy tắc nhóm thống nhất ngày **09/12/2026**: đơn `pending` không giữ chỗ và không đảm bảo được duyệt; chỉ đơn `approved` chiếm sức chứa. Hoạt động chỉ được chốt từ thời điểm `EndsAt` trở đi. Các thống kê kiểm thử lịch sử ở mục 4 thuộc bản cũ, không dùng làm bằng chứng kiểm chứng quy tắc mới. Bản hiện tại: 61/61 test backend không dùng SQL Server và 66/66 test frontend đạt; 3/3 test SQL Server chạy riêng trên `DESKTOP-8KFE6PU\SQLEXPRESS` đạt (ba DB thử GUID riêng đã được tạo rồi xóa theo log, không dùng `VolunteerDb`). Ngày 09/12/2026 Hiếu chạy audit trong PowerShell bên ngoài Antigravity (`dotnet package list --project .\Volunteer.slnx --vulnerable --include-transitive --no-restore`): cả 5 dự án không có package với lỗ hổng đã biết theo các nguồn hiện tại (kể cả phụ thuộc gián tiếp). Phiên công cụ của trợ lý vẫn lỗi chứng chỉ `PartialChain`/`NU1900`; đây không phải kết quả audit của Hiếu.

```mermaid
stateDiagram-v2
    [*] --> Pending: SV đăng ký (còn hạn & Approved < Capacity)
    Pending --> Cancelled: SV tự hủy (trước registrationDeadline)
    Pending --> Approved: BTC cùng đơn vị duyệt (Approved < Capacity)
    Pending --> Rejected: BTC cùng đơn vị từ chối (bắt buộc nhập lý do)
    Approved --> Cancelled: SV tự hủy (trước registrationDeadline, trả 1 chỗ)
    Cancelled --> Pending: SV đăng ký lại (còn mở & còn hạn & Approved < Capacity)
    Rejected --> [*]: Khóa đăng ký lại hoạt động này
```

### 3.3. Kiểm soát đồng thời (Concurrency) & Khóa giao dịch
- Mọi thao tác làm thay đổi sức chứa, trạng thái đơn, điểm danh và chốt hoạt động (`RegisterAsync`, `UpdateStatusAsync`, `OpenSessionAsync`, `CloseSessionAsync`, `CheckInByQrAsync`, `SetManualAttendanceAsync`, `FinalizeActivityAsync`) đều đi qua `IActivityTransactionRunner.ExecuteWithActivityLockAsync(activityId, ...)`.
- Trên **SQL Server**, `ActivityRepository.GetByIdForUpdateAsync` mở giao dịch `ReadCommitted` kèm gợi ý khóa **`WITH (UPDLOCK, ROWLOCK)`** trên bản ghi `Activities`. Hai đơn `pending` cùng hoạt động có thể được tiếp nhận dù chỉ còn một chỗ; khi **duyệt** tranh chỗ cuối, yêu cầu thứ hai đọc lại số đơn `approved` và nhận `409 Conflict` nếu đã đủ sức chứa.
- Bảng `ActivityRegistrations` có **unique index `(ActivityId, StudentId)`** đảm bảo một sinh viên không thể có hai bản ghi trùng ở tầng CSDL.

### 3.4. Quy trình Phiên QR, Điểm danh thủ công & Chốt giờ (`Finalize`)
1. **Mở phiên QR:** Sinh mã ngẫu nhiên CSPRNG (`Base64Url`), lưu `TokenHash` SHA-256 vào `AttendanceSessions` với hạn mặc định `15` phút (`1–240` phút), tự động đóng các phiên cũ chưa đóng của cùng hoạt động.
2. **Quét QR (`check-in`):** Chỉ chấp nhận sinh viên có đơn `approved`, đúng `activityId`, phiên đang mở và chưa hết hạn. Nếu đã `present` trước đó trong phiên hợp lệ, API trả **`200 OK` (idempotent)** với `alreadyCheckedIn: true` và giữ nguyên `checkedInAt` ban đầu.
3. **Điểm danh thủ công:** Chỉ thực hiện trước khi hoạt động chốt (`status != completed`), bắt buộc nhập lý do (`3–500` ký tự) và ghi vết `AttendanceAuditLogs`.
4. **Chốt toàn hoạt động (`finalize`):** Chặn nếu `utcNow < activity.EndsAt`, còn phiên QR đang mở, còn đơn `pending`, hoặc đã chốt trước đó. Sau khi hợp lệ, sinh viên `present` nhận `expectedHours` (hoặc số giờ điều chỉnh hợp lệ), sinh viên chưa điểm danh chuyển `absent` (`0` giờ), gọi `INotificationService.SendBatchAsync(...)` báo nhóm sinh viên và khóa hoạt động sang `completed`.

---

## 4. Hướng dẫn chạy & Kết quả kiểm thử thật

### 4.1. Lệnh chạy và kiểm thử
```powershell
# Chạy API Development (tự nhận .NET SDK 11.0.100 portable ở ../runtime-dotnet nếu có)
./Start-Backend.ps1

# Hoặc chạy kiểm thử bằng dotnet CLI
cd backend
dotnet restore Volunteer.slnx
dotnet test Volunteer.slnx --verbosity normal
```

### 4.2. Bảng kết quả kiểm thử đã chạy sau bản sửa cuối (`dotnet test Volunteer.slnx`)

| Nhóm kiểm thử | Tệp test | Số ca đạt | Phạm vi đã xác minh thực tế |
| :--- | :--- | :---: | :--- |
| **Unit Tests** | `AuthAndOwnershipUnitTests.cs` | 5 / 5 | `OwnershipGuard` (unauth/student/khác đơn vị/đúng đơn vị) & `JwtTokenService` (30p/2 ngày). |
| **Auth & Profile (HTTP)** | `AuthAndProfileIntegrationTests.cs` | 8 / 8 | `register` (`201`, trùng `409`, validation `400`), `login` (`401` + `traceId`), `me`, `refresh` rotation & reuse revocation, `logout` (`204`/`403`), `change-password` (thu hồi token cũ), `GET/PATCH /me/profile` (chống leo thang `role`). |
| **Đăng ký & Đồng thời** | `RegistrationWorkflowIntegrationTests.cs` | 5 / 5 | Đăng ký/hủy/đăng ký lại/từ chối chặn đăng ký lại, hủy đơn `approved` trước/sau hạn, phân quyền 2 đơn vị (`403`), tranh chấp đồng thời chỗ cuối khi đăng ký & khi duyệt (mô tả kết quả lịch sử trước quyết định 09/12/2026). |
| **QR & Chốt giờ** | `AttendanceAndFinalizationIntegrationTests.cs` | 3 / 3 | Tự đóng phiên QR cũ, quét lặp idempotent (`200`), sai hoạt động (`400`), chưa duyệt (`403`), hết hạn (`409`), điểm danh thủ công + audit log, chốt giờ & chặn chốt lặp (`409`), kiểm tra `/me/history`. |
| **Fail-closed & Biên** | `ProductionFailClosedAndEdgeCaseTests.cs` | 4 / 4 | Production thiếu `Jwt:SigningKey` lỗi khi start, Production tắt OpenAPI & không seed Dev, SV bấm đúp đăng ký đồng thời, điều chỉnh giờ riêng & chặn trùng ID. |
| **SQL Server thật** | `SqlServerIntegrationTests.cs` | 1 / 1 | Chạy trọn luồng Đợt 1 + Đợt 2 qua `MSI\MSSQLSERVER01` (`EnsureCreated`, `WITH (UPDLOCK, ROWLOCK)`, seed, register, login, đăng ký, duyệt, QR, chốt giờ, lịch sử). |
| **Tổng cộng** | **Toàn bộ `Volunteer.Tests`** | **26 / 26** | **0 Warning, 0 Error** (kèm kiểm tra chạy thật `Start-Backend.ps1` trên `VolunteerDb` tạo đủ `7` bảng). |

# Tài liệu bàn giao & Hướng dẫn phối hợp cho các thành viên tiếp theo

> [!IMPORTANT]
> **Cập nhật phiên bản hợp nhất mới nhất (06/12/2026 — nhánh `integration/backend-hieu`):**
> Phần nội dung bên dưới là ghi chú lịch sử từ giai đoạn khởi tạo của nhánh `member/huy-database-api`. Kể từ sau hợp nhất Hậu–Huy–Hiếu trên `integration/backend-hieu`, nhóm thống nhất dùng:
> - **1 `ApplicationDbContext` duy nhất** (9 bảng, bỏ `AttendanceRecords` và `ApprovedCount`).
> - **`PagedResult<T>`** trả trường tổng `totalCount` (khớp `frontend/src/types/domain.ts`).
> - **Local `dotnet-ef 11.0.0`** tại `dotnet-tools.json` (`dotnet tool restore`) và Initial Migration tại `backend/Infrastructure/Persistence/Migrations/20261206021920_InitialCreate.cs`.
> - **Xuất Excel 3 sheet** (`TongQuan`, `DanhSachSinhVien`, `ThongKeKhoa`).
> - Xem báo cáo kỹ thuật và hướng dẫn chạy/test chi tiết mới nhất tại [Hau_BaoCao_Migration_Excel3Sheet_QR_v02.md](handover-hau/Hau_BaoCao_Migration_Excel3Sheet_QR_v02.md) và [TIEN_DO_DU_AN.md](TIEN_DO_DU_AN.md).

Tài liệu này tổng hợp toàn bộ phần nền CSDL, Backend API, Dịch vụ dùng chung và Hạ tầng do **Nguyễn Minh Huy** thực hiện trên nhánh `member/huy-database-api`, giúp **Hậu**, **Hiếu**, **Thịnh** và **Hân** lấy code về ghép nối mà không bị xung đột hay lệch quy ước.

---

## 1. Cách lấy phần code này về nhánh của bạn

```powershell
# 1. Đảm bảo đang ở thư mục gốc của repo và đã cất/commit việc đang làm dở
git fetch origin

# 2. Chuyển sang nhánh cá nhân của bạn (ví dụ member/hau-backend)
git switch member/hau-backend

# 3. Nếu nhánh member/huy-database-api đã được merge vào main:
git merge origin/main
# Hoặc nếu muốn lấy trực tiếp từ nhánh của Huy để làm song song ngay:
git merge origin/member/huy-database-api
```

> **Lưu ý bắt buộc về môi trường:**
> - [global.json](../global.json) khóa cứng `.NET SDK 11.0.100` và toàn bộ `.csproj` dùng `net11.0` + `EF Core 11.0.0`. **Tuyệt đối không hạ version trong `global.json` hay `.csproj` về `.NET 10/9`.**
> - Không commit file `.env`, `.env.local`, mật khẩu SQL hay khóa JWT lên Git (chỉ giữ `.env.example`).

---

## 2. Tổng quan những gì đã có sẵn trong nhánh `member/huy-database-api`

1. **Solution & Kiến trúc 4 tầng (`Volunteer.slnx`):**
   - `Volunteer.Domain` (`backend/Domain`): Đầy đủ 9 entity (`Organization`, `User`, `RefreshToken`, `Activity`, `ActivityRegistration`, `AttendanceSession`, `AttendanceRecord`, `Notification`, `ActivityFeedback`), 4 enum trạng thái tiếng Việt (`UserRole`, `ActivityStatus`, `RegistrationStatus`, `NotificationType`) và `TextSearchHelper` chuẩn hóa tiếng Việt không dấu.
   - `Volunteer.Application` (`backend/Application`): `PagedResult<T>`, bộ ngoại lệ chuẩn (`ValidationAppException` 400, `ForbiddenAppException` 403, `NotFoundAppException` 404, `ConflictAppException` 409), `CurrentUserContext`, các interface `IActivityQueryService`, `INotificationService`, `IFeedbackService`, `IReportQueryService`.
   - `Volunteer.Infrastructure` (`backend/Infrastructure`): `VolunteerDbContext`, cấu hình Fluent API (khóa ngoại `Restrict` chống vòng lặp cascade SQL Server, unique index chống trùng đăng ký/điểm danh/phản hồi, chỉ mục tìm/lọc hoạt động), dữ liệu mẫu `VolunteerDbSeeder`, và các class thực thi service.
   - `Volunteer.WebAPI` (`backend/WebAPI`): Xác thực JWT Bearer, `GlobalExceptionHandler` trả lỗi chuẩn RFC 7807 `ProblemDetails` (`{ title, detail, status, traceId }`), Healthcheck (`/health/live`, `/health/ready`, `/health`), và các controller:
     - `GET /api/v1/activities` & `GET /api/v1/activities/{id}`
     - `POST /api/v1/activities/{id}/feedbacks` & `GET /api/v1/activities/{id}/feedbacks`
     - `GET /api/v1/activities/{id}/report` & `GET /api/v1/reports/organization`
2. **Hạ tầng & Kiểm thử:**
   - `backend/Dockerfile` đa giai đoạn, `docker-compose.yml` (SQL Server 2025 lưu bền qua volume `volunteer_sqlserver_2025_data`), `.github/workflows/backend.yml` (CI restore/build/test có cache NuGet).
   - Bộ test xUnit tại `tests/backend/Volunteer.Tests` (`ActivitiesApiTests`, `NotificationServiceTests`, `FeedbacksAndReportsApiTests`, `HealthCheckTests`).
   - Từ điển dữ liệu tại [docs/TU_DIEN_DU_LIEU.md](TU_DIEN_DU_LIEU.md) và hướng dẫn Cloud tại [docs/TRIEN_KHAI_AZURE_VA_NGHIEM_THU.md](TRIEN_KHAI_AZURE_VA_NGHIEM_THU.md).

---

## 3. Hướng dẫn chi tiết cho từng thành viên

### 3.1. Dành cho Hậu (`member/hau-backend` — Auth/JWT, Đăng ký/Duyệt, Điểm danh QR, Chốt giờ)

Để đồng bộ 100% với CSDL, middleware và báo cáo thống kê đã dựng, Hậu bám theo 5 quy ước sau:

1. **Dùng chung `VolunteerDbContext` và Entities hiện có:**
   - Không tạo `DbContext` thứ hai. Tiêm trực tiếp `VolunteerDbContext` (hoặc tạo interface repository/service trong `Volunteer.Application` rồi cài ở `Volunteer.Infrastructure` và đăng ký vào [DependencyInjection.cs](../backend/Infrastructure/DependencyInjection.cs)).
   - Khi cần thêm cột/bảng mới, báo Huy để tạo migration thống nhất tránh đụng độ snapshot EF Core.
2. **Định dạng mật khẩu & Claims trong JWT Access Token:**
   - Dữ liệu seed trong [VolunteerDbSeeder.cs](../backend/Infrastructure/Persistence/Seed/VolunteerDbSeeder.cs) đang băm mật khẩu theo chuẩn `PBKDF2-SHA256$100000$<base64Salt>$<base64Hash>` (`HashPasswordPbkdf2`). Hãy viết hàm verify cùng định dạng này để đăng nhập được ngay bằng các tài khoản mẫu (`btc.dtn@uni.edu.vn`, `btc.clb@uni.edu.vn` / `Btc@123456`; `sv.an@student.uni.edu.vn` / `Sv@123456`).
   - Khi phát hành JWT Access Token, gắn đúng các claim mà [ClaimsPrincipalExtensions.cs](../backend/WebAPI/Infrastructure/ClaimsPrincipalExtensions.cs) và [Program.cs](../backend/WebAPI/Program.cs) đang đọc:
     - `sub`: `user.Id.ToString()`
     - `role`: `user.Role.ToWireValue()` (`"student"` hoặc `"organizer"`)
     - `organizationId`: `user.OrganizationId.Value.ToString()` *(bắt buộc có khi `role == "organizer"`)*
3. **Dùng chung bộ Exception để trả `ProblemDetails` tự động:**
   - Không cần tự bắt `try/catch` trong Controller. Chỉ cần ném `ValidationAppException` (400), `ForbiddenAppException` (403), `NotFoundAppException` (404), hoặc `ConflictAppException` (409) — `GlobalExceptionHandler` sẽ tự gói thành JSON `ProblemDetails` kèm `traceId`.
4. **Điểm nối bắt buộc khi Duyệt đăng ký & Chốt giờ:**
   - **Khi duyệt / từ chối đăng ký (`PATCH /api/v1/registrations/{id}/status`):**
     - Kiểm tra `activity.OrganizationId == currentUser.OrganizationId`.
     - Cập nhật đồng thời `Activity.ApprovedCount` trong cùng transaction khi chuyển trạng thái sang/từ `RegistrationStatus.Approved`.
     - Tiêm `INotificationService` và gọi:
       ```csharp
       await notificationService.NotifyRegistrationReviewedAsync(
           registration.StudentId,
           activity.Id,
           activity.Title,
           isApproved: newStatus == RegistrationStatus.Approved,
           reviewNote: request.ReviewNote,
           cancellationToken);
       ```
   - **Khi chốt kết quả toàn hoạt động (`POST /api/v1/activities/{id}/finalize`):**
     - Cập nhật `activity.Status = ActivityStatus.Completed` và `activity.FinalizedAt = timeProvider.GetUtcNow()` *(bắt buộc có cả hai trường này thì hệ thống Phản hồi & Thống kê mới ghi nhận hoạt động đã chốt giờ)*.
     - Cập nhật `registration.IsCompleted` và `registration.AwardedHours` cho từng sinh viên được duyệt dựa trên `AttendanceRecords`.
     - Gọi `await notificationService.NotifyActivityFinalizedAsync(activity.Id, activity.Title, studentResults, cancellationToken)` để phát thông báo kết quả giờ cho toàn bộ sinh viên.

---

### 3.2. Dành cho Hiếu (`member/hieu-frontend` — Next.js UI, BFF & Hồ sơ cá nhân)

1. **Các API đã sẵn sàng để nối thay `src/data/mock.ts`:**
   - `GET /api/v1/activities?page=1&pageSize=12&search=&category=&status=&mineOnly=`
   - `GET /api/v1/activities/{id}`
   - `POST /api/v1/activities/{id}/feedbacks` (body `{ rating, comment }`) & `GET /api/v1/activities/{id}/feedbacks`
   - `GET /api/v1/activities/{id}/report` & `GET /api/v1/reports/organization`
2. **Hai lưu ý quan trọng khi nối DTO TypeScript (`frontend/src/types/domain.ts`):**
   - `PagedResult<T>` từ backend hiện trả `{ items, page, pageSize, total }` (trường tổng tên là `total`; cần thống nhất giữ `total` hoặc đổi sang `totalCount` ở một bên trước khi nối).
   - Ở trang Quản lý hoạt động của BTC (`/ban-to-chuc/hoat-dong`), truyền thêm `?mineOnly=true` khi gọi `GET /api/v1/activities` để chỉ lấy danh sách hoạt động thuộc đơn vị của BTC đó (bao gồm cả `draft` và `cancelled`).
3. **Chạy Backend nhanh bằng Docker để test tích hợp Frontend:**
   - Sao chép `.env.example` thành `.env`, điền mật khẩu SQL và khóa JWT, chạy `docker compose up -d --build`.
   - Trỏ `DOTNET_API_URL=http://localhost:5080` trong `frontend/.env.local`.

---

### 3.3. Dành cho Thịnh (`member/thinh-tests` — Kiểm thử, Đối chiếu dữ liệu & Minh chứng)

1. **Mở rộng test tự động:**
   - Tham khảo mẫu `TestWebAppFactory` tại [TestWebAppFactory.cs](../tests/backend/Volunteer.Tests/TestWebAppFactory.cs) — hàm `TestWebAppFactory.CreateJwtToken(userId, role, organizationId)` giúp tạo nhanh token hợp lệ cho mọi bài test phân quyền / IDOR mà không phụ thuộc DB ngoài.
   - Không sửa ID cố định của các bản ghi seed trong `VolunteerDbSeeder.cs` để tránh làm gãy các bài test hiện hữu.
2. **Các kịch bản cần ưu tiên kiểm chứng khi Hậu & Hiếu ghép xong:**
   - Sinh viên chưa đăng nhập gọi bất kỳ API `/api/v1/*` → bắt buộc `401`.
   - BTC đơn vị 1 (`OrganizerDtnId`) thao tác duyệt / xem báo cáo / xem phản hồi trên hoạt động của đơn vị 2 (`OrganizerClbId`) → bắt buộc `403`.
   - Đăng ký trùng, điểm danh QR lặp, gửi phản hồi lặp → bắt buộc `409` và số dòng trong DB không tăng thêm.
   - Thực hiện nghiệm thu hạ tầng theo đúng từng ô tích trong [docs/TRIEN_KHAI_AZURE_VA_NGHIEM_THU.md](TRIEN_KHAI_AZURE_VA_NGHIEM_THU.md) (Mốc **N4** và **N9**).

---

### 3.4. Dành cho Hân (`member/han-ui` — Giao diện, CSS Responsive & Khảo sát UX)

1. **Các trạng thái hiển thị mới cần style đồng bộ trên UI BTC:**
   - Ngoài 3 trạng thái công bố của sinh viên (`open`, `closed`, `completed`), API chi tiết & quản lý của BTC có thêm 2 trạng thái nội bộ: `draft` (*Bản nháp*) và `cancelled` (*Đã hủy*). Cần bổ sung badge màu sắc phân biệt rõ cho 2 trạng thái này.
2. **Kiểm tra hiển thị dữ liệu tiếng Việt dài & trạng thái rỗng:**
   - Kiểm thử bảng thống kê (`bao-cao`), danh sách phản hồi (`phan-hoi`) và thẻ hoạt động ở khung nhìn mobile `320×820` và desktop `1440×1000` khi dữ liệu trả về `items: [], total: 0` hoặc tiêu đề/nhận xét tiếng Việt dài có dấu.

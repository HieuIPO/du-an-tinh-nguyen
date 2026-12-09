# Bảng Kỹ Thuật & Đóng Góp Hồ Sơ QLDA — Nguyễn Trung Hậu (`member/hau-backend`)

- **Môn học:** Quản lý dự án phần mềm (đầu vào kỹ thuật cho Huy lập kế hoạch/ước lượng và Hiếu ghép hồ sơ chính)
- **Phạm vi người thực hiện:** Backend trọng tâm, nghiệp vụ cốt lõi và bảo mật trên nhánh `member/hau-backend`

---

## 1. Quy tắc kỹ thuật Backend phần Hậu

1. **Kiến trúc & Ràng buộc nền tảng:**
   - Client–Server tách bạch Frontend Next.js (`frontend/`) và Backend `.NET 11.0.100` (`backend/`).
   - Clean Architecture 4 tầng (`Domain` ← `Application` ← `Infrastructure` & `WebAPI`), triển khai **Monolith** trong duy nhất host `Volunteer.WebAPI`.
   - Khóa chính `Guid` (ánh xạ `string` trên JSON), ngày giờ ISO 8601 UTC (`DateTimeOffset`), mã lỗi chuẩn `ProblemDetails` kèm `traceId`.
2. **Quy tắc Bảo mật & Phân quyền:**
   - Chỉ có hai vai trò `student` và `organizer`; đăng ký công khai chỉ tạo `student` (`201 Created`), tài khoản BTC do hệ thống cấp qua DB/seed gắn chặt `organization_id`.
   - JWT Access Token (30 phút) + Refresh Token (2 ngày) lưu mã băm SHA-256, xoay vòng theo `FamilyId`, phát hiện dùng lại token cũ tự động thu hồi toàn bộ chuỗi; đổi mật khẩu thu hồi mọi Refresh Token đang hoạt động.
   - Mọi endpoint Ban tổ chức bắt buộc kiểm tra `organization_id` từ JWT claim qua `OwnershipGuard` (chống IDOR giữa các đơn vị).
3. **Quy tắc Nghiệp vụ & Đồng thời:**
   - Quy tắc nhóm thống nhất ngày 09/12/2026: đơn `pending` không giữ chỗ; chỉ `Approved < Capacity` mới nhận thêm đơn đăng ký/đăng ký lại. Duyệt đơn chỉ khi số `approved` còn dưới sức chứa; khóa mức dòng `Activities` (`WITH (UPDLOCK, ROWLOCK)` trên SQL Server) bảo vệ bước duyệt chỗ cuối.
   - Hủy đăng ký (`pending`/`approved`) chỉ hợp lệ trước `registrationDeadline`; tự hủy được đăng ký lại, bị từ chối (bắt buộc nhập lý do) không được đăng ký lại.
   - Mở phiên QR mới tự động đóng phiên cũ; SV đã duyệt quét đúng hoạt động khi phiên còn hạn (quét lặp trả `200 OK` idempotent); điểm danh thủ công chỉ trước khi chốt hoạt động và bắt buộc lưu `AttendanceAuditLogs`.
   - Quy tắc nhóm thống nhất ngày 09/12/2026: chỉ chốt hoạt động sau khi đã kết thúc (`utcNow >= EndsAt`), mọi phiên QR đã đóng, không còn đơn `pending` và chưa từng chốt; vẫn kiểm tra quyền và trạng thái hợp lệ.

---

## 2. Ma trận phụ thuộc với các thành viên khác

| Hướng phụ thuộc | Thành viên liên quan | Điểm giao nhận kỹ thuật | Cách xử lý trên nhánh `member/hau-backend` |
| :--- | :--- | :--- | :--- |
| **Hậu → Huy** | Nguyễn Minh Huy | Schema DB & Migration chính | Hậu không commit `Migrations/`, chỉ giữ Entity/Fluent Config + `EnsureCreated` ở Dev để Huy hợp nhất và tạo Migration chính thức mà không xung đột lịch sử EF. |
| **Huy → Hậu** | Nguyễn Minh Huy | Dịch vụ Thông báo & Dữ liệu Hoạt động | Hậu định nghĩa sẵn `INotificationService` và gọi sau khi duyệt/từ chối/chốt giờ (hiện dùng `NoOpNotificationService` in-process trong Monolith, sẵn sàng thay bằng cài đặt ghi bảng `Notifications` của Huy). |
| **Hậu ↔ Hiếu** | Huỳnh Minh Hiếu | Hợp đồng API `/api/v1/*` & `GET/PATCH /me/profile` | Giữ đúng DTO/wire enum (`student`/`organizer`, `open`/`closed`/`completed`, `ProblemDetails`); Hậu cài sẵn `ProfileController` đồng bộ với bảng `Users` để Hiếu nối BFF/UI. |
| **Hậu ↔ Thịnh** | Nguyễn Trường Thịnh | Kiểm thử & dữ liệu thử | Hậu tự bảo đảm `26/26` unit/integration tests cho luồng Auth, đồng thời, QR và chốt giờ. |

---

## 3. Hai rủi ro kỹ thuật / QR trọng tâm & Biện pháp ứng phó

| STT | Mô tả rủi ro (Nguyên nhân → Sự kiện → Hậu quả) | P / I | Biện pháp đã triển khai trong code & Hướng vận hành |
| :---: | :--- | :---: | :--- |
| **R1** | **Tranh chấp đồng thời khi đăng ký hoặc duyệt chỗ cuối (`Race Condition`):** Hai yêu cầu duyệt đồng thời đọc cùng số chỗ trống rồi cùng phê duyệt, dẫn đến số đơn `approved` vượt sức chứa hoạt động. | Trung bình / Cao | Đã cài đặt `ActivityTransactionRunner` với giao dịch SQL Server kèm khóa mức dòng `WITH (UPDLOCK, ROWLOCK)` trên bản ghi `Activities` và unique index `(ActivityId, StudentId)` trên `ActivityRegistrations`. Đã kiểm chứng đồng thời: hai đơn `pending` có thể cùng được tiếp nhận khi chỉ còn một chỗ, nhưng duyệt đồng thời chỉ một đơn thành công (`ConcurrentRegistrationsForLastSlot`, `ConcurrentApprovalsForLastSlot`, `SameStudentDoubleClick`). |
| **R2** | **Rủi ro gian lận / xung đột khi điểm danh QR và chốt giờ (`QR Spoofing / Expiry / Finalize Race`):** Sinh viên gửi mã QR của hoạt động khác, quét mã đã hết hạn, quét lặp nhiều lần gây sai giờ hoặc quét đúng lúc BTC đang đóng phiên/chốt hoạt động. | Trung bình / Cao | Lưu `TokenHash` SHA-256 thay vì raw token trong DB; đối chiếu chặt `session.ActivityId == request.ActivityId`, trạng thái phiên mở & `ExpiresAt`, và trạng thái `Approved` của SV; xử lý quét lặp idempotent (`200 OK`, giữ `CheckedInAt` đầu tiên); khóa chung theo `ActivityId` cho cả `CheckInByQr`, `CloseSession` và `Finalize`. |

---

## 4. Theo dõi công việc & Nhật ký thực hiện (Dữ liệu thật)

> Các số liệu kiểm thử lịch sử của nhánh `member/hau-backend` bên dưới không phải kết quả kiểm chứng quy tắc mới ngày 09/12/2026. Bản hiện tại: 61/61 ca backend không dùng SQL Server, 66/66 ca frontend và 3/3 ca SQL Server chạy riêng trên `DESKTOP-8KFE6PU\SQLEXPRESS` đạt; log xác nhận tạo/xóa ba DB thử GUID riêng. Ngày 09/12/2026 Hiếu chạy audit trong PowerShell ngoài Antigravity với `--vulnerable --include-transitive --no-restore`: cả 5 dự án không có package với lỗ hổng đã biết theo các nguồn hiện tại. Riêng phiên công cụ trợ lý vẫn báo `PartialChain`/`NU1900`, chưa sửa được đường kết nối của phiên đó.

> [!NOTE]
> Bảng dưới đây ghi nhận các gói việc đã hoàn thành thực tế trên nhánh `member/hau-backend` (kèm mốc kiểm chứng). **Số giờ công sức thực tế** ngoài phiên làm việc được để trống `[Hậu điền giờ thực tế]` để bảo đảm số liệu báo cáo QLDA hoàn toàn trung thực theo quy ước nhóm.

| Đợt | Gói công việc của Hậu | Trạng thái & Đầu ra thực tế | Công sức thực tế |
| :---: | :--- | :--- | :--- |
| **Đợt 1** | Chuẩn bị `.NET SDK 11.0.100` portable, khởi tạo Clean Architecture Monolith (`Domain`, `Application`, `Infrastructure`, `WebAPI`), Auth (`register`, `login`, `refresh`, `logout`, `change-password`, `me`), Hồ sơ (`GET/PATCH /me/profile`) và Seeder Dev (`MSI\MSSQLSERVER01`). | ✅ Hoàn tất (`14/14` test pass ở cuối Đợt 1; kiểm tra chạy thật `Start-Backend.ps1`). | `[Hậu điền giờ thực tế]` |
| **Đợt 2** | Nghiệp vụ Đăng ký/Hủy/Đăng ký lại/Duyệt/Từ chối, khóa sức chứa đồng thời, Phiên QR, Check-in QR, Điểm danh thủ công kèm `AttendanceAuditLogs`, Chốt hoạt động (`finalize`), Lịch sử giờ (`/me/history`). | ✅ Hoàn tất (`22/22` test pass ở cuối Đợt 2; `VolunteerDb` tạo đủ `7` bảng trên `MSI\MSSQLSERVER01`). | `[Hậu điền giờ thực tế]` |
| **Đợt 3** | Rà soát bảo mật/đồng thời (bọc khóa giao dịch `CheckIn`/`CloseSession`, `ValidateOnStart` cho `JwtOptions`, chặn trùng ID trong `StudentHours`), bổ sung test biên Production fail-closed & tài liệu bàn giao. | ✅ Hoàn tất (`26/26` test pass, `0` Warning, `0` Error). | `[Hậu điền giờ thực tế]` |

### Nhật ký sử dụng AI hỗ trợ (Minh bạch theo quy ước nhóm)
- **Công cụ:** Trợ lý AI lập trình trong IDE (Antigravity).
- **Nội dung hỗ trợ thực tế:**
  1. Phỏng vấn rà soát 5 giai đoạn để chốt quy tắc nghiệp vụ (không tự đoán ý) trước khi viết mã.
  2. Khởi tạo khung Clean Architecture Monolith `.NET 11`, triển khai các endpoint Auth/Profile, Đăng ký/Duyệt, QR/Điểm danh thủ công, Chốt giờ và bộ `26` test tự động (xUnit + `WebApplicationFactory` + SQL Server `MSI\MSSQLSERVER01`).
  3. Rà soát lỗi tích hợp thực tế phát hiện trong quá trình test (xử lý xung đột `IDbContextOptionsConfiguration` khi thay SQL Server bằng InMemory trong test, đồng bộ cấu hình `JwtOptions` qua `UseSetting`, bổ sung khóa giao dịch cho `CheckIn`/`CloseSession`).
- **Phần con người (Hậu) kiểm tra & chịu trách nhiệm:** Duyệt toàn bộ quyết định nghiệp vụ trong quy trình phỏng vấn, xác nhận instance SQL Server cục bộ (`MSI\MSSQLSERVER01`), kiểm tra kết quả chạy test và thực hiện nghiệm thu bàn giao lên nhánh `member/hau-backend`.

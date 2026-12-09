# Từ điển dữ liệu CSDL (EF Core Code-First — SQL Server 2025 / Azure SQL)

| Bảng | Cột | Kiểu SQL Server | Ràng buộc | Ý nghĩa |
| --- | --- | --- | --- | --- |
| `Organizations` | `Id` | `uniqueidentifier` | PK | Định danh đơn vị tổ chức |
| `Organizations` | `Code` | `varchar(50)` | NOT NULL, UNIQUE (`UX_Organizations_Code`) | Mã đơn vị (VD: `DTN-SV`, `CLB-CD`) |
| `Organizations` | `Name` | `nvarchar(200)` | NOT NULL | Tên đơn vị tiếng Việt Unicode |
| `Organizations` | `Description` | `nvarchar(500)` | NULL | Mô tả chức năng đơn vị |
| `Organizations` | `CreatedAt` | `datetimeoffset` | NOT NULL | Thời điểm tạo |
| `Users` | `Id` | `uniqueidentifier` | PK | Định danh tài khoản |
| `Users` | `Email` | `varchar(256)` | NOT NULL, UNIQUE (`UX_Users_Email`) | Email đăng nhập |
| `Users` | `PasswordHash` | `varchar(512)` | NOT NULL | Mật khẩu băm `PBKDF2-SHA256` |
| `Users` | `FullName` | `nvarchar(150)` | NOT NULL | Họ tên tiếng Việt Unicode |
| `Users` | `StudentCode` | `varchar(30)` | NULL, UNIQUE có điều kiện (`UX_Users_StudentCode`) | Mã số sinh viên (chỉ áp dụng cho SV) |
| `Users` | `PhoneNumber` | `varchar(20)` | NULL | Số điện thoại liên hệ |
| `Users` | `Role` | `varchar(20)` | NOT NULL | Vai trò: `student` hoặc `organizer` |
| `Users` | `OrganizationId` | `uniqueidentifier` | NULL, FK -> `Organizations(Id)` (`RESTRICT`) | Đơn vị quản lý của tài khoản BTC |
| `Users` | `IsActive` | `bit` | NOT NULL | Trạng thái kích hoạt tài khoản |
| `Users` | `CreatedAt` | `datetimeoffset` | NOT NULL | Thời điểm tạo tài khoản |
| `Users` | `UpdatedAt` | `datetimeoffset` | NULL | Thời điểm cập nhật gần nhất |
| `RefreshTokens` | `Id` | `uniqueidentifier` | PK | Định danh phiên refresh token |
| `RefreshTokens` | `UserId` | `uniqueidentifier` | NOT NULL, FK -> `Users(Id)` (`CASCADE`) | Chủ sở hữu phiên |
| `RefreshTokens` | `TokenHash` | `varchar(256)` | NOT NULL, UNIQUE (`UX_RefreshTokens_TokenHash`) | Giá trị băm của refresh token |
| `RefreshTokens` | `ExpiresAt` | `datetimeoffset` | NOT NULL | Thời điểm hết hạn |
| `RefreshTokens` | `RevokedAt` | `datetimeoffset` | NULL | Thời điểm thu hồi |
| `RefreshTokens` | `CreatedAt` | `datetimeoffset` | NOT NULL | Thời điểm phát hành |
| `Activities` | `Id` | `uniqueidentifier` | PK | Định danh hoạt động tình nguyện |
| `Activities` | `OrganizationId` | `uniqueidentifier` | NOT NULL, FK -> `Organizations(Id)` (`RESTRICT`), Index | Đơn vị chủ trì hoạt động |
| `Activities` | `CreatedByUserId` | `uniqueidentifier` | NOT NULL, FK -> `Users(Id)` (`RESTRICT`) | Tài khoản BTC khởi tạo |
| `Activities` | `Title` | `nvarchar(200)` | NOT NULL | Tên hoạt động tiếng Việt Unicode |
| `Activities` | `Description` | `nvarchar(4000)` | NOT NULL | Nội dung chi tiết hoạt động |
| `Activities` | `Category` | `nvarchar(100)` | NOT NULL, Index (`IX_Activities_Category_Status`) | Danh mục (Môi trường, Cộng đồng, Giáo dục…) |
| `Activities` | `Location` | `nvarchar(300)` | NOT NULL | Địa điểm diễn ra |
| `Activities` | `SearchText` | `varchar(1000)` | NOT NULL, Index (`IX_Activities_SearchText`) | Chuỗi không dấu chuẩn hóa phục vụ tìm kiếm nhanh |
| `Activities` | `StartsAt` | `datetimeoffset` | NOT NULL, Index (`IX_Activities_Status_StartsAt`) | Thời gian bắt đầu |
| `Activities` | `EndsAt` | `datetimeoffset` | NOT NULL | Thời gian kết thúc |
| `Activities` | `RegistrationDeadline` | `datetimeoffset` | NOT NULL | Hạn chót đăng ký |
| `Activities` | `Capacity` | `int` | NOT NULL | Chỉ tiêu số lượng sinh viên |
| `Activities` | `ApprovedCount` | `int` | NOT NULL | Số lượng sinh viên đã duyệt hiện tại |
| `Activities` | `ExpectedHours` | `decimal(5,2)` | NOT NULL | Số giờ tình nguyện dự kiến |
| `Activities` | `Status` | `varchar(30)` | NOT NULL, Index | `nhap`, `mo_dang_ky`, `dong_dang_ky`, `da_ket_thuc`, `da_huy` |
| `Activities` | `FinalizedAt` | `datetimeoffset` | NULL | Thời điểm chốt kết quả toàn hoạt động |
| `Activities` | `CreatedAt` | `datetimeoffset` | NOT NULL | Thời điểm tạo |
| `Activities` | `UpdatedAt` | `datetimeoffset` | NULL | Thời điểm cập nhật |
| `ActivityRegistrations` | `Id` | `uniqueidentifier` | PK | Định danh lượt đăng ký |
| `ActivityRegistrations` | `ActivityId` | `uniqueidentifier` | NOT NULL, FK -> `Activities(Id)` (`RESTRICT`), UNIQUE đôi | Hoạt động đăng ký |
| `ActivityRegistrations` | `StudentId` | `uniqueidentifier` | NOT NULL, FK -> `Users(Id)` (`RESTRICT`), UNIQUE đôi | Sinh viên đăng ký (`UX_ActivityRegistrations_ActivityId_StudentId`) |
| `ActivityRegistrations` | `Status` | `varchar(30)` | NOT NULL | `cho_duyet`, `da_duyet`, `tu_choi`, `da_huy` |
| `ActivityRegistrations` | `Note` | `nvarchar(500)` | NULL | Ghi chú của sinh viên khi đăng ký |
| `ActivityRegistrations` | `ReviewNote` | `nvarchar(500)` | NULL | Phản hồi/lý do của BTC khi duyệt/từ chối |
| `ActivityRegistrations` | `ReviewedByUserId` | `uniqueidentifier` | NULL, FK -> `Users(Id)` (`RESTRICT`) | Tài khoản BTC xét duyệt |
| `ActivityRegistrations` | `ReviewedAt` | `datetimeoffset` | NULL | Thời điểm xét duyệt |
| `ActivityRegistrations` | `AwardedHours` | `decimal(5,2)` | NULL | Số giờ thực tế được ghi nhận khi chốt giờ |
| `ActivityRegistrations` | `IsCompleted` | `bit` | NULL | Kết quả hoàn thành hoạt động |
| `ActivityRegistrations` | `RegisteredAt` | `datetimeoffset` | NOT NULL | Thời điểm gửi đăng ký |
| `ActivityRegistrations` | `UpdatedAt` | `datetimeoffset` | NULL | Thời điểm cập nhật |
| `AttendanceSessions` | `Id` | `uniqueidentifier` | PK | Định danh phiên điểm danh QR |
| `AttendanceSessions` | `ActivityId` | `uniqueidentifier` | NOT NULL, FK -> `Activities(Id)` (`CASCADE`) | Hoạt động mở QR |
| `AttendanceSessions` | `CreatedByUserId` | `uniqueidentifier` | NOT NULL, FK -> `Users(Id)` (`RESTRICT`) | BTC phát hành mã QR |
| `AttendanceSessions` | `QrTokenHash` | `varchar(128)` | NOT NULL, UNIQUE (`UX_AttendanceSessions_QrTokenHash`) | Mã băm token QR |
| `AttendanceSessions` | `ExpiresAt` | `datetimeoffset` | NOT NULL | Thời điểm hết hạn phiên QR |
| `AttendanceSessions` | `IsActive` | `bit` | NOT NULL | Cờ hiệu lực phiên QR |
| `AttendanceSessions` | `CreatedAt` | `datetimeoffset` | NOT NULL | Thời điểm tạo phiên QR |
| `AttendanceRecords` | `Id` | `uniqueidentifier` | PK | Định danh lượt quét QR thành công |
| `AttendanceRecords` | `AttendanceSessionId` | `uniqueidentifier` | NOT NULL, FK -> `AttendanceSessions(Id)` (`RESTRICT`) | Phiên QR đã quét |
| `AttendanceRecords` | `RegistrationId` | `uniqueidentifier` | NOT NULL, UNIQUE, FK -> `ActivityRegistrations(Id)` (`RESTRICT`) | Bản ghi đăng ký tương ứng |
| `AttendanceRecords` | `ActivityId` | `uniqueidentifier` | NOT NULL, FK -> `Activities(Id)` (`RESTRICT`), UNIQUE đôi | Hoạt động được điểm danh |
| `AttendanceRecords` | `StudentId` | `uniqueidentifier` | NOT NULL, FK -> `Users(Id)` (`RESTRICT`), UNIQUE đôi | Sinh viên điểm danh (`UX_AttendanceRecords_ActivityId_StudentId`) |
| `AttendanceRecords` | `CheckedInAt` | `datetimeoffset` | NOT NULL | Thời điểm quét QR |
| `Notifications` | `Id` | `uniqueidentifier` | PK | Định danh thông báo |
| `Notifications` | `RecipientUserId` | `uniqueidentifier` | NOT NULL, FK -> `Users(Id)` (`CASCADE`), Index | Người nhận thông báo |
| `Notifications` | `ActivityId` | `uniqueidentifier` | NULL, FK -> `Activities(Id)` (`SET NULL`) | Hoạt động liên quan (nếu có) |
| `Notifications` | `Type` | `varchar(40)` | NOT NULL | `duyet_dang_ky`, `tu_choi_dang_ky`, `chot_gio_hoat_dong`, `he_thong` |
| `Notifications` | `Title` | `nvarchar(200)` | NOT NULL | Tiêu đề thông báo Unicode |
| `Notifications` | `Message` | `nvarchar(1000)` | NOT NULL | Nội dung chi tiết thông báo Unicode |
| `Notifications` | `IsRead` | `bit` | NOT NULL, Index (`IX_Notifications_RecipientUserId_IsRead_CreatedAt`) | Trạng thái đã đọc (`1`) / chưa đọc (`0`) |
| `Notifications` | `ReadAt` | `datetimeoffset` | NULL | Thời điểm đánh dấu đã đọc |
| `Notifications` | `CreatedAt` | `datetimeoffset` | NOT NULL, Index | Thời điểm tạo thông báo |
| `ActivityFeedbacks` | `Id` | `uniqueidentifier` | PK | Định danh phản hồi sau hoạt động |
| `ActivityFeedbacks` | `ActivityId` | `uniqueidentifier` | NOT NULL, FK -> `Activities(Id)` (`RESTRICT`), UNIQUE đôi | Hoạt động được phản hồi |
| `ActivityFeedbacks` | `StudentId` | `uniqueidentifier` | NOT NULL, FK -> `Users(Id)` (`RESTRICT`), UNIQUE đôi | Sinh viên gửi phản hồi (`UX_ActivityFeedbacks_ActivityId_StudentId`) |
| `ActivityFeedbacks` | `Rating` | `int` | NOT NULL | Điểm đánh giá (1–5) |
| `ActivityFeedbacks` | `Comment` | `nvarchar(1000)` | NOT NULL | Nội dung góp ý tiếng Việt Unicode |
| `ActivityFeedbacks` | `OrganizerReply` | `nvarchar(1000)` | NULL | Phản hồi lại từ Ban tổ chức |
| `ActivityFeedbacks` | `RepliedByUserId` | `uniqueidentifier` | NULL, FK -> `Users(Id)` (`RESTRICT`) | Tài khoản BTC trả lời |
| `ActivityFeedbacks` | `RepliedAt` | `datetimeoffset` | NULL | Thời điểm trả lời |
| `ActivityFeedbacks` | `CreatedAt` | `datetimeoffset` | NOT NULL | Thời điểm gửi phản hồi |

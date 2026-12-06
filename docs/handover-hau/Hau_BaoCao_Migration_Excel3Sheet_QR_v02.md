# Báo cáo Kỹ thuật & Hướng dẫn Thành viên — Bản cập nhật Migration, Excel 3 Sheet & Camera QR (`06/12/2026`)

- **Người thực hiện:** Nguyễn Trung Hậu (phối hợp trên nhánh tích hợp `integration/backend-hieu`)
- **Nhánh cập nhật:** `integration/backend-hieu` và `member/hau-backend` *(không thay đổi `main` để chờ nhóm trưởng kiểm duyệt ghép nhánh)*
- **Đối tượng nhận:** Nguyễn Minh Huy, Huỳnh Minh Hiếu, Nguyễn Trường Thịnh, Trịnh Thị Bảo Hân

---

## Phần 1. Báo cáo chi tiết những việc đã thực hiện

### 1.1. Cài `dotnet-ef 11.0.0` cục bộ & Sinh EF Core Initial Migration
- **Giải pháp không ảnh hưởng môi trường máy cá nhân:**
  - Khởi tạo local tool manifest tại [dotnet-tools.json](../../dotnet-tools.json) ở thư mục gốc repository, ghim cố định `dotnet-ef` phiên bản **`11.0.0`** khớp hoàn toàn với `EF Core 11.0.0` và `.NET SDK 11.0.100` trong [global.json](../../global.json).
  - Thành viên khác chỉ cần chạy `dotnet tool restore` tại gốc repo mà **không cần cài global tool** hay chỉnh sửa phiên bản `.NET` mặc định của máy.
- **Migration hợp nhất 9 bảng:**
  - Sinh migration đầu tiên [20261206021920_InitialCreate.cs](../../backend/Infrastructure/Persistence/Migrations/20261206021920_InitialCreate.cs) và snapshot [ApplicationDbContextModelSnapshot.cs](../../backend/Infrastructure/Persistence/Migrations/ApplicationDbContextModelSnapshot.cs) từ `ApplicationDbContext`.
  - Bao phủ đủ 9 bảng hợp nhất (`Organizations`, `Users`, `RefreshTokens`, `Activities`, `ActivityRegistrations`, `AttendanceSessions`, `AttendanceAuditLogs`, `Notifications`, `ActivityFeedbacks`), các unique index (`NormalizedEmail`, `NormalizedStudentCode` lọc null, `(ActivityId, StudentId)` trên đăng ký và phản hồi, `TokenHash`), `decimal(5, 2)` cho số giờ và khóa ngoại `Restrict` chống vòng lặp cascade trên SQL Server.
  - Khi chạy `Database:AutoMigrateAndSeed=true` (Development/Testing), [Program.cs](../../backend/WebAPI/Program.cs) tự động phát hiện migration và gọi `MigrateAsync()` thay cho `EnsureCreatedAsync()`.
  - Đã kiểm chứng tự động `HasPendingModelChanges() == false` và chạy `MigrateAsync()` trực tiếp trên SQL Server `MSI\MSSQLSERVER01`.

### 1.2. Hoàn thiện Xuất Excel 3 Sheet (`ActivityExportService`)
- Cập nhật [ActivityExportService.cs](../../backend/Infrastructure/Services/ActivityExportService.cs) để đồng bộ giữa code và mô tả 3 sheet trong [KE_HOACH_QUAN_LY_DU_AN.md](../KE_HOACH_QUAN_LY_DU_AN.md):
  1. **`TongQuan`** (`sheet1.xml`): Chỉ tiêu tổng hợp của hoạt động (mã, tên, đơn vị, trạng thái, đã chốt giờ, giờ dự kiến, tổng đăng ký, đã duyệt, có mặt, vắng mặt, tổng giờ ghi nhận).
  2. **`DanhSachSinhVien`** (`sheet2.xml`): Danh sách chi tiết sinh viên (trừ đơn đã hủy) kèm trạng thái duyệt, trạng thái điểm danh, thời điểm điểm danh (UTC+7), số giờ ghi nhận, lý do.
  3. **`ThongKeKhoa`** (`sheet3.xml` — mới bổ sung): Bảng tổng hợp theo **`Khoa`** và **`Lop`** (nhóm mặc định `"Chua cap nhat"` nếu hồ sơ chưa điền), gồm các cột `Khoa`, `Lop`, `Tong dang ky`, `Da duyet`, `Co mat`, `Vang mat`, `Tong gio ghi nhan`. Tổng các hàng ở `ThongKeKhoa` khớp 100% với số liệu ở `TongQuan` và mọi chuỗi văn bản đều qua hàm `SanitizeSpreadsheetText` chống CSV/Formula injection.
- Đã cập nhật kiểm thử [ActivityManagementAndExportTests.cs](../../tests/backend/Volunteer.Tests/ActivityManagementAndExportTests.cs) xác minh cả 3 sheet tồn tại trong `xl/workbook.xml`, đúng số liệu tổng hợp theo khoa/lớp và bảo vệ chống formula injection.

### 1.3. Kiểm chứng tự động & Camera QR thật qua HTTPS trên điện thoại Android
- **Kiểm thử tự động sau khi sửa code:**
  - Backend (`dotnet test backend/Volunteer.slnx -c Release`): **62 / 62 Passed**, **0 Warning**, **0 Error** (bao gồm 3 bài test SQL Server chạy trên `MSI\MSSQLSERVER01`).
  - Frontend (`npm run lint`, `npm run typecheck`, `npm test` với Node `26.14.0`): **66 / 66 Passed**.
- **Kiểm thử thực tế Camera QR trên điện thoại Android:**
  - Chạy Backend kết nối `VolunteerDb` trên `MSI\MSSQLSERVER01` (đã áp `InitialCreate` migration và seed `VolunteerDbSeeder`), chạy Frontend bản Production (`npm run build` + `npm run start`, `DATA_MODE=api`) qua Cloudflare Quick Tunnel HTTPS.
  - Ban tổ chức (`btc.dtn@uni.edu.vn`) mở phiên QR trên hoạt động `"Chủ nhật xanh — Cùng làm đẹp khuôn viên"` và hiển thị mã QR trên màn hình máy tính.
  - Sinh viên (`sv.an@student.uni.edu.vn`) mở link HTTPS trực tiếp bằng **Google Chrome trên Android**, bật camera, quét thành công mã QR trên màn hình máy tính; Backend cập nhật `AttendanceStatus = Present` vào SQL Server và giao diện Sinh viên tự động cập nhật trạng thái thành công.
  - **Hai lưu ý vận hành thực tế ghi nhận được:**
    1. Không chạy `next dev` qua tunnel HTTPS công khai vì Next.js chặn cross-origin HMR/tài nguyên dev và biên dịch lại route chậm; cần chạy bản Production (`npm run build` + `npm run start`) kèm `APP_ORIGIN=https://<domain>`.
    2. Mở link trực tiếp trên **Google Chrome Android** (tránh WebView của Zalo vì hạn chế camera/`BarcodeDetector`). Ngoài ra, màn hình Ban tổ chức trên máy tính cần bấm tải lại trang (F5) để thấy sinh viên vừa điểm danh xong vì dự án không dùng WebSocket/SignalR realtime.

---

## Phần 2. Hướng dẫn sử dụng bản mới cho từng thành viên

### Bước chung: Kéo code & khôi phục tool cục bộ

```powershell
# 1. Cất/commit thay đổi đang làm dở nếu có, sau đó kéo nhánh mới nhất
git fetch origin

# 2. Nếu làm trên nhánh tích hợp hoặc ghép vào nhánh cá nhân:
git switch integration/backend-hieu
git pull origin integration/backend-hieu
# (Hoặc từ nhánh cá nhân của bạn: git merge origin/integration/backend-hieu)

# 3. Khôi phục công cụ EF Core 11.0.0 cục bộ trong repo (không đụng tool hệ thống)
dotnet tool restore
```

### 2.1. Dành cho Nguyễn Minh Huy (CSDL, Migration, Excel & Hạ tầng)
- **Migration khi cập nhật schema tiếp theo:**
  ```powershell
  dotnet tool run dotnet-ef migrations add <TenMigrationMoi> `
    --project backend/Infrastructure/Volunteer.Infrastructure.csproj `
    --startup-project backend/WebAPI/Volunteer.WebAPI.csproj `
    --output-dir Persistence/Migrations
  ```
- **Áp migration vào SQL Server cục bộ hoặc DB mới:**
  ```powershell
  dotnet tool run dotnet-ef database update `
    --project backend/Infrastructure/Volunteer.Infrastructure.csproj `
    --startup-project backend/WebAPI/Volunteer.WebAPI.csproj
  ```
- **Lưu ý Production/Docker:** Cần kiểm tra thêm kịch bản nâng cấp migration trên DB đã có dữ liệu trước khi chạy `MigrateAsync()` trên môi trường thật; `Dockerfile` khi build/deploy cần nhớ giữ hoặc kiểm tra `Persistence/Migrations` đi kèm `Volunteer.Infrastructure`.
- **Excel 3 sheet:** Sheet thứ 3 `ThongKeKhoa` đã hoàn thiện trong `ActivityExportService`; bạn có thể dùng trực tiếp file xuất mới này để đối chiếu khi hoàn thiện phần báo cáo CNW và Docker/Azure.

### 2.2. Dành cho Huỳnh Minh Hiếu (Frontend, Điều phối & Ghép báo cáo)
- **Hợp đồng Excel:** Đã thống nhất **3 sheet** (`TongQuan`, `DanhSachSinhVien`, `ThongKeKhoa`) khớp hoàn toàn với `docs/KE_HOACH_QUAN_LY_DU_AN.md` — không cần sửa câu chữ về số lượng sheet trong kế hoạch sang 2 sheet.
- **Hướng dẫn demo Camera QR với khách/giảng viên:**
  1. Build và chạy Frontend ở chế độ Production (`npm run build` rồi `npm run start`) khi mở qua tunnel HTTPS/Azure, kèm `APP_ORIGIN=https://<domain-https>` trong `.env.local`/biến môi trường.
  2. Trên điện thoại Android, mở bằng **Google Chrome** (không mở bằng trình duyệt tích hợp trong Zalo).
  3. Sau khi sinh viên quét xong trên điện thoại, bấm **F5 (Tải lại)** ở tab Ban tổ chức trên máy tính để cập nhật danh sách điểm danh mới nhất.

### 2.3. Dành cho Nguyễn Trường Thịnh (Kiểm thử & Đối chiếu dữ liệu)
- **Chạy toàn bộ bộ test mới nhất:**
  ```powershell
  cd backend
  dotnet test Volunteer.slnx -c Release
  ```
  *(Nếu máy dùng SQL Server Express thay vì `MSI\MSSQLSERVER01`, đặt biến môi trường `$env:VOLUNTEER_TEST_SQL_SERVER = ".\SQLEXPRESS"` trước khi chạy `dotnet test`.)*
- **Đối chiếu Excel 3 sheet:** Khi viết script test đối chiếu `.xlsx`, ngoài 2 sheet `TongQuan` và `DanhSachSinhVien`, hãy bổ sung kiểm tra sheet `ThongKeKhoa` (tổng số đăng ký, đã duyệt, có mặt, vắng mặt và tổng giờ theo từng cặp `Khoa`/`Lop` phải bằng tổng trên `TongQuan`).

### 2.4. Dành cho Trịnh Thị Bảo Hân (Kiểm thử UI & Ảnh minh chứng)
- Khi kiểm thử và chụp ảnh minh chứng trên điện thoại Android cho mục **Điểm danh QR**:
  - Mở bằng **Chrome Android** qua link HTTPS để chụp đủ: màn hình QR phía Ban tổ chức, màn hình bật camera quét của Sinh viên, kết quả báo điểm danh thành công, và màn hình Ban tổ chức sau khi tải lại hiển thị trạng thái `Có mặt`.
  - Ghi chú lại trường hợp trình duyệt không hỗ trợ `BarcodeDetector` (ví dụ WebView/iOS Safari) sẽ tự hiển thị thông báo hướng dẫn chuyển sang ô nhập mã QR dự phòng.

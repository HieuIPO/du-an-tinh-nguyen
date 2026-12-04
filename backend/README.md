# Backend & Hạ tầng — Website quản lý hoạt động tình nguyện sinh viên

Phụ trách phần CSDL, API hoạt động/thông báo/phản hồi/thống kê/xuất báo cáo, Docker, CI và triển khai Cloud: **Nguyễn Minh Huy** (`member/huy-database-api`).

---

## 1. Công nghệ & Kiến trúc cố định

- **SDK & Framework:** `.NET SDK 11.0.100` (khóa tại [global.json](../global.json)), `ASP.NET Core 11.0.0`, `EF Core 11.0.0` (`SqlServer`, `Design`, `dotnet-ef` cùng `11.0.0`).
- **Cơ sở dữ liệu:** `SQL Server 2025` (môi trường phát triển / Docker) và `Azure SQL Database` (môi trường cloud).
- **Kiến trúc Clean Architecture:**
  - `Volunteer.Domain` (`backend/Domain`): Entities, Enums nghiệp vụ, chuẩn hóa tìm kiếm tiếng Việt không dấu. Không phụ thuộc EF Core hay Web.
  - `Volunteer.Application` (`backend/Application`): DTOs, `PagedResult<T>`, ngoại lệ nghiệp vụ, các interface dịch vụ (`IActivityQueryService`, `INotificationService`, `IFeedbackService`, `IReportQueryService`).
  - `Volunteer.Infrastructure` (`backend/Infrastructure`): `VolunteerDbContext`, cấu hình Fluent API (khóa ngoại, unique index chống trùng, chỉ mục tìm/lọc), dữ liệu mẫu `VolunteerDbSeeder`, cài đặt các dịch vụ.
  - `Volunteer.WebAPI` (`backend/WebAPI`): Controllers `/api/v1/...`, xác thực JWT Bearer, chuẩn lỗi `ProblemDetails`, Health Checks (`/health/live`, `/health/ready`, `/health`).
  - `Volunteer.Tests` (`tests/backend/Volunteer.Tests`): Bộ kiểm thử tự động bằng `xUnit` và `WebApplicationFactory`.

---

## 2. Danh mục Biến môi trường

Không lưu mật khẩu hoặc khóa ký thật trong `appsettings.json` hay đưa file `.env` lên Git.

| Biến môi trường (ASP.NET Core) | Biến tương ứng trong `.env` (Compose) | Bắt buộc | Mô tả |
| --- | --- | --- | --- |
| `ConnectionStrings__DefaultConnection` | Sinh từ `MSSQL_SA_PASSWORD`, `SQLSERVER_DB` | Có | Chuỗi kết nối SQL Server 2025 / Azure SQL (bật `Encrypt=True`) |
| `Jwt__SigningKey` | `JWT_SIGNING_KEY` | Có (Production/Docker) | Khóa bí mật ký và xác minh JWT (tối thiểu 32 byte) |
| `Jwt__Issuer` | `JWT_ISSUER` | Không (mặc định `Volunteer.WebAPI`) | Định danh bên phát hành token |
| `Jwt__Audience` | `JWT_AUDIENCE` | Không (mặc định `Volunteer.Client`) | Định danh đối tượng nhận token |
| `Database__AutoMigrateAndSeed` | `AUTO_MIGRATE_AND_SEED` | Không (mặc định `false`) | Tự chạy `MigrateAsync()` và nạp dữ liệu mẫu khi khởi động (`true` cho dev, `false` cho production) |
| `ASPNETCORE_ENVIRONMENT` | `ASPNETCORE_ENVIRONMENT` | Không | `Development` / `Staging` / `Production` |
| `ASPNETCORE_HTTP_PORTS` | *(cố định `8080` trong container)* | Không | Cổng lắng nghe HTTP bên trong container |

---

## 3. Tạo Migration & Cập nhật Cơ sở dữ liệu (EF Core Code-First)

Chạy từ thư mục gốc repository (nơi đặt `Volunteer.slnx` và `global.json`):

```powershell
# 1. Cài công cụ dotnet-ef đúng phiên bản 11.0.0
dotnet tool install --global dotnet-ef --version 11.0.0

# 2. Thiết lập chuỗi kết nối tạm thời trong phiên PowerShell hiện tại
$env:ConnectionStrings__DefaultConnection="Server=localhost,1433;Database=VolunteerPortalDb;User Id=sa;Password=<MAT_KHAU_SA>;Encrypt=True;TrustServerCertificate=True"

# 3. Tạo migration khởi tạo (nếu chưa có thư mục Persistence/Migrations)
dotnet ef migrations add InitialVolunteerSchema `
  --project backend/Infrastructure `
  --startup-project backend/WebAPI `
  --output-dir Persistence/Migrations

# 4. Áp dụng migration lên SQL Server
dotnet ef database update `
  --project backend/Infrastructure `
  --startup-project backend/WebAPI
```

Chi tiết toàn bộ bảng, cột, kiểu dữ liệu, khóa ngoại và chỉ mục xem tại [docs/TU_DIEN_DU_LIEU.md](../docs/TU_DIEN_DU_LIEU.md).

---

## 4. Cách chạy Local (không dùng Docker cho API)

Yêu cầu: Đã cài `.NET SDK 11.0.100` và có một phiên bản SQL Server 2025 đang chạy tại `localhost:1433`.

```powershell
# Đứng tại thư mục gốc của repo
dotnet restore Volunteer.slnx
dotnet build Volunteer.slnx

# Cấu hình biến môi trường cho phiên chạy Development
$env:ASPNETCORE_ENVIRONMENT="Development"
$env:ConnectionStrings__DefaultConnection="Server=localhost,1433;Database=VolunteerPortalDb;User Id=sa;Password=<MAT_KHAU_SA>;Encrypt=True;TrustServerCertificate=True"
$env:Jwt__SigningKey="<CHUOI_KHOA_KY_JWT_TOI_THIEU_32_BYTE>"
$env:Database__AutoMigrateAndSeed="true"

# Khởi chạy WebAPI
dotnet run --project backend/WebAPI
```

Dữ liệu seed mặc định (chỉ nạp khi bảng `Organizations` đang trống):
- **2 Đơn vị & 2 tài khoản BTC:**
  - `btc.dtn@uni.edu.vn` (`Btc@123456`) — *Đội tình nguyện sinh viên*
  - `btc.clb@uni.edu.vn` (`Btc@123456`) — *Câu lạc bộ vì cộng đồng*
- **3 tài khoản Sinh viên:** `sv.an@student.uni.edu.vn`, `sv.binh@student.uni.edu.vn`, `sv.chi@student.uni.edu.vn` (`Sv@123456`).
- **6 Hoạt động mẫu:** Đủ 5 trạng thái (`nhap`, `mo_dang_ky`, `dong_dang_ky`, `da_ket_thuc`, `da_huy`).

---

## 5. Cách chạy bằng Docker & Docker Compose

Từ thư mục gốc của repo:

```powershell
# 1. Tạo file .env từ mẫu và điền mật khẩu mạnh + khóa ký JWT
Copy-Item .env.example .env

# 2. Build image đa giai đoạn và dựng SQL Server 2025 + Backend API
docker compose up -d --build

# 3. Kiểm tra trạng thái container và healthcheck
docker compose ps

# 4. Kiểm tra các đầu mối Health
curl.exe -i http://localhost:5080/health/live
curl.exe -i http://localhost:5080/health/ready

# 5. Dừng stack nhưng GIỮ LẠI dữ liệu trong volume lưu bền (volunteer_sqlserver_2025_data)
docker compose down
```

> Lưu ý: Không chạy `docker compose down -v` nếu muốn giữ dữ liệu SQL Server giữa các lần khởi động.

---

## 6. Cách chạy Kiểm thử tự động (xUnit)

Bộ kiểm thử nằm tại `tests/backend/Volunteer.Tests`, dùng CSDL cô lập theo từng bài test (không cần bật SQL Server ngoài):

```powershell
# Chạy toàn bộ test backend
dotnet test Volunteer.slnx --configuration Release --verbosity normal

# Chạy riêng từng nhóm test chức năng
dotnet test Volunteer.slnx --filter "FullyQualifiedName~ActivitiesApiTests"
dotnet test Volunteer.slnx --filter "FullyQualifiedName~NotificationServiceTests"
dotnet test Volunteer.slnx --filter "FullyQualifiedName~FeedbacksAndReportsApiTests"
dotnet test Volunteer.slnx --filter "FullyQualifiedName~HealthCheckTests"
```

---

## 7. Triển khai CI & Cloud (Azure)

- **GitHub Actions CI:** Cấu hình tại [`.github/workflows/backend.yml`](../.github/workflows/backend.yml) (tự động `restore` có cache NuGet, `build` và `test`).
- **Hướng dẫn triển khai Azure SQL + Azure Container Apps & Checklist nghiệm thu N4/N9:** Xem chi tiết tại [docs/TRIEN_KHAI_AZURE_VA_NGHIEM_THU.md](../docs/TRIEN_KHAI_AZURE_VA_NGHIEM_THU.md).

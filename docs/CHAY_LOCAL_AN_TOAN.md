# Chạy bản tích hợp local an toàn — ứng viên kiểm chứng

> [!WARNING]
> Tài liệu này mô tả **đường chạy sau khi hoàn tất điều kiện bảo mật**, chưa xác nhận ứng viên hiện chạy UI/API thật. Chỉ dùng DB mới và cổng loopback; không chạy trên `VolunteerDb` hay volume có dữ liệu sẵn. Các kết quả kiểm thử trước khi sửa dependency không xác nhận bản sau sửa.

## Điều kiện trước khi chạy

1. `dotnet restore Volunteer.slnx` sau khi cập nhật gói phải thành công; xác minh gói thực tế không còn `NU1903`/`NU1902` đã nêu, rồi build/test lại. `Microsoft.Bcl.Cryptography 10.0.16` và `Microsoft.Extensions.Identity.Core 11.0.1` đang **chờ restore/kiểm chứng tương thích**. [Advisory Bcl](https://github.com/advisories/GHSA-jhxf-6qff-p2jg), [advisory Identity](https://github.com/advisories/GHSA-47j5-f64q-w7xc).
2. Máy hiện có portable .NET/ASP.NET Core runtime **11.0.0**, chưa phải bản vá. Dùng **runtime .NET 11 và ASP.NET Core 11.0.1+ từ Microsoft** trong môi trường được phép, kiểm bằng `dotnet --list-runtimes` và không ghi đè thư mục portable hiện hữu tùy tiện. [Thông tin runtime chính thức](https://dotnet.microsoft.com/en-us/download/dotnet/11.0). Dockerfile đã đổi tag runtime sang `11.0.1` nhưng image chưa được build/xác minh, nên chưa dùng như chứng cứ runtime được vá.
3. Chốt ba quy tắc Excel/chốt giờ còn tranh luận với nhóm; không tự sửa nghiệp vụ để qua demo.

## Chạy trực tiếp bằng DB thử mới, sau khi đạt điều kiện trên

Từ worktree ứng viên, mở PowerShell riêng cho backend. Các biến dưới đây chỉ sống trong cửa sổ đó; **không in hay commit khóa JWT**. Thay `$dotnet` bằng đường dẫn SDK có runtime servicing hợp lệ và đã được phép cài; không dùng `Start-Backend.ps1` cũ vì script đó ưu tiên portable runtime 11.0.0 hiện tại.

```powershell
$root = 'D:\CNTT23A-CS\HK1 26-27\Quan ly du an phan men\cuoi_ki\du-an-tinh-nguyen-verify-shared'
$db = 'VolunteerVerify_' + [guid]::NewGuid().ToString('N')
$env:ConnectionStrings__DefaultConnection = "Server=.\SQLEXPRESS;Database=$db;Trusted_Connection=True;TrustServerCertificate=True;"
$env:Database__AutoMigrateAndSeed = 'true' # CHỈ trên DB thử mới, tên GUID đã kiểm bên trên
$env:SeedDevData = 'false'
$env:Jwt__SigningKey = [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48))
$env:ASPNETCORE_ENVIRONMENT = 'Development'
# Ghi riêng tên $db để sau này nhận diện đúng DB thử; không xóa DB không rõ nguồn gốc.
Set-Location $root
# Chỉ chạy sau khi đã chọn SDK/runtime 11.0.1+ và restore/build thành công:
# & $dotnet run --project backend/WebAPI --no-launch-profile --urls http://127.0.0.1:5084
```

Trong PowerShell thứ hai, chỉ sau khi backend được xác nhận chạy an toàn, cấu hình frontend `DATA_MODE=api`, `DOTNET_API_URL=http://127.0.0.1:5084`, dùng Node 26.14.0 và `npm run dev -- --port 3000`; frontend development tự suy ra `APP_ORIGIN` từ Host nếu không đặt. Không dùng tài khoản thật; tài khoản demo chỉ nên tồn tại trong DB thử local. Không dùng UI mock làm bằng chứng tích hợp.

## Compose local

`docker-compose.yml` nay chỉ publish cổng ở `127.0.0.1`, không dùng `container_name` hoặc tên volume SQL cố định, và mặc định **không** auto-migrate/seed. `APP_ORIGIN` mặc định theo `FRONTEND_HOST_PORT`; nếu tự đặt `APP_ORIGIN`, giá trị phải bằng đúng origin trình duyệt. Cấu hình chỉ được kiểm bằng `tests/compose-safety.ps1` (`docker compose config`, không chạy container).

Khi (và chỉ khi) package/runtime image đã được kiểm, tạo `.env` từ `.env.example` với secret thật và một tên project Compose **mới, duy nhất**, chọn DB mới, xem cấu hình bằng `docker compose -p <ten-moi> config --quiet` trước khi bật `AUTO_MIGRATE_AND_SEED=true` trên DB rỗng. **Volume cũ `volunteer_sqlserver_2025_data` không được tự chuyển dữ liệu sang volume mới**; phải có kế hoạch backup/migration riêng nếu cần. Không dùng `down -v`, `prune` hay xóa volume/DB cũ để giải quyết xung đột. Chưa chạy Compose nguồn trong lần sửa cấu hình này.

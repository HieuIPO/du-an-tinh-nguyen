# Cổng hoạt động tình nguyện sinh viên — Nhóm 2

Nhánh tích hợp `integration/backend-hieu` ghép backend Hậu/Huy và frontend Hiếu. Backend .NET 11 có một `ApplicationDbContext` cho xác thực, hoạt động, đăng ký, điểm danh, thông báo, phản hồi và báo cáo. Frontend Next.js 16 có các trang hai vai trò dùng API thật trong `DATA_MODE=api`; giao diện mẫu chỉ dành cho phát triển. **Đã build/test và kiểm thử một số luồng end-to-end qua giao diện `/browser` tích hợp với SQLExpress database dùng một lần.** Đã kiểm tra đăng nhập hai vai trò, phân quyền, hồ sơ, hoạt động, đăng ký/duyệt/từ chối, điểm danh QR thủ công, thông báo, phản hồi và tải XLSX. Chưa kiểm tra toàn bộ tình huống; không xem đây là bản sẵn sàng triển khai production.

**Theo dõi việc đã làm/chưa làm:** [Tiến độ tích hợp dự án](docs/TIEN_DO_DU_AN.md). [Chạy local an toàn](docs/CHAY_LOCAL_AN_TOAN.md) ghi điều kiện runtime/gói mới, DB thử và giới hạn kiểm chứng; chưa xem bản sửa cấu hình này là đã nghiệm thu UI/API.

## Chạy frontend

Yêu cầu Node 26.14.0, npm 11.21.3 (xem `.nvmrc`, `frontend/package.json`). Từ thư mục repo:

```powershell
cd frontend
Copy-Item .env.example .env.local
npm ci
npm run dev
```

Mặc định `.env.example` là `DATA_MODE=mock`; có thể xem giao diện với dữ liệu mẫu khi chạy development, không ghi dữ liệu. Muốn dùng backend thật, đổi `frontend/.env.local` thành `DATA_MODE=api` và trỏ `DOTNET_API_URL` đến URL nội bộ của backend (ví dụ `http://127.0.0.1:5080`). `DOTNET_API_URL` chỉ dành cho server Next, **không** đặt `NEXT_PUBLIC_`. Production **bắt buộc** đặt `APP_ORIGIN` đúng origin công khai HTTPS của frontend để kiểm tra yêu cầu ghi cùng nguồn gốc (ví dụ `https://volunteer.example`); không tin header `X-Forwarded-*` để quyết định quyền này. Development HTTP tự suy ra Host nếu không đặt `APP_ORIGIN`. Mở URL Next in ra trong terminal (thường http://127.0.0.1:3000). Đừng nhập tài khoản thật trong mock.

Từ root có thể dùng `./Start-Frontend.ps1` trên máy đã chuẩn bị Node portable; thành viên khác cài Node theo `.nvmrc`. Không commit `.env.local`, secret, `node_modules`, `.next`.

## Backend và cơ sở dữ liệu

Yêu cầu SDK .NET 11 theo `global.json`, **runtime .NET/ASP.NET Core 11.0.1+ đã được kiểm chứng**, và SQL Server. Development hiện **không có kết nối DB mặc định**, không tự migration/seed; phải cấu hình `ConnectionStrings__DefaultConnection` rõ ràng và chỉ bật `Database__AutoMigrateAndSeed=true` trên **DB thử mới, rỗng, riêng biệt**. Portable runtime đang có tại máy là 11.0.0, chưa đủ điều kiện chạy bản vá. Không chạy seeder/migration trên DB có dữ liệu. Cấu hình Compose mới bind cổng local và dùng volume theo project, **không tự chuyển dữ liệu volume cũ**. Xem [hướng dẫn chạy local an toàn](docs/CHAY_LOCAL_AN_TOAN.md) trước khi khởi động. Không commit `.env`/secret.

> [!WARNING]
> Nhật ký Docker ngày 10/12 ghi bản sao cô lập từ Compose **trước bản sửa cấu hình an toàn này** đã đạt health/UI đăng ký–duyệt/restart cùng volume; không chứng minh Compose sau sửa hoặc runtime/gói mới đã chạy. Migration `InitialCreate` từng áp trên DB thử mới, chưa kiểm nâng cấp/rollback DB có dữ liệu sẵn. Các cảnh báo `NU1903`/`NU1902` đang được xử lý bằng cập nhật tham chiếu gói **chưa restore/build/test sau sửa**; không triển khai/cloud hoặc ghép `main` trước khi xác minh.

## Kiểm tra

```powershell
cd frontend
npm test
npm run lint
npm run typecheck
npm run build
```

Backend: `dotnet build Volunteer.slnx -c Release` và `dotnet test Volunteer.slnx -c Release` (SQLExpress integration test cần chuỗi kết nối test riêng và máy có SQL Server; theo cấu hình CI/backend cuối cùng). Cả hai nhóm test phải chạy lại sau khi ghép nhánh. Không suy diễn camera điện thoại/HTTPS hay luồng API thật đã kiểm thử từ unit test. Ở lần ghi ban đầu, Docker Compose và `frontend/Dockerfile` mới được chuẩn bị ở mức nguồn vì daemon Docker chưa hoạt động. **Cập nhật 10/12/2026:** trong worktree thử riêng, Compose đã ghim SQL Server 2025 CU1 và bản sao cô lập đạt health, kiểm thử UI đăng ký/duyệt cùng dữ liệu còn qua restart; chưa chạy Compose nguồn hiện đã đổi sang volume theo project hoặc merge vào `main` (xem [nhật ký Docker Compose](docs/KIEM_THU_DOCKER_COMPOSE_2026-12-09.md)).

### Kết quả kiểm thử UI và phần còn lại

Dùng trình duyệt tích hợp `/browser` (Chrome DevTools MCP riêng hiện không cung cấp công cụ điều hướng/tương tác), khởi động backend trên SQLExpress database development **mới/rỗng, tên riêng**, dùng seeder trong `backend/Infrastructure/Persistence/Seed/VolunteerDbSeeder.cs`, rồi chạy frontend `DATA_MODE=api` trỏ tới backend. Phiên E2E ngày 04/12/2026 đã kiểm tra qua giao diện trên `http://127.0.0.1:3000` (desktop và 375px):

- Đã đạt: đăng nhập SV/BTC, profile lưu và tải lại, tìm kiếm/chi tiết, tạo/sửa hoạt động, chặn sai vai trò và sửa hoạt động khác đơn vị; đăng ký → duyệt/từ chối → điểm danh QR bằng mã dự phòng hoặc thủ công; thông báo/chuyển đã đọc, lịch sử, phản hồi, báo cáo và tải XLSX (chỉ xác minh tải tệp, chưa kiểm tra nội dung workbook). Trạng thái rỗng, đầu vào đăng nhập/mã QR sai và giao diện 375px đã thử. Nút đăng ký sau thành công, nhãn đơn, bảng tổng quan đúng đơn vị, checklist hoạt động đã chốt và textarea đã sửa rồi kiểm lại bằng trình duyệt.
- Giới hạn: hoạt động tương lai không thể chốt hợp lệ nên chưa kiểm tra chốt mới từ đầu đến cuối; hoạt động đã chốt sẵn chỉ xác minh khóa thao tác/lịch sử. Chưa thử nộp tạo tài khoản mới; chưa kiểm tra E2E hết hạn access token/gia hạn/đăng xuất khi backend từ chối thu hồi. Camera thiết bị thật chưa kiểm tra; `BarcodeDetector` không hỗ trợ trong webview, mã dự phòng nhập tay đã hoạt động. Chưa bao phủ mọi tình huống 401/403/409 qua UI; thông báo ngăn đăng ký trùng và guard thời gian đã xác minh.

Camera thiết bị thật cần HTTPS/quyền camera/BarcodeDetector; nếu môi trường không có, đánh dấu **chưa kiểm chứng**, không dùng các kiểm thử giả lập để khẳng định camera hoạt động.

## Phạm vi và an toàn phiên

- Sinh viên: đăng nhập/đăng ký, hồ sơ, tìm và đăng ký hoạt động, điểm danh QR hoặc nhập mã, lịch sử giờ, thông báo, phản hồi sau khi được chốt.
- Ban tổ chức: tạo/sửa hoạt động thuộc đơn vị, duyệt đơn, quản lý phiên QR/điểm danh/chốt giờ, thông báo, phản hồi và báo cáo/XLSX.
- Session API dùng cookie HttpOnly; quyền và sở hữu do backend kiểm tra. Khi access hết hạn, người dùng chủ động gia hạn bằng POST. Đăng xuất cố thu hồi refresh token trên backend; nếu không xác nhận được, trình duyệt xóa cookie và hiện cảnh báo chỉ đăng xuất cục bộ.
- `DATA_MODE=mock` chỉ cho phép xem trước trong `NODE_ENV=development`, không có ghi dữ liệu; production không chấp nhận cookie demo.

Các giao diện và hợp đồng nằm trong `frontend/src/app`, `frontend/src/components`, `frontend/src/lib`; backend tại `backend/`. Gửi PR từ nhánh riêng; **không push hoặc merge thẳng `main`** khi chưa kiểm tra tích hợp và thống nhất nhóm.

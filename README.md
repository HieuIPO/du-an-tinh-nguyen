# Cổng hoạt động tình nguyện sinh viên — Nhóm 2

Nhánh tích hợp `integration/backend-hieu` ghép backend Hậu/Huy và frontend Hiếu. Backend .NET 11 có một `ApplicationDbContext` cho xác thực, hoạt động, đăng ký, điểm danh, thông báo, phản hồi và báo cáo. Frontend Next.js 16 có các trang hai vai trò dùng API thật trong `DATA_MODE=api`; giao diện mẫu chỉ dành cho phát triển. **Đã kiểm tra source/build/unit tests và khởi động backend/frontend với SQLExpress database dùng một lần; kiểm thử end-to-end qua giao diện chưa chạy được vì công cụ Chrome DevTools chưa được cấp quyền điều hướng/nhấp trang.** Không xem đây là bản sẵn sàng triển khai production.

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

Yêu cầu .NET SDK 11.0.100 (`global.json`) và SQL Server. Các thông số kết nối, JWT và môi trường do backend cấu hình; dùng **cơ sở dữ liệu mới, rỗng, dành riêng cho development/test** trước khi bật chế độ tự khởi tạo dữ liệu. Không chạy seeder/EnsureCreated/migration trên cơ sở dữ liệu có dữ liệu người dùng. Các biến mẫu cho Docker nằm trong `.env.example`; không commit `.env` với mật khẩu. Khi backend chạy độc lập, chọn URL phù hợp với `DOTNET_API_URL` của frontend và tài khoản demo hợp lệ theo seeder hiện hành.

> [!WARNING]
> EF Core migration ban đầu chưa được tạo vì công cụ `dotnet-ef 11.0.0` không có sẵn và NuGet trực tuyến gặp lỗi TLS. `EnsureCreatedAsync()` chỉ phục vụ database development/test **mới và rỗng**, không nâng cấp schema đang dùng. Không triển khai production hoặc bật AutoMigrateAndSeed lên database hiện hữu trước khi nhóm tạo, kiểm thử và công bố migration an toàn. Docker daemon chưa chạy tại thời điểm kiểm chứng, nên Compose/image/healthcheck chưa được xác nhận bằng container thực tế. Chưa triển khai Azure hay dịch vụ có phí.

## Kiểm tra

```powershell
cd frontend
npm test
npm run lint
npm run typecheck
npm run build
```

Backend: `dotnet build Volunteer.slnx -c Release` và `dotnet test Volunteer.slnx -c Release` (SQLExpress integration test cần chuỗi kết nối test riêng và máy có SQL Server; theo cấu hình CI/backend cuối cùng). Cả hai nhóm test phải chạy lại sau khi ghép nhánh. Không suy diễn camera điện thoại/HTTPS hay luồng API thật đã kiểm thử từ unit test. Docker Compose và `frontend/Dockerfile` mới được chuẩn bị ở mức nguồn; daemon Docker không hoạt động nên chưa build/run image thực tế.

### Danh sách kiểm thử UI còn phải thực hiện

Khi bật quyền Chrome DevTools **điều hướng và tương tác**, khởi động backend trên SQLExpress database development **mới/rỗng, tên riêng**, dùng seeder trong `backend/Infrastructure/Persistence/Seed/VolunteerDbSeeder.cs`, rồi chạy frontend `DATA_MODE=api` trỏ tới backend. Trên trình duyệt kiểm tra:

- Đăng nhập sinh viên/BTC, hồ sơ, tìm kiếm/chi tiết, tạo và sửa hoạt động; từ chối truy cập sai vai trò/đơn vị.
- Đăng ký → duyệt → điểm danh QR hoặc thủ công → chốt giờ → lịch sử; kiểm tra 409 khi thao tác sai trạng thái.
- Thông báo/chuyển đã đọc, phản hồi điều kiện đủ/chưa đủ, báo cáo và tải XLSX; trạng thái rỗng/lỗi, chiều rộng điện thoại.
- Gia hạn/đăng xuất khi access token hết hạn; thu hồi refresh token và cảnh báo đăng xuất cục bộ khi backend không xác nhận.

Camera thiết bị thật cần HTTPS/quyền camera/BarcodeDetector; nếu môi trường không có, đánh dấu **chưa kiểm chứng**, không dùng các kiểm thử giả lập để khẳng định camera hoạt động.

## Phạm vi và an toàn phiên

- Sinh viên: đăng nhập/đăng ký, hồ sơ, tìm và đăng ký hoạt động, điểm danh QR hoặc nhập mã, lịch sử giờ, thông báo, phản hồi sau khi được chốt.
- Ban tổ chức: tạo/sửa hoạt động thuộc đơn vị, duyệt đơn, quản lý phiên QR/điểm danh/chốt giờ, thông báo, phản hồi và báo cáo/XLSX.
- Session API dùng cookie HttpOnly; quyền và sở hữu do backend kiểm tra. Khi access hết hạn, người dùng chủ động gia hạn bằng POST. Đăng xuất cố thu hồi refresh token trên backend; nếu không xác nhận được, trình duyệt xóa cookie và hiện cảnh báo chỉ đăng xuất cục bộ.
- `DATA_MODE=mock` chỉ cho phép xem trước trong `NODE_ENV=development`, không có ghi dữ liệu; production không chấp nhận cookie demo.

Các giao diện và hợp đồng nằm trong `frontend/src/app`, `frontend/src/components`, `frontend/src/lib`; backend tại `backend/`. Gửi PR từ nhánh riêng; **không push hoặc merge thẳng `main`** khi chưa kiểm tra tích hợp và thống nhất nhóm.

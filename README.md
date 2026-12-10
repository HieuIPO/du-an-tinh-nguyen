# Cổng hoạt động tình nguyện sinh viên — Nhóm 2

Nhánh tích hợp `integration/backend-hieu` ghép backend Hậu/Huy và frontend Hiếu. Backend .NET 11 có một `ApplicationDbContext` cho xác thực, hoạt động, đăng ký, điểm danh, thông báo, phản hồi và báo cáo. Frontend Next.js 16 có các trang hai vai trò dùng API thật trong `DATA_MODE=api`; giao diện mẫu chỉ dành cho phát triển. **Đã build/test và kiểm thử một số luồng end-to-end qua giao diện `/browser` tích hợp với SQLExpress database dùng một lần.** Đã kiểm tra đăng nhập hai vai trò, phân quyền, hồ sơ, hoạt động, đăng ký/duyệt/từ chối, điểm danh QR thủ công, thông báo, phản hồi và tải XLSX. Chưa kiểm tra toàn bộ tình huống; không xem đây là bản sẵn sàng triển khai production.

**Theo dõi việc đã làm/chưa làm:** [Tiến độ tích hợp dự án](docs/TIEN_DO_DU_AN.md). Cập nhật checklist này khi hoàn tất một việc và ghi kèm bằng chứng kiểm thử.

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
> Ghi chú cũ (04/12) về việc chưa có migration và Docker daemon chưa chạy đã được thay thế bởi các lần kiểm chứng sau. Migration `InitialCreate` đã có và đã áp trên **DB thử mới**; chưa kiểm đường nâng cấp/rollback trên DB có dữ liệu sẵn, nên không bật AutoMigrateAndSeed với DB người dùng trước khi sao lưu và thử nâng cấp an toàn. Ngày 10/12, bản sao cô lập từ Compose đã ghim SQL 2025 CU1 đạt SQL/backend health, UI đăng ký–duyệt và dữ liệu còn qua restart; **chưa chạy Compose nguyên bản với tên/volume cố định**, chưa triển khai Azure hay dịch vụ có phí.

## Kiểm tra

```powershell
cd frontend
npm test
npm run lint
npm run typecheck
npm run build
```

Backend: `dotnet build Volunteer.slnx -c Release` và `dotnet test Volunteer.slnx -c Release` (SQLExpress integration test cần chuỗi kết nối test riêng và máy có SQL Server; theo cấu hình CI/backend cuối cùng). Cả hai nhóm test phải chạy lại sau khi ghép nhánh. Không suy diễn camera điện thoại/HTTPS hay luồng API thật đã kiểm thử từ unit test. Ở lần ghi ban đầu, Docker Compose và `frontend/Dockerfile` mới được chuẩn bị ở mức nguồn vì daemon Docker chưa hoạt động. **Cập nhật 10/12/2026:** trong worktree thử riêng, Compose đã ghim SQL Server 2025 CU1 và bản sao cô lập đạt health, kiểm thử UI đăng ký/duyệt cùng dữ liệu còn qua restart; chưa chạy Compose nguyên bản trên volume cố định hoặc merge vào `main` (xem [nhật ký Docker Compose](docs/KIEM_THU_DOCKER_COMPOSE_2026-12-09.md)).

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

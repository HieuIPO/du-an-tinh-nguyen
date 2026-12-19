# Cổng hoạt động tình nguyện sinh viên — Nhóm 2

Khung dự án để Hiếu làm frontend và Hậu tiếp tục backend. Frontend hiện có giao diện thiết kế lại cho hai không gian Sinh viên/Ban tổ chức, dữ liệu minh họa, điều hướng và các màn biểu mẫu/báo cáo. **Chưa có đăng nhập JWT/API/nghiệp vụ thật; thao tác lưu, duyệt, gửi, điểm danh và xuất dữ liệu chưa hoạt động.**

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

```text
backend/
  Domain/          # Hậu tạo project nghiệp vụ miền
  Application/     # Use case/interface, phụ thuộc Domain
  Infrastructure/  # EF, repository, dịch vụ cài interface
  WebAPI/          # Controller, DI, auth, middleware
frontend/
  src/app/         # App Router: auth, SV, BTC, form tạo/sửa mẫu, error/loading/404
  src/components/  # Header/sidebar, card hoạt động, bảng, form, màn phụ, trạng thái
  src/data/        # Dữ liệu mẫu, không phải dữ liệu Trường
  src/lib/server/  # Session demo và adapter API server-only
  src/types/       # DTO hợp đồng đề xuất
  tests/           # Unit tests logic nền
tests/backend/     # Hậu/Huy tạo test backend sau
docs/              # Phạm vi khung, API, bàn giao và kiểm chứng
global.json        # SDK .NET11.0.100 cho bước backend
```

## Kiểm tra

```powershell
cd frontend
npm test
npm run lint
npm run typecheck
npm run build
```

Backend: `dotnet build Volunteer.slnx -c Release` và `dotnet test Volunteer.slnx -c Release` (SQLExpress integration test cần chuỗi kết nối test riêng và máy có SQL Server; theo cấu hình CI/backend cuối cùng). Cả hai nhóm test phải chạy lại sau khi ghép nhánh. Không suy diễn camera điện thoại/HTTPS hay luồng API thật đã kiểm thử từ unit test. Docker Compose và `frontend/Dockerfile` mới được chuẩn bị ở mức nguồn; daemon Docker không hoạt động nên chưa build/run image thực tế.

### Kết quả kiểm thử UI và phần còn lại

Dùng trình duyệt tích hợp `/browser` (Chrome DevTools MCP riêng hiện không cung cấp công cụ điều hướng/tương tác), khởi động backend trên SQLExpress database development **mới/rỗng, tên riêng**, dùng seeder trong `backend/Infrastructure/Persistence/Seed/VolunteerDbSeeder.cs`, rồi chạy frontend `DATA_MODE=api` trỏ tới backend. Phiên E2E ngày 04/12/2026 đã kiểm tra qua giao diện trên `http://127.0.0.1:3000` (desktop và 375px):

- Đã đạt: đăng nhập SV/BTC, profile lưu và tải lại, tìm kiếm/chi tiết, tạo/sửa hoạt động, chặn sai vai trò và sửa hoạt động khác đơn vị; đăng ký → duyệt/từ chối → điểm danh QR bằng mã dự phòng hoặc thủ công; thông báo/chuyển đã đọc, lịch sử, phản hồi, báo cáo và tải XLSX (chỉ xác minh tải tệp, chưa kiểm tra nội dung workbook). Trạng thái rỗng, đầu vào đăng nhập/mã QR sai và giao diện 375px đã thử. Nút đăng ký sau thành công, nhãn đơn, bảng tổng quan đúng đơn vị, checklist hoạt động đã chốt và textarea đã sửa rồi kiểm lại bằng trình duyệt.
- Giới hạn: hoạt động tương lai không thể chốt hợp lệ nên chưa kiểm tra chốt mới từ đầu đến cuối; hoạt động đã chốt sẵn chỉ xác minh khóa thao tác/lịch sử. Chưa thử nộp tạo tài khoản mới; chưa kiểm tra E2E hết hạn access token/gia hạn/đăng xuất khi backend từ chối thu hồi. Camera thiết bị thật chưa kiểm tra; `BarcodeDetector` không hỗ trợ trong webview, mã dự phòng nhập tay đã hoạt động. Chưa bao phủ mọi tình huống 401/403/409 qua UI; thông báo ngăn đăng ký trùng và guard thời gian đã xác minh.

Các nút ghi dữ liệu bị tắt có chủ ý. Các module đã có giao diện minh họa theo bộ thiết kế chung; không tính là chức năng nghiệp vụ hoàn thành. Ảnh và logo trong `frontend/public/volunteer` được sao chép từ `volunteer_assets` do người dùng cung cấp (ảnh crop từ mockup, không phải ảnh gốc độ phân giải cao). Xem [phạm vi](docs/PHAM_VI_KHUNG.md) và [kiểm chứng](docs/walkthrough.md).

## Phạm vi và an toàn phiên

- Sinh viên: đăng nhập/đăng ký, hồ sơ, tìm và đăng ký hoạt động, điểm danh QR hoặc nhập mã, lịch sử giờ, thông báo, phản hồi sau khi được chốt.
- Ban tổ chức: tạo/sửa hoạt động thuộc đơn vị, duyệt đơn, quản lý phiên QR/điểm danh/chốt giờ, thông báo, phản hồi và báo cáo/XLSX.
- Session API dùng cookie HttpOnly; quyền và sở hữu do backend kiểm tra. Khi access hết hạn, người dùng chủ động gia hạn bằng POST. Đăng xuất cố thu hồi refresh token trên backend; nếu không xác nhận được, trình duyệt xóa cookie và hiện cảnh báo chỉ đăng xuất cục bộ.
- `DATA_MODE=mock` chỉ cho phép xem trước trong `NODE_ENV=development`, không có ghi dữ liệu; production không chấp nhận cookie demo.

Các giao diện và hợp đồng nằm trong `frontend/src/app`, `frontend/src/components`, `frontend/src/lib`; backend tại `backend/`. Gửi PR từ nhánh riêng; **không push hoặc merge thẳng `main`** khi chưa kiểm tra tích hợp và thống nhất nhóm.

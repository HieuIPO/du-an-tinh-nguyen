# Website tình nguyện sinh viên — Nhóm 2

Khung dự án để Hiếu làm frontend và Hậu tiếp tục backend. Frontend hiện có giao diện thiết kế lại cho hai không gian Sinh viên/Ban tổ chức, dữ liệu minh họa, điều hướng và các màn biểu mẫu/báo cáo. **Chưa có đăng nhập JWT/API/nghiệp vụ thật; thao tác lưu, duyệt, gửi, điểm danh và xuất dữ liệu chưa hoạt động.**

## Chạy frontend

Cách nhanh trên máy đã chuẩn bị: mở PowerShell ở thư mục này, chạy `./Start-Frontend.ps1`. Script dùng Node portable của máy nếu có, không cài lại Node hoặc thay cấu hình hệ thống. Có thể chọn cổng khác: `./Start-Frontend.ps1 -Port 3100`.

Cài Node **26.14.0** (xem `.nvmrc`). Từ thư mục này:

```powershell
cd frontend
Copy-Item .env.example .env.local
npm ci
npm run dev
```

Mở http://127.0.0.1:3000, chọn “Xem giao diện Sinh viên” hoặc “Xem giao diện Ban tổ chức”. Không cần mật khẩu. Demo chỉ bật khi `NODE_ENV=development` và `DATA_MODE=mock`; production luôn từ chối cookie preview. Nếu cổng3000 bận, dùng URL Next in ra trên terminal.

Thư mục `work/runtime-node` bên ngoài repo là Node portable của máy chuẩn bị, không cần gửi nhóm. Thành viên cài Node theo `.nvmrc`; npm/lockfile đi cùng code, không gửi `node_modules`.

## Cấu trúc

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
npm run lint
npm run typecheck
npm test
npm run build
```

`npm run start` chạy bản production, **không có đăng nhập demo**. Trước khi triển khai phải hoàn tất xác thực JWT; không nới gate demo để thay cho auth thật.

## Nhận việc tiếp

- Hiếu giữ `src/app`, layout/component và CSS. Hân làm nhánh sửa UI nhỏ sau khi bản nền chạy.
- Hậu đọc [bàn giao backend](docs/BAN_GIAO_BACKEND.md), tạo solution/project .NET11, auth/role và nghiệp vụ. Các thư mục BE hiện chỉ được giữ bằng `.gitkeep`, chưa có project C#.
- Huy giữ EF/migration/seed, API hoạt động/thông báo/phản hồi/Excel/thống kê, hạ tầng.
- Thịnh bổ sung script/test, không thay đổi hợp đồng hoặc seed chính.
- `.env.local`, secret, `node_modules`, `.next` không đưa lên Git. Repo nhóm: [HieuIPO/du-an-tinh-nguyen](https://github.com/HieuIPO/du-an-tinh-nguyen), nhánh chung `main`.

Mỗi thành viên dùng nhánh riêng theo [hướng dẫn làm việc nhóm](docs/LAM_VIEC_NHOM.md), gửi Pull Request vào `main` để ghép. Frontend checks chạy khi push `main` hoặc khi mở/cập nhật Pull Request vào `main`.

Các nút ghi dữ liệu bị tắt có chủ ý. Các module đã có giao diện minh họa theo bộ thiết kế chung; không tính là chức năng nghiệp vụ hoàn thành. Ảnh và logo trong `frontend/public/volunteer` được sao chép từ `volunteer_assets` do người dùng cung cấp (ảnh crop từ mockup, không phải ảnh gốc độ phân giải cao). Xem [phạm vi](docs/PHAM_VI_KHUNG.md) và [kiểm chứng](docs/walkthrough.md).

Cấu hình ESLint10 dùng plugin trực tiếp để tránh peer legacy của config tổng hợp; xem [ghi chú tooling](docs/TOOLING.md).

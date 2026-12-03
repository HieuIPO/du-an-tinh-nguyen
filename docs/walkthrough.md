# Bàn giao khung, ngày 03/12/2026

## Đã có

- Cây backend Domain/Application/Infrastructure/WebAPI, tests/backend và tài liệu giao việc; chưa sinh project C#.
- Frontend Next16.5.0, React/React DOM19.3.1, TypeScript6.0.3, Node26.14.0; lockfile và ESLint đồng bộ.
- Login/register UI, preview đúng hai vai trò, layout/menu desktop/mobile, danh sách tìm/lọc và chi tiết hoạt động mẫu.
- Route/khung cho các module còn lại, loading/error/not-found; nút nghiệp vụ ghi dữ liệu bị tắt rõ ràng.
- API adapter server-only, DTO và hợp đồng bàn giao; script Start-Frontend.ps1 và workflow kiểm frontend.

## Kiểm chứng đã chạy

| Kiểm tra | Kết quả |
| --- | --- |
| Node portable | 26.14.0, archive đối chiếu SHA256 với SHASUMS chính thức; không thay Node hệ thống26.13.0 |
| RED→GREEN | Foundation tests ban đầu lỗi do chưa có implementation, sau triển khai5/5 nhóm test đạt |
| Unit | Demo development/opt-in, role invalid, đích redirect cố định, tìm tiếng Việt và URL backend;5 tests đạt |
| Lint/typecheck/build | Đạt trên bộ phiên bản pin; không dùng next lint, không bỏ qua lỗi type |
| Dependency graph | Cài sạch cho thấy config-next kéo ba plugin legacy không nhận ESLint10; ESLint9 lại hết hỗ trợ. Giữ ESLint10.16.0, dùng trực tiếp @next/eslint-plugin-next16.5.0, typescript-eslint8.74.0 và React Hooks7.1.1, @eslint/js10.0.1/globals17.15.0. Không force/legacy-peer-deps; giữ Next/React/TS đã chốt |
| npm audit | 0 vulnerabilities ở thời điểm kiểm; không xem đây là bảo đảm an toàn tuyệt đối |
| Browser desktop | Chrome headless1440×1000: chưa preview bị chuyển login, role SV/BTC hoạt động,3 hoạt động SV và2 của BTC; search không dấu/empty/reset; chi tiết có nút disabled |
| Browser mobile | 320×820: không tràn ngang trang, menu native details điều hướng được; bảng nằm trong vùng cuộn |
| Role guard | SV truy cập BTC được chuyển về đúng không gian; preview/logout qua server action |
| Production | Chèn cookie preview organizer vẫn bị chuyển login; không có nút mở preview |
| Console | Lượt duyệt sạch sau hydration có0 console error/pageerror |
| Review độc lập | Không có finding thực chất trong phạm vi scaffold; bổ sung walkthrough theo điểm kiểm giao hàng |

Ảnh kiểm giao diện được giữ ở work/frontend-desktop.png, frontend-mobile.png và frontend-organizer.png trong thư mục cuoi_ki của máy chuẩn bị; không cần các ảnh này để chạy app.

Với notFound() khi trang đã streaming, Next có thể trả HTTP200 kèm UI không tìm thấy và noindex. Kiểm trường hợp activity ID sai bằng UI đúng, không tự kết luận API404 đã được thực hiện. API404 thật là việc backend.

## Security verification

SecureCoder sidecar `~/.securecoder/api.json` và biến SECURECODER_API_PORT đều không có. Theo Step0 của hai skill, dependency/source scanner được skip; **không có kết quả SecureCoder scan đã pass**. npm audit là thông tin bổ sung, không thay scanner đó.

Manual review: strict role parser, development-only demo, production fail closed, chỉ path redirect cố định, server action framework kiểm Origin, cookie HttpOnly/SameSite trong dev, dữ liệu mẫu không chứa tài khoản thật; không localStorage token, không secret phía client, không dangerouslySetInnerHTML. Fetch adapter giới hạn HTTP(S)/origin cấu hình và path /api/v1, no-store, không đưa stack/token vào thông báo tự tạo.

Preview cookie không ký là lựa chọn có giới hạn: chỉ chọn giao diện/dữ liệu giả khi development. Phải thay toàn bộ đường này bằng JWT/session server xác minh trước khi có dữ liệu thật. Việc xác thực thật, refresh/rotation/revoke, CSRF cho mutation thật và quyền từng tài nguyên chưa được triển khai hoặc nghiệm thu.

## Cần làm tiếp

Hậu tạo solution/.csproj với SDK11.0.100 và auth/nghiệp vụ. Huy tạo EF/migration/seed/API hỗ trợ. Hiếu thay mock bằng service API, hoàn thiện form/thao tác. Chưa có đăng ký/duyệt/QR/Excel/phản hồi thật, database, Docker hoặc cloud deployment. Khi đưa repo lên GitHub, trạng thái workflow từ GitHub Actions là bằng chứng riêng, không thay thế kiểm thử nghiệp vụ backend.

Next config hiện dùng Node server thông thường để npm run build/start hoạt động. Khi Huy làm Docker có thể chuyển output standalone và chuẩn bị entry/copy static phù hợp; không chỉ đổi output rồi tiếp tục dùng entry cũ.

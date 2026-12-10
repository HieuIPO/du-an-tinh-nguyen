# Bàn giao giấy xác nhận thử nghiệm cho Hậu

Trạng thái: mã nguồn bàn giao ở nhánh `handoff/hau-certificates-20261210`, **chưa ghép main, chưa sẵn sàng chạy chung**. Sau khi nhánh được đẩy lên remote, Hậu lấy về bằng `git fetch origin handoff/hau-certificates-20261210` rồi `git switch --track origin/handoff/hau-certificates-20261210` trong bản sao sạch hoặc worktree mới; không checkout đè lên thay đổi chưa commit. Migration additive đã được tạo và chỉ thử trên DB SQL mới mang GUID; runtime web an toàn vẫn còn thiếu. Không truy cập DB hiện hữu để kiểm thử.

## Điểm tích hợp blockchain về sau

Sau khi Ban tổ chức chốt hoạt động, tài khoản sinh viên (chính chủ) hoặc Ban tổ chức cùng đơn vị có thể gọi `POST /api/v1/registrations/{registrationId}/certificate`. Backend kiểm tra hoạt động Completed + FinalizedAt, đăng ký Approved, điểm danh Present, RecordedHours > 0; trả metadata `{ id, registrationId, version: 1, sha256, issuedAt }`. Yêu cầu lặp trả **cùng ID và cùng phiên bản**, không tạo lại PDF.

Tài khoản có quyền gọi `GET /api/v1/certificates/{id}/file` với bearer token để tải PDF **đúng byte đã lưu** (`Content-Type: application/pdf`, `Cache-Control: private, no-store`, tên tệp theo GUID). `sha256` là chuỗi 64 ký tự hex chữ thường tính bằng SHA-256 trên byte PDF nguyên bản. Hậu có thể dùng cặp `id` + `sha256` làm ranh giới kỹ thuật để xác nhận ngoài chuỗi; không đưa tên sinh viên, mã sinh viên hay nội dung PDF lên blockchain công khai. Nếu tương lai cần sửa thông tin, phải có quy trình cấp phiên bản mới, tuyệt đối không ghi đè byte phiên bản đã cấp.

Bố cục PDF cấp **mới** đã đổi sang kiểu văn bản hành chính với Noto Serif, quốc hiệu/tiêu ngữ và dấu “BẢN THỬ NGHIỆM”; các giấy đã cấp trước đó giữ **đúng byte PDF ban đầu**, mã/hash không đổi, không tự tạo lại từ template mới. Không dùng khung chữ ký hoặc con dấu giả.

**Không có** smart contract, thao tác ghi/đọc chuỗi, trang xác minh công khai, QR xác minh hoặc khẳng định blockchain đã xác nhận trong nhánh này. PDF ghi rõ là bản thử nghiệm hệ thống, **không phải giấy tờ chính thức của nhà trường**; không có con dấu/chữ ký. Chưa công bố API metadata/PII công khai. Nếu Hậu cần API nội bộ cho bộ xác nhận, phối hợp sau để thiết kế quyền tối thiểu, không tự mở endpoint public.

## Kiểm thử và migration an toàn

Chạy build/test với SDK phù hợp mà không khởi chạy web. Test SQL chỉ nhận `VOLUNTEER_TEST_SQL_SERVER=.\SQLEXPRESS`, tạo tên DB GUID riêng và xóa DB thử đó trong `finally`; kiểm tra tên SQL Server local trước khi chạy. Không đặt `ConnectionStrings__DefaultConnection` đến DB hiện hữu, không bật `Database__AutoMigrateAndSeed` cho DB có dữ liệu. Khi cần thử migration thủ công, tạo một DB mới rỗng với tên GUID, xác minh chuỗi kết nối trỏ đúng DB thử rồi mới áp migration; sao lưu và thử quy trình riêng trước bất kỳ nâng cấp DB thật nào. Xem thêm `docs/CHAY_LOCAL_AN_TOAN.md`.

## Kiểm chứng còn chặn

Test backend non-SQL 68/68 sau thay bố cục (trước đó 67/67), SQL 4/4 trước thay bố cục trên các DB GUID mới và frontend 71/71 + lint/typecheck/build đã qua. Migration `20261210143906_AddParticipationCertificates` chỉ thêm bảng và `has-pending-model-changes` báo không còn drift; test SQL thử 8 lượt cấp đồng thời ra cùng ID/hash, đúng một bản ghi, byte PDF tải lại giữ nguyên. Reviewer đọc migration/test chấp thuận; không có nghĩa đã thử giao diện thật. Render PDF mẫu A4 và trích xuất chữ Việt đã qua; kiểm tra hình ảnh thủ công trong trình xem của người dùng, chạy QuestPDF trong Linux container và giao diện thực tế chưa hoàn thành. .NET/ASP.NET runtime portable đang là 11.0.0, cần bản vá >=11.0.1 trước khi mở backend làm giao diện; không coi bản PDF mẫu là giấy cấp thực tế.

# Tiến độ tích hợp dự án tình nguyện

**Cập nhật:** 04/12/2026 · **Phạm vi:** nhánh `integration/backend-hieu`, tại commit nền `4a58d2f` (trước khi thêm tài liệu này). Đây là tiến độ **phần tích hợp backend Hậu–Huy và frontend Hiếu**, không phải xác nhận toàn bộ đồ án/việc của từng thành viên đã xong. Chưa push hoặc merge vào `main`.

## Đã làm và có bằng chứng

- [x] Gộp lịch sử hai nhánh backend Hậu/Huy trên worktree riêng; thống nhất một `ApplicationDbContext`, schema và hợp đồng API. Giữ luồng xác thực, đăng ký, duyệt, điểm danh, chốt giờ; bổ sung truy vấn hoạt động, thông báo, phản hồi, báo cáo và XLSX.
- [x] Nối frontend Hiếu với API thật cho hai vai trò bằng BFF/cookie HttpOnly; mock chỉ để xem trước trong development. Có trang hoạt động/hồ sơ, đăng ký/duyệt, điểm danh QR hoặc thủ công, lịch sử, thông báo, phản hồi, báo cáo và quản lý hoạt động.
- [x] Kiểm tra backend Release build **0 warning/0 error**, non-SQL **59/59**, SQLExpress **3/3**. Sau đó backend không thay đổi.
- [x] Kiểm tra frontend Node 26 **61/61 test**, lint, typecheck và production build đều đạt sau các bản sửa E2E.
- [x] Kiểm thử giao diện bằng `/browser` với backend thật và **database SQLExpress dùng một lần**: đăng nhập hai vai trò/guard, hồ sơ lưu lại, tìm–tạo–sửa hoạt động, đăng ký/duyệt/từ chối, điểm danh bằng mã QR nhập tay và điểm danh thủ công, thông báo đã đọc, lịch sử/phản hồi, tải tệp XLSX, trạng thái rỗng và mobile 375px. Có kiểm tra guard trùng đăng ký/hoạt động tương lai; **không coi đây là bao phủ toàn bộ trường hợp lỗi**.
- [x] Sửa và kiểm lại 5 lỗi UI tại commit `4a58d2f`: bảng tổng quan BTC dùng dữ liệu đúng đơn vị thay vì mock; textarea mô tả rộng và không chồng nhãn; checklist hoạt động đã chốt không tự mâu thuẫn; nhãn trạng thái đơn tiếng Việt; nút đăng ký biến mất ngay sau thành công. Review độc lập không thấy Critical/Important trong phạm vi sửa.
- [x] Dừng hai server thử nghiệm và xóa **chỉ** database tạm `VolunteerDb_E2E_f44b9875cb52`; truy vấn xác nhận không còn DB đó. Không đụng `VolunteerDb` hiện có.

## Cần làm / chưa kiểm chứng

- [ ] **Chặn production — Migration EF Core:** tạo initial migration từ schema hợp nhất, kiểm tra nâng cấp/rollback trên DB riêng rồi mới cân nhắc dữ liệu thật. `dotnet-ef 11.0.0` chưa cài được vì NuGet TLS/`NU1301`. `EnsureCreatedAsync()` chỉ dùng trên DB dev/test mới, rỗng; không chạy trên DB có dữ liệu.
- [ ] **Docker runtime:** Compose mới kiểm tra cú pháp; cần bật Docker daemon rồi build image, chạy container/healthcheck và kiểm tra kết nối frontend–backend–SQL.
- [ ] **E2E còn thiếu:** camera phần cứng/HTTPS và quyền thiết bị (`BarcodeDetector` không hỗ trợ trong webview); chốt giờ một hoạt động đang diễn ra từ đầu đến cuối (hoạt động seed tương lai bị guard thời gian, không được đổi đồng hồ/DB để vượt); nộp tạo tài khoản mới; hết hạn access token → refresh/logout/thu hồi khi backend lỗi; bao phủ thêm các tình huống 401/403/409 qua UI.
- [ ] **Kiểm nội dung XLSX:** trình duyệt xác nhận tải được tệp, chưa mở/đối chiếu số liệu workbook sau E2E.
- [ ] **Trước khi merge/release:** giải quyết các chặn trên, chạy lại test sau thay đổi, review PR, thống nhất nhóm; **không push/merge/deploy trả phí** nếu chưa được yêu cầu.
- [ ] **Việc ngoài phạm vi đã khảo sát:** báo cáo môn học, phân công Thịnh/Hân và nghiệm thu Azure chưa có bằng chứng kiểm tra trong phiên tích hợp này; cần người phụ trách xác nhận riêng, không tự đánh dấu hoàn thành.

## Thứ tự tiếp theo đề xuất

1. Gỡ vướng NuGet theo kênh hợp lệ, tạo/kiểm migration trên database mới; không áp vào dữ liệu hiện hữu.
2. Chạy Docker và kiểm tra container/runtime khi daemon khả dụng.
3. Bổ sung kịch bản E2E thiếu bằng thiết bị và dữ liệu thử hợp lệ; ghi rõ cái nào vẫn bị chặn bởi thời gian/quyền.
4. Đối chiếu báo cáo/đồ án toàn nhóm với người phụ trách rồi mới chuẩn bị PR/merge.

## Cách cập nhật file này

Sau mỗi phiên làm việc, sửa ngày cập nhật và từng ô checkbox **chỉ khi có bằng chứng**; ghi commit, lệnh test/kết quả hoặc kịch bản UI và giới hạn còn lại. Nếu thay đổi code, cập nhật [README](../README.md) và tài liệu liên quan; tránh dùng chỉ bản ghi trong chat làm nguồn tiến độ. Kế hoạch kỹ thuật gốc ở [kế hoạch tích hợp](superpowers/plans/2026-12-04-backend-hieu-integration.md) là kế hoạch triển khai, **không phải trạng thái hoàn thành hiện tại**. Các hướng dẫn nhánh Huy có thể mô tả hợp đồng cũ; ưu tiên mã/test của nhánh tích hợp để xác nhận hợp đồng đang chạy.

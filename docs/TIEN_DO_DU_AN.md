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

## Phiên kiểm chứng bổ sung 04/12/2026 (20:57–20:59, giờ Việt Nam)

- **Đạt ở mức kiểm tra mã:** frontend Node 26.14.0 chạy `npm test` **61/61**, `npm run lint`, `npm run typecheck`, `npm run build` đều exit 0. Backend SDK 11.0.100 chạy `dotnet build Volunteer.slnx -c Release --no-restore` **0 warning/0 error** và `dotnet test Volunteer.slnx -c Release --no-restore --filter 'FullyQualifiedName!~SqlServerIntegrationTests'` **59/59**. Đây không phải bằng chứng E2E mới hoặc SQL integration test mới.
- **Bị chặn — E2E API/DB:** chạy backend Development với connection string override chỉ trỏ DB thử mới `VolunteerDb_E2E_20261204_A9F43`, không dùng `VolunteerDb` mặc định. Khởi động thất bại trước khi lắng nghe: SQL Server instance `MSI\MSSQLSERVER01` không truy cập được (`SqlException` error 26 ở `EnsureCreatedAsync`). Không có bằng chứng DB thử đã được tạo; không thay đổi DB hiện hữu. Frontend `DATA_MODE=api` trên `http://127.0.0.1:3000` đã mở qua trình duyệt, chỉ hiện error boundary “Chưa thể mở nội dung” / “Không thể kết nối backend”; không đăng ký tài khoản hoặc thực hiện nghiệp vụ. Đã dừng frontend.
- **Bị chặn — Docker runtime:** `docker version` không kết nối được daemon Docker Desktop Linux (`dockerDesktopLinuxEngine` pipe không tồn tại); chưa build/chạy container. **Chưa thử** camera thật/HTTPS, luồng chốt giờ trọn vẹn, 401/403/409 trên UI, và nội dung XLSX trong phiên này; các checkbox bên dưới giữ nguyên.
- **Hồ sơ:** có `docs/KE_HOACH_QUAN_LY_DU_AN.md` (WBS/UCP/CPM/PERT/Gantt), còn nhiều ô `[điền]`. Chưa thấy trong repo các tệp minh chứng riêng cho charter, khảo sát người thật, 15 user story, RACI/Tuckman, sổ rủi ro bản chính hoặc slide; không kết luận tài liệu lưu ngoài repo chưa được làm.

## Phiên kiểm chứng E2E bổ sung 04/12/2026 (21:10–21:20, giờ Việt Nam)

- **Đã gỡ chặn kết nối SQL ở môi trường thử:** máy này có instance `SQLEXPRESS` đang chạy; backend Development với `Server=.\SQLEXPRESS` đã tạo schema/seed **database thử mới, tách biệt** `VolunteerDb_E2E_20261204_2109_C77B`, lắng nghe tại `http://127.0.0.1:5084`. Lỗi `MSI\MSSQLSERVER01` của phiên 20:57 chỉ do dùng sai tên máy/instance; không cần dùng `VolunteerDb` mặc định. Database thử được giữ lại để tái hiện, chưa xóa.
- **Đạt qua giao diện với backend thật:** tạo SV thử `E2E26C77B01`, đăng nhập đúng vai trò, hồ sơ lớp/khoa/số điện thoại lưu và còn sau tải lại; đăng xuất rồi vào trang SV bị chuyển về đăng nhập, sai mật khẩu hiển thị lỗi; sai vai trò bị chuyển về không gian đúng. Thử đăng ký trùng email và hoạt động đã duyệt cho thấy thông báo xung đột. SV đăng ký hoạt động “Chủ nhật xanh”, BTC duyệt, SV thấy thông báo; BTC mở/đóng phiên QR, ghi điểm danh **thủ công có lý do và audit**, SV thấy trạng thái có mặt. Không đồng nhất chuyển hướng UI với việc đã đối chiếu HTTP 401/403; không đồng nhất tải lại trang với gia hạn access token.
- **Đối chiếu XLSX đã tải qua UI:** hai sheet `TongQuan`, `DanhSachSinhVien` chứa đúng tên hoạt động/đơn vị Unicode, 2 dòng SV (SV seed và SV thử), hồ sơ SV thử đã cập nhật. Tổng đăng ký **2**, duyệt **2**, có mặt **1**, vắng **0**, giờ ghi nhận **0** khớp màn hình báo cáo BTC; hoạt động **chưa chốt giờ** nên chưa thể kiểm số giờ khác 0. **Cần nhóm chốt hợp đồng báo cáo:** kế hoạch quản lý dự án mô tả XLSX *3 sheet*, tệp thực tế chỉ có *2 sheet*. Chưa tự coi đây là lỗi code khi chưa thống nhất yêu cầu.
- **Phát hiện UI cần xác nhận:** nút “Đăng ký tham gia” vẫn hiện trên trang chi tiết dù SV đã được duyệt; gửi lại bị chặn và báo “Đã đăng ký hoạt động”. Chưa sửa vì cần xác minh trạng thái hiển thị mong muốn.
- **Chưa kiểm chứng:** access token hết hạn → gia hạn và trường hợp backend từ chối thu hồi khi đăng xuất (unit test logic đã đạt không thay E2E); status HTTP 401/403/409 trực tiếp trên toàn bộ trường hợp; quét camera thật/HTTPS (`BarcodeDetector` không hỗ trợ trong webview); chốt giờ mới từ đầu đến cuối → giờ SV/feedback (hoạt động thử bắt đầu 13/12/2026, trước đó guard chặn chốt). Không đổi đồng hồ, DB hay guard để vượt thời gian nghiệp vụ. Docker/migration/hosting vẫn giữ trạng thái chưa kiểm ở phần dưới.

## Phiên sửa lỗi và kiểm chứng E2E trọn luồng 04/12/2026 (21:32–21:53, giờ Việt Nam)

- **Sửa lỗi UI nút đăng ký (TDD):** `frontend/src/lib/workflow-path.ts`, `frontend/src/lib/server/activities.ts`, `frontend/src/components/registration-controls.tsx`, `frontend/src/app/(portal)/workflow-actions.ts` và `frontend/src/app/(portal)/sinh-vien/hoat-dong/[id]/page.tsx`. Khi sinh viên đã có đơn `pending` / `approved` / `rejected`, trang chi tiết ẩn nút đăng ký và hiển thị trạng thái (cùng ghi chú duyệt/từ chối nếu có); khi đơn ở trạng thái `cancelled` và hoạt động còn mở/còn hạn/còn chỗ thì hiển thị nút `"Đăng ký lại"`. Sau khi dừng server dev, chạy lại kiểm tra sạch trong `frontend/`: `npm test` **66/66** (tăng 5 unit test mới trong `tests/workflow-path.test.ts`), `npm run lint`, `npm run typecheck`, `npm run build` đều exit 0.
- **E2E trọn luồng chốt giờ (`VolunteerDb_E2E_20261204_2109_C77B`, `http://127.0.0.1:3000`):**
  - **Phân quyền chéo đơn vị BTC:** tài khoản `btc.dtn@uni.edu.vn` truy cập hoạt động CLB Cộng đồng ở `/ban-to-chuc/diem-danh` bị chặn với `"Bạn không có quyền quản lý điểm danh hoạt động này."`; ở `/ban-to-chuc/hoat-dong/.../chinh-sua` nhận trang 404 an toàn.
  - **Tạo hoạt động & vòng đời đăng ký:** tạo `"Hoạt động kiểm thử chốt giờ E2E"` (`startsAt = 2026-12-04T21:44+07:00`, `expectedHours = 2.5`). SV `sv.chi@student.uni.edu.vn` đăng ký → tải lại trang ẩn nút và hiện `"Chờ duyệt"` → hủy ở `/sinh-vien/dang-ky` → quay lại chi tiết hiện `"Đăng ký lại"` → đăng ký lại và tải lại ẩn nút (`"Chờ duyệt"`) → BTC duyệt → trang chi tiết giữ ẩn nút (`"Đã duyệt"`).
  - **Điểm danh QR mã dự phòng & chốt giờ thật:** BTC mở phiên QR 15 phút; SV thử mã QR sai báo lỗi `"Mã QR không hợp lệ."`, nhập mã dự phòng hợp lệ điểm danh thành công (`Có mặt`), gửi lặp lần 2 báo đã điểm danh trước đó. Khi phiên QR còn mở, nút chốt bị khóa bởi điều kiện phiên mở; sau mốc `21:44` thực tế và bấm `"Đóng phiên QR"`, BTC chốt kết quả thành công và giao diện khóa thao tác chốt lặp/QR.
  - **Sau chốt giờ & đối chiếu XLSX (`2,5 giờ`):** SV thấy thông báo `"Đã chốt kết quả hoạt động"` (`2.50 giờ`), đánh dấu đã đọc; `/sinh-vien/lich-su` hiển thị tổng `2,5 giờ` / `1` hoạt động; gửi phản hồi 5 sao tiếng Việt thành công và tải lại khóa gửi trùng; BTC thấy phản hồi 5/5 và báo cáo `1` có mặt / `2,5 giờ`. Đọc trực tiếp file `.xlsx` tải từ UI xác nhận `TongQuan` (`Trang thai: completed`, `Da chot gio: Co`, `Tong gio tinh nguyen ghi nhan: 2.5`) và `DanhSachSinhVien` (`Lê Hoàng Chi`, `Co mat`, `2.5`) khớp UI.
- **E2E hết hạn phiên (`Jwt__AccessTokenMinutes=1`):**
  - Chờ hết hạn 1 phút, truy cập `/sinh-vien/ho-so` tự chuyển sang `/lam-moi-phien`; bấm `"Gia hạn phiên đăng nhập"` vào lại `/sinh-vien/hoat-dong` thành công.
  - Chờ hết hạn tiếp, vào `/lam-moi-phien` bấm `"Đăng xuất và xóa phiên trên trình duyệt"` khi backend đang chạy → về `/dang-nhap` bình thường (không có `?signedout=local`).
  - Chờ hết hạn lần 3 ở `/lam-moi-phien`, dừng backend rồi thử gia hạn → hiện thông báo lỗi an toàn `"Không thể xử lý yêu cầu lúc này. Vui lòng thử lại."`; bấm đăng xuất → chuyển về `/dang-nhap?signedout=local` kèm cảnh báo chưa xác nhận thu hồi ở máy chủ, và truy cập lại `/sinh-vien/hoat-dong` chuyển thẳng về `/dang-nhap` (đã xóa cả hai cookie).
- **Đã dừng hai server thử nghiệm.** Giữ lại DB thử `VolunteerDb_E2E_20261204_2109_C77B` để đối chiếu nếu cần; không thay đổi `VolunteerDb` mặc định.

## Phiên bổ sung Migration EF Core & XLSX 3 sheet 06/12/2026 (nhánh `feat/migration-excel-sheet3`)

- **Cài `dotnet-ef 11.0.0` cục bộ trong repo:** Khởi tạo `dotnet-tools.json` (`dotnet-ef` `11.0.0`, không thay đổi tool/SDK toàn hệ thống) và sinh Initial Migration `backend/Infrastructure/Persistence/Migrations/20261206021920_InitialCreate.cs` từ `ApplicationDbContext` hợp nhất (9 bảng).
- **Hoàn thiện Excel 3 sheet (`ActivityExportService`):** Bổ sung sheet thứ 3 `ThongKeKhoa` tổng hợp `Khoa`, `Lop`, `Tong dang ky`, `Da duyet`, `Co mat`, `Vang mat`, `Tong gio ghi nhan` khớp 100% với `TongQuan` và được bảo vệ chống formula injection.
- **Kiểm chứng sau chỉnh sửa:** `dotnet test Volunteer.slnx -c Release` đạt **62/62** (**0 warning/0 error**), gồm kiểm tra `HasPendingModelChanges() == false`, áp `InitialCreate` migration qua `MigrateAsync()` trên SQL Server `MSI\MSSQLSERVER01` và kiểm tra 3 sheet `.xlsx`.

## Cần làm / chưa kiểm chứng

- [x] **Migration EF Core (InitialCreate):** Đã cài `dotnet-ef 11.0.0` local manifest (`dotnet-tools.json`), sinh `20261206021920_InitialCreate.cs`, xác minh `HasPendingModelChanges() == false` và chạy `MigrateAsync()` thành công trên DB test tách biệt tại `MSI\MSSQLSERVER01`. *(Lưu ý: vẫn cần kiểm thêm nâng cấp trên DB có sẵn dữ liệu trước khi đưa lên production thật).*
- [ ] **Docker runtime:** Compose mới kiểm tra cú pháp; cần bật Docker daemon rồi build image, chạy container/healthcheck và kiểm tra kết nối frontend–backend–SQL.
- [ ] **E2E còn thiếu:** camera phần cứng/HTTPS và quyền thiết bị trên điện thoại thật (`BarcodeDetector` không hỗ trợ trong webview; đã kiểm mã QR dự phòng nhập tay). Các luồng nộp tạo tài khoản SV mới, trọn luồng chốt giờ thật (`2,5 giờ`) → thông báo/lịch sử/phản hồi, phân quyền chéo đơn vị và hết hạn access token 1 phút → gia hạn / đăng xuất / cảnh báo `signedout=local` khi backend ngắt đều đã kiểm chứng ở hai phiên E2E ngày 04/12/2026.
- [x] **Thống nhất hợp đồng XLSX (3 sheet):** Đã bổ sung sheet thứ 3 `ThongKeKhoa` vào `ActivityExportService` và `ActivityManagementAndExportTests` (`TongQuan`, `DanhSachSinhVien`, `ThongKeKhoa`), đồng bộ với mô tả 3 sheet trong `docs/KE_HOACH_QUAN_LY_DU_AN.md`.
- [ ] **Trước khi merge/release:** giải quyết các chặn trên, chạy lại test sau thay đổi, review PR, thống nhất nhóm; **không push/merge/deploy trả phí** nếu chưa được yêu cầu.
- [ ] **Việc ngoài phạm vi đã khảo sát:** báo cáo môn học, phân công Thịnh/Hân và nghiệm thu Azure chưa có bằng chứng kiểm tra trong phiên tích hợp này; cần người phụ trách xác nhận riêng, không tự đánh dấu hoàn thành.

## Thứ tự tiếp theo đề xuất

1. Gỡ vướng NuGet theo kênh hợp lệ, tạo/kiểm migration trên database mới; không áp vào dữ liệu hiện hữu.
2. Chạy Docker và kiểm tra container/runtime khi daemon khả dụng.
3. Bổ sung kịch bản E2E thiếu bằng thiết bị và dữ liệu thử hợp lệ; ghi rõ cái nào vẫn bị chặn bởi thời gian/quyền.
4. Đối chiếu báo cáo/đồ án toàn nhóm với người phụ trách rồi mới chuẩn bị PR/merge.

## Cách cập nhật file này

Sau mỗi phiên làm việc, sửa ngày cập nhật và từng ô checkbox **chỉ khi có bằng chứng**; ghi commit, lệnh test/kết quả hoặc kịch bản UI và giới hạn còn lại. Nếu thay đổi code, cập nhật [README](../README.md) và tài liệu liên quan; tránh dùng chỉ bản ghi trong chat làm nguồn tiến độ. Kế hoạch kỹ thuật gốc ở [kế hoạch tích hợp](superpowers/plans/2026-12-04-backend-hieu-integration.md) là kế hoạch triển khai, **không phải trạng thái hoàn thành hiện tại**. Các hướng dẫn nhánh Huy có thể mô tả hợp đồng cũ; ưu tiên mã/test của nhánh tích hợp để xác nhận hợp đồng đang chạy.

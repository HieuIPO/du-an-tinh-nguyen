# Rà soát tích hợp quy tắc nghiệp vụ và bàn giao kiểm thử Thịnh — 09/12/2026

## Phạm vi đã ghép

- Nhánh `fix/registration-capacity-finalize-end`: đơn `pending` không giữ chỗ; chỉ `approved` chiếm sức chứa, duyệt chỗ cuối vẫn khóa hoạt động; chốt chỉ từ `EndsAt`. Test thời gian dùng đồng hồ tiêm trong test, không đổi đồng hồ máy. Xem [tiến độ](TIEN_DO_DU_AN.md) và [báo cáo backend](handover-hau/Hau_CNW_BaoCaoBackend_v01.md).
- Giữ nguyên lịch sử nhánh `member/thinh-tests`: [checklist v01](NguyenTruongThinh_CongNgheWeb_ChecklistKiemThu_v01.md), [checklist v02](NguyenTruongThinh_CongNgheWeb_ChecklistKiemThu_v02.md), [minh chứng PDF](NguyenTruongThinh_CongNgheWeb_MinhChung_v01.pdf), [đề xuất script](NguyenTruongThinh_CongNgheWeb_DeXuatScript_v01.md), [dàn ý báo cáo CNW](NguyenTruongThinh_CongNgheWeb_BaoCao_v01.md), [dàn ý chất lượng QLDA](NguyenTruongThinh_QLDA_ChatLuong_v01.md), [rà soát rủi ro](NguyenTruongThinh_QLDA_RaSoatRuiRo_v01.md). **Đây là bàn giao tài liệu; nhánh Thịnh chưa thêm script/test mới.**

## Phân biệt bằng chứng lịch sử và hiện tại

- Checklist v02/PDF ghi phiên 07/12 trên `feat/migration-excel-sheet3`: 62 test tổng, 59 đạt và 3 lỗi do không truy cập được `MSI\MSSQLSERVER01`; lọc SQL còn 59/59. Đây là kết quả trên môi trường của Thịnh, **không phải kết quả bản tích hợp hiện tại**.
- Bản quy tắc mới trước khi ghép tài liệu đã chạy: 61/61 backend không SQL, 3/3 SQL trên `DESKTOP-8KFE6PU\SQLEXPRESS` với DB thử GUID riêng tạo/xóa theo log; frontend 66/66, lint/typecheck/build đạt. Sau khi ghép cần kiểm tra lại trên snapshot chung và ghi kết quả ở phần dưới.
- Audit package: ảnh Hiếu tự chạy `dotnet package list --project .\Volunteer.slnx --vulnerable --include-transitive --no-restore` trong PowerShell ngoài Antigravity cho biết 5 dự án không có package với lỗ hổng đã biết theo nguồn hiện tại; phiên công cụ trợ lý vẫn báo `PartialChain`/`NU1900` khi truy vấn NuGet.

## Cần xác nhận hoặc hoàn thiện, không tự đánh dấu đạt

1. **EX-01 (xuất Excel trước khi chốt):** [checklist v02](NguyenTruongThinh_CongNgheWeb_ChecklistKiemThu_v02.md) ghi giả định phải chặn, nhưng [dịch vụ xuất hiện tại](../backend/Infrastructure/Services/ActivityExportService.cs) cho phép BTC đúng đơn vị xuất báo cáo khi hoạt động chưa chốt. Hỏi Huy/nhóm có yêu cầu chặn không; chưa coi đây là bug đã chốt.
2. **EX-07 (số dòng danh sách):** checklist dự kiến bằng số `approved`, trong khi dịch vụ hiện lấy mọi đơn trừ `cancelled` (có thể gồm `pending`/`rejected`). Thống nhất hợp đồng Excel trước khi sửa code/test.
3. **Kiểm thử còn thiếu ở checklist v02:** PH-05, DL-01 và các ô `Chưa có test`/`Đạt một phần` cần Thịnh đối chiếu lại test hiện tại trước khi viết thêm; EX-06 có thể đã được bao phủ bởi test Excel hiện có nhưng chưa xác nhận đối chiếu từng chỉ tiêu theo checklist. Dàn ý CNW/QLDA chưa phải bản báo cáo cuối; ba rủi ro RR-T1..T3 còn thiếu điểm P/I và đánh giá nhóm.
4. **Điểm nghiệp vụ khác hai quy tắc vừa sửa:** tài liệu phạm vi gốc có thể đòi mọi đơn duyệt có kết quả trước chốt; code hiện tự ghi `absent`/0 giờ cho đơn chưa điểm danh lúc chốt. Cần nhóm giải nghĩa/ra quyết định riêng; chưa sửa trong nhánh này.
5. Các bản nháp báo cáo Hiếu trong worktree tích hợp cũ vẫn là tệp riêng chưa đưa vào Git, không bị ghép/ghi đè ở đây. `main` chưa được thay đổi bởi việc tích hợp này.

## Kiểm chứng snapshot chung

- Trên nhánh `integration/review-rules-thinh`, portable SDK 11 chạy `dotnet test Volunteer.slnx -c Release --no-restore --verbosity quiet` với `VOLUNTEER_TEST_SQL_SERVER=.\SQLEXPRESS` chỉ trong phiên lệnh: **64/64 đạt**, không bỏ qua; gồm 61 ca không SQL và 3 ca SQL đã được chạy trên instance thử. Có cảnh báo `NU1900` từ đường audit NuGet của phiên công cụ; không coi đó là audit thất bại của Hiếu.
- Frontend Node 26.14 chạy `npm test`: **66/66 đạt**; `npm run lint`, `npm run typecheck`, `npm run build` đều exit 0. SQL test dùng tên database riêng GUID và `EnsureDeletedAsync` trong `finally`; không truy cập `VolunteerDb` hay database E2E giữ lại.
- Đây là test tự động/source build trên snapshot ghép; **chưa có E2E giao diện mới** cho hai quy tắc sau thời điểm `EndsAt`, chưa có CI cho PR vào nhánh tích hợp.

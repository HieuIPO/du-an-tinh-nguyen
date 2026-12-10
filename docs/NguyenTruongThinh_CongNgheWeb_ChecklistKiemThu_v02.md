# Checklist kiểm thử bổ sung – Nguyễn Trường Thịnh (v02)

**Nguồn kết quả:** bộ test tự động có sẵn trong `tests/backend/Volunteer.Tests`, chạy ngày 07/12/2026 trên nhánh `feat/migration-excel-sheet3` (.NET SDK 11.0.100, Windows). Kết quả chạy: 62 test, 59 đạt, 3 lỗi (cùng nhóm `SqlServerIntegrationTests`, `SqlException error 26`, lỗi môi trường). Loại nhóm SqlServer: 59/59 đạt. Minh chứng: Hình 6 đến 9 trong `NguyenTruongThinh_CongNgheWeb_MinhChung_v01.pdf`.

**Phạm vi kết quả:** các ô "Đạt" dưới đây là kết quả của test tự động có sẵn, chưa phải thử thủ công trên hệ thống chạy thật. Ca nào chưa có test thì ghi rõ "Chưa có test", không ghi đạt.

| Mã | Chức năng | Endpoint | Điều kiện | Bước thực hiện | Kết quả mong đợi | Kết quả thực tế | Đạt? | Minh chứng |
|---|---|---|---|---|---|---|---|---|
| PH-01 | Phản hồi | POST /api/v1/activities/{id}/feedbacks | Sinh viên đã có mặt, hoạt động đã chốt giờ | Gửi phản hồi hợp lệ | 201, lưu thành công | 201, đúng rating, tên, nội dung | Đạt | Test `SubmitFeedback_WhenSubmittedTwice_FirstReturns201_SecondReturns409` |
| PH-02 | Phản hồi | POST /api/v1/activities/{id}/feedbacks | Sinh viên vắng mặt | Gửi phản hồi | 403, bị từ chối | 403 | Đạt | Test `SubmitFeedback_WhenStudentWasAbsent_Returns403` |
| PH-03 | Phản hồi | POST /api/v1/activities/{id}/feedbacks | Đã gửi phản hồi rồi | Gửi lần hai | 409, không gửi trùng | 409 | Đạt | Test `SubmitFeedback_WhenSubmittedTwice_...` |
| PH-04 | Phản hồi | POST /api/v1/activities/{id}/feedbacks | Hoạt động chưa chốt giờ | Gửi phản hồi | 400, bị từ chối | 400 | Đạt | Test `SubmitFeedback_WhenActivityNotFinalized_Returns400` |
| PH-05 | Phản hồi | POST /api/v1/activities/{id}/feedbacks | Nội dung rỗng, quá 1000 ký tự hoặc rating ngoài 1–5 | Gửi phản hồi | 400 | Chưa có test | Chưa chạy | Cần viết test mới |
| QH-01 | Phân quyền | GET/POST /feedbacks, GET /report, GET /export | Chưa đăng nhập | Gọi API | 401 | Đã có test cho export, activities, notifications: 401. Chưa có test cho /feedbacks và /report | Đạt một phần | Test `ExportActivityXlsx_...`, `GetActivities_..._Returns401...` |
| QH-02 | Phân quyền | GET /api/v1/activities/{id}/feedbacks | Sinh viên A, hoặc BTC đơn vị khác, xem phản hồi | Gọi API | 403 | Sinh viên xem danh sách: 403. Chưa có test BTC đơn vị khác | Đạt một phần | Test `SubmitFeedback_WhenSubmittedTwice_...` (kiểm tra danh sách 403) |
| EX-01 | Excel | GET /api/v1/activities/{id}/export | Hoạt động chưa chốt giờ | Xuất Excel | Bị từ chối (giả định, chờ Huy xác nhận) | Chưa có test | Chờ xác nhận | Hỏi Huy về quy tắc |
| EX-02 | Excel | GET /api/v1/activities/{id}/export | Hoạt động đã chốt giờ | Xuất Excel, so với báo cáo | Số dòng, số giờ khớp dữ liệu mẫu | Khớp: 3 đã duyệt, 2 có mặt, 1 vắng, 7.5 giờ | Đạt | Test `ExportActivityXlsx_EnforcesSecurity_MatchesReportMetrics_AndNeutralizesFormulas` |
| EX-03 | Excel | GET /api/v1/activities/{id}/export | Tên có dấu tiếng Việt | Mở file xuất | Dấu hiển thị đúng | Có "Trần Thị Bình", "Lê Hoàng Chi" đúng dấu | Đạt | Cùng test EX-02 |
| EX-04 | Excel | GET /api/v1/activities/{id}/export | Sinh viên, hoặc BTC đơn vị khác | Xuất Excel | 403 | 403 | Đạt | Cùng test EX-02 |
| EX-05 | Excel | GET /api/v1/activities/{id}/export | Hoạt động đã chốt giờ | Kiểm tra các sheet | Đủ 3 sheet | TongQuan, DanhSachSinhVien, ThongKeKhoa | Đạt | Cùng test EX-02 |
| EX-06 | Excel | GET /api/v1/activities/{id}/export | Hoạt động đã chốt giờ | So tổng ThongKeKhoa với TongQuan | Tổng đăng ký, đã duyệt, có mặt, vắng, tổng giờ khớp | Chưa có test | Chưa chạy | Cần viết test/script |
| EX-07 | Excel | GET /api/v1/activities/{id}/export | Hoạt động đã chốt giờ | Đếm số dòng DanhSachSinhVien | Bằng số sinh viên đã duyệt | Chưa có test | Chưa chạy | Cần viết test/script |
| TK-01 | Thống kê | GET /api/v1/activities/{id}/report | Hoạt động chưa ai đăng ký | Xem thống kê | Trả về 0, không lỗi | Mọi chỉ số bằng 0, danh sách rỗng | Đạt | Test `GetReports_WhenDataIsEmpty_ReturnsZeros_And_ComputesMetricsWithOrgIsolation` |
| TK-02 | Thống kê | GET /api/v1/activities/{id}/report | Có dữ liệu | So với dữ liệu mẫu | Số liệu khớp | Khớp: 2 đăng ký, 2 duyệt, 1 có mặt, 1 vắng, 3.5 giờ; BTC đơn vị khác bị 403 | Đạt | Cùng test TK-01 |
| DL-01 | Dữ liệu sai | GET feedbacks, report, export | ID hoạt động không tồn tại | Gọi API | 404 | Chưa có test | Chưa chạy | Cần viết test mới |
| DL-02 | Dữ liệu sai | POST /api/v1/activities/{id}/feedbacks | Thiếu trường bắt buộc | Gửi request | 400 | Có test 400 cho tạo hoạt động (trạng thái, ngày sai). Chưa có test cho phản hồi | Đạt một phần | Test `CreateUpdateAndStatus_EnforcesRolesOwnership...` |

## Tóm tắt

- 18 ca: 10 ca đã có test và đạt, 3 ca đạt một phần, 4 ca chưa có test, 1 ca chờ xác nhận.
- Chưa thử thủ công trên hệ thống chạy thật (đợt 2, hạn cuối N10).

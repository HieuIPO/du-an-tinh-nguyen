# Checklist kiểm thử bổ sung – Nguyễn Trường Thịnh

Trạng thái: bản đợt 1. Các cột "Kết quả thực tế" và "Đạt?" để trống, chỉ điền sau khi chạy thử thật trên bản đã chạy. Cột Endpoint sẽ bổ sung khi Huy chốt hợp đồng API.

| Mã | Chức năng | Endpoint | Điều kiện | Bước thực hiện | Kết quả mong đợi | Kết quả thực tế | Đạt? |
|---|---|---|---|---|---|---|---|
| PH-01 | Phản hồi | (chờ hợp đồng API) | Sinh viên đã có mặt, hoạt động đã chốt giờ | Gửi phản hồi hợp lệ | Lưu thành công | | |
| PH-02 | Phản hồi | (chờ) | Sinh viên chưa có mặt | Gửi phản hồi | Bị từ chối | | |
| PH-03 | Phản hồi | (chờ) | Đã gửi phản hồi rồi | Gửi lần hai | Không gửi trùng | | |
| PH-04 | Phản hồi | (chờ) | Hoạt động chưa chốt giờ | Gửi phản hồi | Bị từ chối | | |
| PH-05 | Phản hồi | (chờ) | Nội dung rỗng hoặc quá dài | Gửi phản hồi | Báo lỗi 400 | | |
| QH-01 | Phân quyền | (chờ) | Chưa đăng nhập | Gọi API phản hồi | 401 | | |
| QH-02 | Phân quyền | (chờ) | Đăng nhập là sinh viên A | Xem/sửa phản hồi của sinh viên B | 403 | | |
| EX-01 | Excel | (chờ) | Hoạt động chưa chốt | Xuất Excel | Bị từ chối | | |
| EX-02 | Excel | (chờ) | Hoạt động đã chốt | Xuất Excel, đếm số dòng và số giờ | Khớp dữ liệu mẫu | | |
| EX-03 | Excel | (chờ) | Tên có dấu tiếng Việt | Mở file xuất | Dấu hiển thị đúng | | |
| EX-04 | Excel | (chờ) | BTC thuộc đơn vị khác | Xuất Excel | 403 | | |
| EX-05 | Excel | (chờ) | Hoạt động đã chốt | Kiểm tra đủ 3 phần: danh sách, điểm danh/giờ, tổng hợp | Đủ cả 3 phần | | |
| TK-01 | Thống kê | (chờ) | Hoạt động chưa ai đăng ký | Xem thống kê | Trả về 0, không lỗi | | |
| TK-02 | Thống kê | (chờ) | Có dữ liệu | So với dữ liệu mẫu | Số liệu và đơn vị khớp | | |
| DL-01 | Dữ liệu sai | (chờ) | ID hoạt động không tồn tại | Gọi API | 404 | | |
| DL-02 | Dữ liệu sai | (chờ) | Thiếu trường bắt buộc | Gửi request | 400 | | |

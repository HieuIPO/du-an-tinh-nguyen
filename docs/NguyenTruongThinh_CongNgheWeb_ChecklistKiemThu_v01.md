# Checklist kiểm thử bổ sung – Nguyễn Trường Thịnh

| Mã | Chức năng | Điều kiện | Bước thực hiện | Kết quả mong đợi | Kết quả thực tế | Đạt? |
|---|---|---|---|---|---|---|
| PH-01 | Phản hồi | Sinh viên đã có mặt, hoạt động đã chốt | Gửi phản hồi hợp lệ | Lưu thành công | (điền sau) | |
| PH-02 | Phản hồi | Sinh viên chưa có mặt | Gửi phản hồi | Bị từ chối | | |
| PH-03 | Phản hồi | Đã gửi rồi | Gửi lần hai | Không gửi trùng | | |
| PH-04 | Phân quyền | Chưa đăng nhập | Gọi API phản hồi | 401 | | |
| PH-05 | Phân quyền | Sinh viên A | Xem phản hồi của sinh viên B | 403 | | |
| EX-01 | Excel | Hoạt động chưa chốt | Xuất Excel | Bị từ chối | | |
| EX-02 | Excel | Đã chốt | Xuất Excel | Đúng số dòng, số giờ | | |
| EX-03 | Excel | Tên tiếng Việt | Mở file | Dấu không lỗi | | |
| EX-04 | Excel | BTC đơn vị khác | Xuất Excel | 403 | | |
| TK-01 | Thống kê | Hoạt động chưa ai đăng ký | Xem thống kê | Trả về 0, không lỗi | | |
| TK-02 | Thống kê | Có dữ liệu | So với dữ liệu mẫu | Số liệu khớp | | |
| DL-01 | Dữ liệu sai | ID hoạt động không tồn tại | Gọi API | 404 | | |
| DL-02 | Dữ liệu sai | Thiếu trường bắt buộc | Gửi request | 400 | | |
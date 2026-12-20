# Đề xuất script và test bổ sung – Nguyễn Trường Thịnh

Phạm vi: bổ sung kiểm thử, không thay đổi hợp đồng API, migration hay seed chính của Huy.

## 1. Script tạo dữ liệu thử riêng
- Mục đích: tạo dữ liệu cho bản test, chạy trên CSDL test riêng.
- Nội dung: hoạt động ở các trạng thái (chưa mở, đang mở, đã chốt giờ); đăng ký ở các trạng thái (chờ duyệt, đã duyệt, bị từ chối, có mặt, vắng).
- Đặt tại: `tests/backend/scripts/`.
- Phụ thuộc: lược đồ CSDL của Huy (dự kiến N2).

## 2. Test tự động (xUnit + WebApplicationFactory)
- Phân quyền: chưa đăng nhập (401), sai quyền hoặc xem dữ liệu người khác (403).
- Phản hồi: gửi khi chưa có mặt, gửi trùng, nội dung rỗng/quá dài.
- Dữ liệu trống/sai: ID không tồn tại (404), thiếu trường (400), thống kê khi chưa có đăng ký.
- Đặt tại: `tests/backend/`.
- Phụ thuộc: project .NET của Hậu và API phản hồi của Huy (dự kiến N5).

## 3. Script đối chiếu file Excel
- Mục đích: so file Excel xuất ra với dữ liệu mẫu và API.
- Kiểm tra: số dòng, số giờ từng người, tổng hợp, chuỗi tiếng Việt có dấu.
- Đầu ra: danh sách chỗ lệch để gửi Huy.
- Phụ thuộc: API xuất Excel của Huy (dự kiến N9).

## 4. Kế hoạch
| Việc | Phụ thuộc | Dự kiến |
|---|---|---|
| Dữ liệu thử | Lược đồ CSDL | Sau N2 |
| Test phân quyền, dữ liệu trống/sai | Project .NET, API | Sau N5 |
| Đối chiếu Excel/thống kê | API Excel/thống kê | Sau N9, nộp N10 |

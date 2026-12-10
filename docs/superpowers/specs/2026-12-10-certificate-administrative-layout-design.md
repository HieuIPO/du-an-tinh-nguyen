# Thiết kế lại giấy xác nhận thử nghiệm theo văn bản hành chính

Đã được người dùng duyệt ngày 10/12/2026: bản PDF trước quá giống danh sách dữ liệu; thay cách trình bày, không thay quyền cấp, nội dung thực tế, API hay tính bất biến PDF đã cấp.

## Các hướng đã cân nhắc

- Giữ Noto Sans, chỉ dàn trang: ít rủi ro font nhưng không đạt chất văn bản hành chính.
- Chuyển sang serif có giấy phép OFL (Noto Serif) trong chính renderer QuestPDF: bố cục nghiêm túc, tương tự chữ có chân truyền thống, không phụ thuộc font bản quyền trên Windows. **Chọn hướng này.**
- Dùng mẫu ảnh/logo/dấu văn bản chính thức: dễ gây hiểu nhầm thẩm quyền, loại bỏ.

## Bố cục

A4 nền trắng, chữ đen; lề trái rộng hơn. Đầu trang hai cột: tên đơn vị tổ chức thực tế bên trái, quốc hiệu và tiêu ngữ bên phải, đường gạch chân ngắn. Không tự thêm tên trường. Giữa trang là “GIẤY XÁC NHẬN” và phụ đề “Về việc tham gia hoạt động tình nguyện”. Mở đầu bằng văn xuôi; các trường sinh viên, mã số, hoạt động, thời gian, đơn vị, giờ chốt được căn nhất quán và xuống dòng khi dài. Ngày cấp hiển thị theo văn phong “Ngày … tháng … năm …” phía dưới bên phải, không đặt địa danh không có trong dữ liệu. Chân trang có mã GUID và câu “BẢN THỬ NGHIỆM - Không phải giấy xác nhận chính thức của nhà trường” đủ đọc, không tạo ô chữ ký/con dấu/QR.

Thông tin thời gian và giờ lấy snapshot hiện hữu; bản phát hành đã lưu byte giữ nguyên, mẫu mới chỉ áp dụng cấp mới. Font serif static regular/bold được đóng gói với license, không dùng font hệ thống độc quyền. Mẫu xem trước dùng dữ liệu tổng hợp hợp lý; bài thử tên dài riêng để chứng minh không tràn/cắt.

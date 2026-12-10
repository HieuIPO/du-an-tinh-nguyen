# Giấy xác nhận tham gia (bản thử nghiệm)

Trạng thái: phạm vi nghiệp vụ được người dùng đồng ý; chưa xác minh runtime/bản dựng sau thay đổi.

## Mục tiêu và ranh giới

Sinh viên tải PDF xác nhận tham gia của chính mình, lưu đúng bản PDF đã cấp để tải lại. Hậu phụ trách xác nhận blockchain trong giai đoạn riêng; tích hợp sau dùng mã giấy, SHA-256 và byte PDF gốc, không ghi dữ liệu cá nhân lên chuỗi trong thay đổi này. Không phát hành giấy tờ chính thức, con dấu/chữ ký, trang xác minh công khai, mã QR xác minh hoặc nhãn đã xác minh blockchain.

## Điều kiện và quyền

Tại thời điểm cấp mới, yêu cầu hoạt động `Completed` và có `FinalizedAt`, đăng ký `Approved`, điểm danh `Present`, `RecordedHours > 0`; kiểm tra ở backend trong một giao dịch có khóa theo hoạt động. Sinh viên chỉ được cấp/tải giấy của mình; ban tổ chức chỉ được cấp/tải giấy thuộc đơn vị mình. Bản thử nghiệm/demo không cấp giấy. Quyền tải được kiểm tra lại qua quan hệ đăng ký/hoạt động, nhưng dữ liệu PDF đã cấp không được tạo lại hay chỉnh sửa theo dữ liệu hồ sơ hiện tại. Sau khi cấp, tái yêu cầu trả lại cùng mã và cùng byte phiên bản 1.

## Lưu trữ và hợp đồng

Bảng mới `ParticipationCertificates`: ID GUID; RegistrationId GUID FK và Version=1, unique `(RegistrationId, Version)`; snapshot sinh viên, mã sinh viên, hoạt động, thời điểm bắt đầu/kết thúc, đơn vị, số giờ chốt, thời điểm chốt/cấp; PDF byte array tối đa 5 MiB; SHA-256 dạng hex 64 ký tự. Trường snapshot có giới hạn phù hợp với các entity nguồn. DB chỉ thêm migration mới, không sửa `InitialCreate` hay DB hiện hữu khi chưa cho phép. Không có API cập nhật/xóa. Nếu cần điều chỉnh sau này, tạo phiên bản mới qua quy trình riêng (không nằm trong lần này).

`POST /api/v1/registrations/{registrationId}/certificate` cấp hoặc trả metadata giấy đã cấp; `GET /api/v1/certificates/{certificateId}/file` trả byte lưu trữ, `application/pdf`, tên tệp an toàn, `Cache-Control: private, no-store` và `X-Content-Type-Options: nosniff`. Mã không hợp lệ/không tìm thấy: 404; chưa đăng nhập: 401; không sở hữu: 403; chưa đủ điều kiện: 422. Không công khai metadata chứa PII.

PDF hiển thị rõ “GIẤY XÁC NHẬN THAM GIA TÌNH NGUYỆN - BẢN THỬ NGHIỆM HỆ THỐNG”, mã giấy, người tham gia, hoạt động, đơn vị, thời gian, số giờ, ngày cấp, câu chú thích “Không phải giấy xác nhận chính thức của nhà trường”. Không con dấu/chữ ký. QuestPDF Community 2026.9.2 cho mục đích học tập, Noto Sans static TTF theo SIL OFL 1.1; kiểm chứng font, license và khả năng render chữ Việt trước giao bản PDF mẫu.

## Kiểm chứng

Test quyền, đủ/thiếu điều kiện, idempotency, snapshot bất biến và byte/hash tải lại; test SQL race trên DB GUID mới, cleanup; frontend test route cookie/origin và chỉ hiện nút đúng đối tượng. Kiểm tra PDF trực quan với tên dài và dấu tiếng Việt. Restore gói mới và runtime >=11.0.1 là điều kiện để tuyên bố backend đã qua build/test; kết quả restore cũ chưa đáp ứng.

Nguồn thư viện: https://www.questpdf.com/license/community.html ; https://www.nuget.org/packages/QuestPDF/2026.9.2 ; https://www.questpdf.com/api-reference/text/font-management.html ; https://github.com/notofonts/latin-greek-cyrillic/blob/main/OFL.txt .

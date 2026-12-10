# Kế hoạch triển khai giấy xác nhận thử nghiệm

1. Kiểm tra trạng thái worktree và hợp đồng entity/repository/API/frontend; giữ nguyên các bản vá cấu hình an toàn hiện có.
2. Chốt thư viện QuestPDF 2026.9.2, tải Noto Sans TTF/OFL từ nguồn chính thức; không thay nguồn tải để vượt lỗi chứng chỉ/network. Thêm package và font theo cấu hình đóng gói.
3. Viết kiểm thử cho eligibility, quyền sở hữu, idempotency, snapshot và tải lại byte/hash. Tạo entity, abstraction, repository, service theo khóa giao dịch hoạt động, mapping EF và migration additive.
4. Viết PDF renderer có chú thích thử nghiệm, giới hạn kích thước, mã giấy và font tiếng Việt; controller riêng trả metadata và tệp an toàn.
5. Bổ sung route BFF có session/origin guard và nút tải ở lịch sử sinh viên, tắt trong demo; thêm frontend tests.
6. Restore đúng phiên bản mới một lần theo đường hợp lệ; kiểm tra audit/bản dựng/test backend, SQL test chỉ dùng DB GUID mới và cleanup. Kiểm tra FE test/lint/typecheck/build, render PDF mẫu và soi ảnh.
7. Review code/bảo mật, sửa điểm hợp lệ, ghi hướng dẫn Hậu lấy mã/hash/PDF gốc; cập nhật bản chốt với chứng cứ thật. Không merge/push/migrate DB hiện hữu/deploy khi chưa được phép.

Nếu thiếu gói/font hợp lệ hoặc restore gặp chặn TLS, dừng xác nhận phần backend, đề nghị người dùng thực hiện bước restore/tải font qua môi trường hợp lệ; không vô hiệu TLS hay dùng nguồn không xác thực. Nếu runtime 11.0.1+ chưa có, không thử chạy UI backend bằng runtime cũ.

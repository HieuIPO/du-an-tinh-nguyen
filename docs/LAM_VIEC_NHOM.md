# Làm việc trên GitHub

Repo public: https://github.com/HieuIPO/du-an-tinh-nguyen

## Nhánh của từng người

| Nhánh | Người | Phạm vi |
| --- | --- | --- |
| main | Nhánh chung | Bản đã ghép và kiểm tra; không đẩy thẳng khi đang làm dở |
| member/hau-backend | Hậu | Auth, quyền, đăng ký/duyệt, QR và kết quả |
| member/huy-database-api | Huy | CSDL, migration, API hỗ trợ, thông báo/phản hồi/Excel/thống kê và hạ tầng |
| member/hieu-frontend | Hiếu | Frontend, UI/BFF và tích hợp; backend hồ sơ đơn giản |
| member/thinh-tests | Thịnh | Script/test bổ sung, đối chiếu dữ liệu và minh chứng |
| member/han-ui | Hân | Chỉnh CSS/hiển thị và kiểm thử UI trên bản nền |

Các nhánh được tạo từ cùng một bản khởi tạo. Nhánh là nơi tổ chức code, không tự cấp quyền tài khoản. Repo public ai cũng đọc/clone được; HieuIPO tự thêm các thành viên cần quyền đẩy tại Settings → Collaborators. Không có tài khoản nào được tự động mời chỉ từ tên nhánh.

## Bắt đầu

```powershell
git clone https://github.com/HieuIPO/du-an-tinh-nguyen.git
cd du-an-tinh-nguyen
git switch member/hau-backend
```

Thay nhánh bằng nhánh của mình. Chạy frontend theo README; Hậu nhận backend từ docs/BAN_GIAO_BACKEND.md. Khi chưa có quyền đẩy, nhờ chủ repo thêm collaborator và chấp nhận lời mời trước.

## Gửi phần đã làm

1. Làm trên nhánh cá nhân, commit đúng các file thuộc phần mình. Không commit .env.local/secret, node_modules, .next, bin/obj.
2. Chạy các kiểm tra phù hợp. Frontend: lint, typecheck, npm test, npm run build.
3. Push nhánh cá nhân: `git push -u origin member/hau-backend` (thay tên nhánh).
4. Trên GitHub mở Pull Request với base main, compare nhánh cá nhân; ghi đã làm gì, cách thử và phần còn vướng.
5. Người phụ trách kiểm tra trước khi ghép. Thay API, migration hoặc trạng thái phải báo các đầu mối, không sửa âm thầm.

Để cập nhật bản chung vào nhánh mình: bảo đảm đã commit/cất thay đổi, chạy `git fetch origin`, rồi `git merge origin/main` trên nhánh cá nhân. Xử lý xung đột và chạy lại kiểm tra trước khi push. Không force push lên main hoặc nhánh của người khác.

Frontend checks chỉ chạy tự động cho main và Pull Request vào main, tránh chạy lặp khi mới tạo cả năm nhánh. Các chức năng backend chưa triển khai không được ghi là đã nghiệm thu chỉ vì CI frontend xanh.

# Phạm vi khung frontend

Đây là frontend trình diễn giao diện, chưa phải website có nghiệp vụ hoàn chỉnh. Dữ liệu trong UI là giả lập, không có người dùng thật hoặc dữ liệu Trường.

Có Next.js, login/register UI, preview hai vai trò, header SV/sidebar BTC, danh sách có tìm/lọc và chi tiết hoạt động. Tất cả module đã có giao diện theo bộ ảnh tham khảo; lịch sử, hồ sơ, thông báo, QR, quản lý BTC, phản hồi và báo cáo thể hiện bằng dữ liệu hoặc trạng thái minh họa. Chưa lưu đăng ký, duyệt, QR thật, xuất Excel hay phản hồi; form tạo/sửa hoạt động không gửi dữ liệu.

Demo chỉ chạy `npm run dev` khi `DATA_MODE=mock`; production không nhận demo cookie. Đăng nhập JWT, API thật và nghiệp vụ do Hậu/Huy tiếp tục; Hiếu nối UI theo hợp đồng đã thống nhất.

backend gồm Domain, Application, Infrastructure, WebAPI. Application phụ thuộc Domain; Infrastructure cài các interface; WebAPI composition root. Không có package NuGet/project C# được cài trong bước này.

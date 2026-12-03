# Phạm vi khung frontend

Đây là phần khởi tạo, chưa phải website hoàn chỉnh. Dữ liệu trong UI là giả lập, không có người dùng thật hoặc dữ liệu Trường.

Có khung Next.js, login/register UI, preview hai vai trò, layout/menu, danh sách có tìm/lọc và chi tiết hoạt động. Các module đăng ký, lịch sử, hồ sơ, thông báo, QR, quản lý BTC, phản hồi và báo cáo có route/khung để tiếp tục làm. Chưa lưu đăng ký, duyệt, QR thật, xuất Excel hay phản hồi.

Demo chỉ chạy `npm run dev` khi `DATA_MODE=mock`; production không nhận demo cookie. Đăng nhập JWT, API thật và nghiệp vụ do Hậu/Huy tiếp tục; Hiếu nối UI theo hợp đồng đã thống nhất.

backend gồm Domain, Application, Infrastructure, WebAPI. Application phụ thuộc Domain; Infrastructure cài các interface; WebAPI composition root. Không có package NuGet/project C# được cài trong bước này.

# Bàn giao cây backend cho Hậu

Đã chuẩn bị thư mục, **chưa tạo solution/.csproj hoặc cài NuGet**. Máy tạo khung hiện có .NET10 nhưng chưa có SDK11; Hậu dùng SDK11.0.100 theo global.json. Không sửa global.json về10 chỉ để chạy lệnh.

Sau khi cài SDK phù hợp, từ `backend/` có thể tạo solution và project bằng dotnet CLI. Đặt namespace thống nhất như `Volunteer.Domain`, `Volunteer.Application`, `Volunteer.Infrastructure`, `Volunteer.WebAPI`.

- Domain không tham chiếu EF/WebAPI.
- Application tham chiếu Domain, định nghĩa use case và interface.
- Infrastructure tham chiếu Application/Domain, cài EF/provider/auth adapter.
- WebAPI là composition root, đăng ký DI và xác thực/quyền.
- Test ở tests/backend; người giữ migration là Huy.

Hợp đồng đề xuất và điểm nối frontend nằm tại [docs/BAN_GIAO_BACKEND.md](../docs/BAN_GIAO_BACKEND.md). Không có CSDL hoặc secret được tạo sẵn.

# Kế hoạch Quản lý Dự án Phần mềm — Website Tình nguyện Sinh viên

- **Tên dự án:** Website quản lý và đăng ký hoạt động tình nguyện của sinh viên
- **Quy mô nhóm:** 5 thành viên (Hiếu, Hậu, Huy, Thịnh, Hân)
- **Thời gian kế hoạch:** 14 ngày (`N1` – `N14`)
- **Ngày bắt đầu thực tế:** `[điền]` — **Ngày kết thúc thực tế:** `[điền]`
- **Đơn giá nhân công quy ước:** `[điền]` VNĐ/giờ — **Hệ số năng suất UCP (PF):** `[điền]` giờ/UCP

> **Ghi chú minh bạch dữ liệu:** Các tham số cần số liệu thực tế của nhóm (ngày bắt đầu, giờ công thực tế, hệ số `giờ/UCP`, đơn giá, tiến độ `%`) được để nguyên **`[điền]`**. Các trọng số phân loại UCP, thời lượng kế hoạch 14 ngày (`N1–N14`) và ước lượng 3 điểm PERT được đánh dấu rõ là **dữ liệu mẫu kế hoạch** bám sát kiến trúc thực tế của repo để bạn đối chiếu hoặc thay thế bằng số của nhóm trong Excel/Word.

---

## 1. Phạm vi Trong và Ngoài dự án (Project Scope)

| Nhóm hạng mục | Trong phạm vi (In-Scope) | Ngoài phạm vi (Out-of-Scope) | Ranh giới / Ghi chú |
| --- | --- | --- | --- |
| **Người dùng & Xác thực** | Hai vai trò: **Sinh viên (`student`)** và **Ban tổ chức (`organizer`)**; đăng ký tài khoản SV, đăng nhập/làm mới/thu hồi JWT qua BFF cookie `HttpOnly` | SSO tài khoản trường / Google / Microsoft; phân quyền đa cấp Đoàn Trường – Đoàn Khoa – CLB lồng nhau | Quyền BTC gắn cứng với `organizationId` trong claim xác thực phía máy chủ |
| **Quản lý & Khám phá hoạt động** | Bắt buộc đăng nhập mới xem/tìm hoạt động; tìm kiếm tiếng Việt có dấu/không dấu, lọc danh mục/trạng thái, phân trang, xem chi tiết theo quyền; BTC tạo/cập nhật hoạt động đơn vị mình | Gợi ý hoạt động bằng AI/ML; bình luận mạng xã hội công khai; bản đồ định vị GPS trực tiếp | Sinh viên tuyệt đối không thấy bản `nhap` (`draft`) hoặc `da_huy` (`cancelled`) |
| **Đăng ký, Duyệt, Điểm danh QR & Chốt giờ** | SV đăng ký/hủy trước hạn (chống đăng ký trùng bằng unique index); BTC duyệt/từ chối; mở phiên QR có thời hạn, SV quét điểm danh chống trùng; BTC chốt kết quả & giờ toàn hoạt động | Điểm danh nhận diện khuôn mặt (FaceID), NFC/thẻ từ; ứng dụng di động native iOS/Android | Quét mã QR thực hiện trên trình duyệt web di động/máy tính |
| **Thông báo, Phản hồi, Thống kê & Xuất Excel** | Thông báo lưu CSDL (đã đọc/chưa đọc) khi duyệt đăng ký & chốt giờ; SV có mặt gửi 1 phản hồi/hoạt động sau chốt giờ; thống kê theo hoạt động/đơn vị; xuất `.xlsx` 3 sheet | Gửi email hàng loạt (SMTP/SendGrid), SMS, WebSocket/SignalR realtime, Redis cache, xuất PDF ký số | Không dùng Dapper, Redis, realtime hay microservices theo ràng buộc môn học |
| **Hạ tầng, Kiểm thử & Quản lý dự án** | `.NET 11` Clean Architecture + `Next.js 16.5` + `SQL Server 2025`; Docker đa giai đoạn + Compose lưu bền + GitHub Actions CI (**Mốc N4**); `Azure Container Apps` + `Azure SQL` (**Mốc N9**); xUnit/Vitest, khảo sát, báo cáo & demo (**Mốc N14**) | Hạ tầng Kubernetes (AKS) đa vùng, auto-scaling phức tạp, thanh toán trực tuyến | Đảm bảo HTTPS, Healthcheck `/health/live` & `/health/ready`, tách biệt secret |

---

## 2. Cấu trúc phân rã công việc (WBS 3 cấp) & Từ điển WBS

### 2.1. Bảng WBS 3 cấp

| Cấp 1 | Cấp 2 | Mã Cấp 3 | Tên gói công việc (Work Package) | Nhóm loại việc | Phụ trách chính | Mốc ngày kế hoạch |
| --- | --- | --- | --- | --- | --- | --- |
| **1.0 Dự án Web Tình nguyện** | **1.1 Khảo sát & Thiết kế** | `1.1.1` | Khảo sát nhu cầu SV/BTC, phân tích yêu cầu & chốt phạm vi | Khảo sát | Hân, Hiếu | N1 |
| 1.0 | 1.1 | `1.1.2` | Thiết kế kiến trúc Clean Architecture, hợp đồng API `/api/v1` & ERD/CSDL | Thiết kế | Hậu, Huy, Hiếu | N1 – N2 |
| 1.0 | **1.2 Phát triển (Code)** | `1.2.1` | Xây dựng khung Frontend Next.js, layout SV/BTC, UI đăng nhập & danh sách | Code | Hiếu, Hân | N3 – N4 |
| 1.0 | 1.2 | `1.2.2` | Xây dựng CSDL EF Core, Migration, Seed & API Hoạt động + Dịch vụ Thông báo | Code | Huy | N3 – N4 |
| 1.0 | 1.2 | `1.2.3` | Phát triển Backend Auth/JWT, Đăng ký/Duyệt, Điểm danh QR & Chốt giờ | Code | Hậu | N5 – N7 |
| 1.0 | 1.2 | `1.2.4` | Phát triển API Phản hồi, Thống kê đơn vị & Xuất Excel `.xlsx` 3 sheet | Code | Huy | N5 – N6 |
| 1.0 | 1.2 | `1.2.5` | Nối BFF xác thực, tích hợp toàn bộ UI Frontend với Backend API thật | Code | Hiếu, Hậu, Huy | N8 – N9 |
| 1.0 | **1.3 Kiểm thử (Test)** | `1.3.1` | Thiết kế kịch bản kiểm thử (Test Cases) & bộ dữ liệu đối chiếu | Test | Thịnh | N3 – N5 |
| 1.0 | 1.3 | `1.3.2` | Viết Unit/Integration Test tự động (xUnit Backend & Vitest Frontend) | Test | Huy, Hậu, Hiếu | N4 – N8 |
| 1.0 | 1.3 | `1.3.3` | Kiểm thử tích hợp toàn trình, phân quyền/IDOR, đối chiếu Excel & sửa lỗi | Test | Thịnh, Hân, Cả nhóm | N10 – N11 |
| 1.0 | **1.4 Triển khai (Deploy)** | `1.4.1` | Đóng gói Dockerfile `.NET 11`, Compose SQL Server 2025 & GitHub Actions CI | Triển khai | Huy | N3 – N4 (**Mốc N4**) |
| 1.0 | 1.4 | `1.4.2` | Triển khai Azure SQL + Azure Container Apps (HTTPS, Secret, Log, Health) | Triển khai | Huy | N7 – N8 (**Mốc N9**) |
| 1.0 | **1.5 Báo cáo & Demo** | `1.5.1` | Khảo sát đánh giá người dùng thử nghiệm (UAT) & tinh chỉnh CSS responsive | Khảo sát / Test | Hân, Thịnh | N10 |
| 1.0 | 1.5 | `1.5.2` | Viết báo cáo tổng kết kỹ thuật, hồ sơ Quản lý dự án & hướng dẫn sử dụng | Báo cáo | Cả nhóm | N12 – N13 |
| 1.0 | 1.5 | `1.5.3` | Chuẩn bị kịch bản trình diễn, slide & chạy Demo bảo vệ đồ án | Demo | Cả nhóm | N13 – N14 (**Mốc N14**) |

### 2.2. Từ điển WBS (WBS Dictionary — 6 gói tiêu biểu phủ đủ 6 mảng)

| Mã WBS | Tên gói công việc | Người chịu trách nhiệm | Đầu vào (Inputs) | Nội dung thực hiện chính | Sản phẩm bàn giao (Deliverables) | Tiêu chí nghiệm thu (Acceptance Criteria) |
| --- | --- | --- | --- | --- | --- | --- |
| `1.1.1` | Khảo sát nhu cầu & chốt phạm vi | Hân (chính), Hiếu | Đề tài môn học, quy trình tình nguyện thực tế tại trường | Lập bảng hỏi ngắn khảo sát SV & cán bộ Đoàn/CLB; tổng hợp luồng nỗi đau (đăng ký trùng, thất lạc danh sách điểm danh); khóa phạm vi In/Out | Bảng tổng hợp khảo sát, tài liệu `PHAM_VI_KHUNG.md` | Có minh chứng khảo sát thực tế; cả nhóm ký chốt 2 vai trò & luồng 7 bước |
| `1.2.2` | CSDL EF Core & API Hoạt động, Thông báo | Huy | `BAN_GIAO_BACKEND.md`, sơ đồ ERD đã duyệt | Cài `VolunteerDbContext`, cấu hình FK/Unique/Index, tạo migration + seed 2 đơn vị BTC & 6 hoạt động; viết API tìm/lọc/phân trang hoạt động & `NotificationService` | Code `Domain/Application/Infrastructure/WebAPI`, `TU_DIEN_DU_LIEU.md`, xUnit tests | Không lộ nháp/hủy cho SV; tìm tiếng Việt không dấu đúng; chưa đăng nhập trả `401` |
| `1.2.4` | API Phản hồi, Thống kê & Xuất Excel | Huy | Bảng `ActivityRegistrations`, `AttendanceRecords`, dữ liệu chốt giờ | Kiểm điều kiện SV có mặt + đã chốt giờ + chống gửi trùng phản hồi; tính thống kê theo hoạt động/đơn vị; xuất `.xlsx` 3 sheet đúng Unicode | `FeedbacksController`, `ReportsController`, `ActivityExportService`, xUnit tests | Gửi trùng trả `409`, vắng mặt `403`, chưa chốt giờ `400`; tổng giờ file Excel khớp 100% CSDL |
| `1.3.3` | Kiểm thử toàn trình, bảo mật & đối chiếu | Thịnh (chính), Hân | Bản tích hợp FE–BE trên môi trường test/cloud, danh sách Test Cases | Thực thi test luồng đăng ký → duyệt → QR → chốt giờ → thông báo → phản hồi → Excel; kiểm tra IDOR chéo đơn vị BTC; kiểm tra responsive `320px`/`1440px` | Báo cáo kết quả test, log lỗi & ảnh chụp minh chứng | 0 lỗi mức Critical/High tồn đọng; BTC đơn vị A không đọc/xuất được dữ liệu đơn vị B |
| `1.4.1` & `1.4.2` | Docker, CI & Triển khai Cloud Azure | Huy | Source code backend, tài khoản GitHub & Azure | Viết multi-stage `Dockerfile`, `docker-compose.yml` có volume bền & healthcheck, workflow `backend.yml` có cache NuGet; đưa lên Azure Container Apps + Azure SQL | `Dockerfile`, `docker-compose.yml`, `backend.yml`, URL HTTPS Cloud (**Mốc N4 & N9**) | CI xanh & cache hit; container `healthy`; restart container/revision không mất dữ liệu SQL |
| `1.5.2` & `1.5.3` | Báo cáo tổng kết & Demo bảo vệ | Cả 5 thành viên | Hệ thống hoàn chỉnh trên Cloud/Docker, số liệu thực tế dự án | Biên soạn báo cáo Công nghệ Web & Quản lý dự án (WBS, UCP, CPM/PERT, Gantt); dựng kịch bản demo trực tiếp 2 vai trò SV & BTC; phân vai trả lời phản biện | Cuốn báo cáo Word/PDF, Slide trình chiếu, phiên Demo sống (**Mốc N14**) | Demo mượt trọn luồng trên dữ liệu tiếng Việt chuẩn; nộp đúng hạn môn học |

---

## 3. Ước lượng kích thước & công sức theo UCP (Use Case Points)

*(Các trọng số phân loại dưới đây là **dữ liệu mẫu chuẩn phương pháp Karner** trích từ luồng nghiệp vụ của hệ thống; bạn có thể cập nhật lại cột Mức đánh giá nếu bảng kỹ thuật của Hậu chọn thang khác).*

### 3.1. Bảng Actor — Tính UAW (Unadjusted Actor Weight)

| Mã Actor | Tên Actor | Loại giao tiếp (Chuẩn UCP) | Mức độ | Trọng số | Số lượng | Điểm quy đổi |
| --- | --- | --- | --- | --- | --- | --- |
| `ACT-01` | Khách chưa đăng nhập (Guest) | Giao diện đồ họa Web (GUI Form) | Phức tạp | 3 | 1 | 3 |
| `ACT-02` | Sinh viên (`student`) | Giao diện đồ họa Web (GUI) | Phức tạp | 3 | 1 | 3 |
| `ACT-03` | Ban tổ chức (`organizer`) | Giao diện đồ họa Web (GUI) | Phức tạp | 3 | 1 | 3 |
| **Tổng UAW** | | | | | **3** | **9** |

### 3.2. Bảng Use Case — Tính UUCW (Unadjusted Use Case Weight)

| Mã UC | Tên Use Case | Actor chính | Số giao dịch ước tính (Mẫu) | Độ phức tạp | Trọng số UUCW |
| --- | --- | --- | --- | --- | --- |
| `UC01` | Đăng ký tài khoản Sinh viên | Guest | 3 | Đơn giản (≤3) | 5 |
| `UC02` | Đăng nhập, làm mới phiên & đăng xuất JWT | Guest, SV, BTC | 4 | Trung bình (4–7) | 10 |
| `UC03` | Xem và cập nhật hồ sơ cá nhân | SV, BTC | 2 | Đơn giản (≤3) | 5 |
| `UC04` | Tìm kiếm, lọc, phân trang & xem chi tiết hoạt động | SV, BTC | 4 | Trung bình (4–7) | 10 |
| `UC05` | Tạo, cập nhật & quản lý trạng thái hoạt động đơn vị | BTC | 5 | Trung bình (4–7) | 10 |
| `UC06` | Đăng ký / hủy đăng ký tham gia hoạt động | SV | 4 | Trung bình (4–7) | 10 |
| `UC07` | Xét duyệt / từ chối danh sách đăng ký | BTC | 4 | Trung bình (4–7) | 10 |
| `UC08` | Mở phiên QR có thời hạn & quét điểm danh QR | BTC, SV | 8 | Phức tạp (>7) | 15 |
| `UC09` | Chốt kết quả tham gia & tổng kết giờ tình nguyện | BTC | 8 | Phức tạp (>7) | 15 |
| `UC10` | Xem danh sách & đánh dấu đã đọc thông báo | SV | 2 | Đơn giản (≤3) | 5 |
| `UC11` | Gửi phản hồi sau hoạt động & xem góp ý đơn vị | SV, BTC | 4 | Trung bình (4–7) | 10 |
| `UC12` | Xem báo cáo thống kê & xuất file Excel `.xlsx` 3 sheet | BTC | 5 | Trung bình (4–7) | 10 |
| **Tổng UUCW** | **12 Use Cases** *(3 Đơn giản, 7 Trung bình, 2 Phức tạp)* | | | | **115** |

$$\text{UUCP} = \text{UAW} + \text{UUCW} = 9 + 115 = \mathbf{124}$$

### 3.3. Hệ số phức tạp kỹ thuật — TCF (Technical Complexity Factor)

| Mã | Hệ số kỹ thuật | Trọng số ($W_i$) | Mức đánh giá mẫu ($F_i$: 0–5) | Điểm có trọng số ($W_i \times F_i$) | Giải thích / Ghi chú thay số của Hậu |
| --- | --- | --- | --- | --- | --- |
| `T1` | Hệ thống phân tán (Next.js BFF ↔ .NET API ↔ SQL) | 2.0 | 3 *(mẫu)* | 6.0 | Kiến trúc Web tách tầng client/BFF/API/Cloud DB |
| `T2` | Mục tiêu hiệu năng / thời gian đáp ứng | 1.0 | 3 *(mẫu)* | 3.0 | Có chỉ mục tìm/lọc và phân trang phía server |
| `T3` | Hiệu quả cho người dùng cuối | 1.0 | 4 *(mẫu)* | 4.0 | Tối ưu thao tác quét QR mobile & lọc tiếng Việt |
| `T4` | Xử lý nội bộ phức tạp | 1.0 | 3 *(mẫu)* | 3.0 | Đối chiếu điểm danh, chốt giờ, tổng hợp 3 sheet |
| `T5` | Mã nguồn phải tái sử dụng được | 1.0 | 3 *(mẫu)* | 3.0 | Dùng chung `NotificationService`, `ReportQueryService` |
| `T6` | Dễ cài đặt & triển khai | 0.5 | 4 *(mẫu)* | 2.0 | Tự động hóa qua Docker Compose & GitHub Actions |
| `T7` | Dễ sử dụng | 0.5 | 4 *(mẫu)* | 2.0 | Giao diện tiếng Việt trực quan cho SV & BTC |
| `T8` | Khả năng chuyển đổi nền tảng (Portability) | 2.0 | 4 *(mẫu)* | 8.0 | Chạy đa nền tảng Windows Dev / Linux Container / Azure |
| `T9` | Dễ thay đổi & bảo trì | 1.0 | 4 *(mẫu)* | 4.0 | Tách 4 tầng Clean Architecture + DI + SOLID |
| `T10` | Truy cập đồng thời (Concurrency) | 1.0 | 3 *(mẫu)* | 3.0 | Chống đăng ký trùng/vượt chỉ tiêu & quét QR lặp |
| `T11` | Yêu cầu bảo mật đặc thù | 1.0 | 4 *(mẫu)* | 4.0 | JWT, cookie `HttpOnly`, kiểm quyền sở hữu đơn vị chống IDOR |
| `T12` | Cung cấp truy cập trực tiếp cho bên thứ ba | 1.0 | 0 *(mẫu)* | 0.0 | Không mở public API cho đối tác ngoài, không SSO |
| `T13` | Yêu cầu phương tiện đào tạo đặc biệt | 1.0 | 1 *(mẫu)* | 1.0 | Chỉ cần tài liệu hướng dẫn ngắn trong README |
| **Tổng** | **TFactor** | | | **43.0** | $\text{TCF} = 0.6 + (0.01 \times 43.0) = \mathbf{1.03}$ |

### 3.4. Hệ số phức tạp môi trường — ECF (Environmental Complexity Factor)

| Mã | Hệ số môi trường | Trọng số ($W_i$) | Mức đánh giá mẫu ($F_i$: 0–5) | Điểm có trọng số ($W_i \times F_i$) | Giải thích (Nhóm 5 sinh viên, 14 ngày) |
| --- | --- | --- | --- | --- | --- |
| `E1` | Quen thuộc với quy trình làm việc nhóm / Git PR | 1.5 | 3 *(mẫu)* | 4.5 | Đã có quy ước nhánh & PR rõ trong `LAM_VIEC_NHOM.md` |
| `E2` | Kinh nghiệm về nghiệp vụ ứng dụng | 0.5 | 4 *(mẫu)* | 2.0 | Nghiệp vụ tình nguyện sinh viên quen thuộc với nhóm |
| `E3` | Kinh nghiệm lập trình OOP / Clean Architecture | 1.0 | 3 *(mẫu)* | 3.0 | Nắm nền tảng C#/.NET và TypeScript/React |
| `E4` | Năng lực điều phối của nhóm trưởng | 0.5 | 4 *(mẫu)* | 2.0 | Đã chuẩn bị sẵn khung repo và hợp đồng bàn giao |
| `E5` | Động lực làm việc của các thành viên | 1.0 | 4 *(mẫu)* | 4.0 | Đồ án trọng tâm cuối kỳ |
| `E6` | Độ ổn định của yêu cầu | 2.0 | 4 *(mẫu)* | 8.0 | Phạm vi và công nghệ đã chốt cố định từ đầu |
| `E7` | Nhân sự làm việc bán thời gian | -1.0 | 3 *(mẫu)* | -3.0 | Sinh viên học song song nhiều môn trong tuần |
| `E8` | Độ khó công nghệ mới (`.NET 11`, `Next.js 16`, Azure) | -1.0 | 2 *(mẫu)* | -2.0 | Cần thời gian cấu hình SDK 11 & môi trường Cloud |
| **Tổng** | **EFactor** | | | **18.5** | $\text{ECF} = 1.4 + (-0.03 \times 18.5) = \mathbf{0.845}$ |

### 3.5. Bảng tổng hợp kết quả UCP & Công sức

| Chỉ số | Công thức tính | Giá trị (theo bộ mẫu) | Ô điền số thực của bạn |
| --- | --- | --- | --- |
| **UUCP** | $\text{UAW} + \text{UUCW}$ | `124` | `[điền nếu đổi danh sách UC]` |
| **TCF** | $0.6 + (0.01 \times \text{TFactor})$ | `1.03` | `[điền theo bảng kỹ thuật của Hậu]` |
| **ECF** | $1.4 + (-0.03 \times \text{EFactor})$ | `0.845` | `[điền nếu điều chỉnh ECF]` |
| **UCP** | $\text{UUCP} \times \text{TCF} \times \text{ECF}$ | **`107.92`** *(124 × 1.03 × 0.845)* | `= UUCP * TCF * ECF` |
| **Hệ số năng suất ($PF$)** | Do giảng viên / nhóm quy định (giờ người / 1 UCP) | — | **`[điền]`** *(giờ/UCP)* |
| **Tổng công sức ước lượng ($\text{Effort}_{\text{UCP}}$)** | $\text{UCP} \times PF$ | — | **`= 107.92 * [điền PF]`** *(giờ người)* |
| **Chi phí ước lượng theo UCP** | $\text{Effort}_{\text{UCP}} \times \text{Đơn giá giờ}$ | — | **`= Effort_UCP * [điền đơn giá]`** *(VNĐ)* |

---

## 4. Ước lượng từ dưới lên (Bottom-Up WBS), So sánh với UCP & Chi phí

| Mã WBS | Gói công việc | Phụ trách | Tỷ trọng phân bổ mẫu (%) | Giờ công ước lượng Bottom-Up (giờ) | Đơn giá (VNĐ/giờ) | Thành tiền ước lượng (VNĐ) | Tiến độ thực tế (%) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `1.1.1` | Khảo sát nhu cầu SV/BTC & chốt phạm vi | Hân, Hiếu | 5% *(mẫu)* | `[điền]` | `[điền]` | `=[Giờ]*[Đơn giá]` | `[điền]` |
| `1.1.2` | Thiết kế kiến trúc, API contract & ERD | Hậu, Huy, Hiếu | 7% *(mẫu)* | `[điền]` | `[điền]` | `=[Giờ]*[Đơn giá]` | `[điền]` |
| `1.2.1` | Khung Frontend Next.js & UI hai vai trò | Hiếu, Hân | 12% *(mẫu)* | `[điền]` | `[điền]` | `=[Giờ]*[Đơn giá]` | `[điền]` |
| `1.2.2` | CSDL EF Core, Migration, Seed, API Hoạt động & Thông báo | Huy | 12% *(mẫu)* | `[điền]` | `[điền]` | `=[Giờ]*[Đơn giá]` | `[điền]` |
| `1.2.3` | Backend Auth/JWT, Đăng ký/Duyệt, QR & Chốt giờ | Hậu | 16% *(mẫu)* | `[điền]` | `[điền]` | `=[Giờ]*[Đơn giá]` | `[điền]` |
| `1.2.4` | API Phản hồi, Thống kê & Xuất Excel 3 sheet | Huy | 9% *(mẫu)* | `[điền]` | `[điền]` | `=[Giờ]*[Đơn giá]` | `[điền]` |
| `1.2.5` | Tích hợp BFF & nối toàn trình Frontend – Backend | Hiếu, Hậu, Huy | 10% *(mẫu)* | `[điền]` | `[điền]` | `=[Giờ]*[Đơn giá]` | `[điền]` |
| `1.3.1` | Thiết kế kịch bản kiểm thử & dữ liệu mẫu đối chiếu | Thịnh | 4% *(mẫu)* | `[điền]` | `[điền]` | `=[Giờ]*[Đơn giá]` | `[điền]` |
| `1.3.2` | Viết Unit/Integration Test (xUnit & Vitest) | Huy, Hậu, Hiếu | 6% *(mẫu)* | `[điền]` | `[điền]` | `=[Giờ]*[Đơn giá]` | `[điền]` |
| `1.3.3` | Kiểm thử tích hợp toàn trình, bảo mật & sửa lỗi | Thịnh, Hân, Nhóm | 6% *(mẫu)* | `[điền]` | `[điền]` | `=[Giờ]*[Đơn giá]` | `[điền]` |
| `1.4.1` | Docker đa giai đoạn, Compose SQL 2025 & CI (N4) | Huy | 4% *(mẫu)* | `[điền]` | `[điền]` | `=[Giờ]*[Đơn giá]` | `[điền]` |
| `1.4.2` | Triển khai Azure SQL + Container Apps (N9) | Huy | 3% *(mẫu)* | `[điền]` | `[điền]` | `=[Giờ]*[Đơn giá]` | `[điền]` |
| `1.5.1` | Khảo sát UAT & tinh chỉnh CSS responsive | Hân, Thịnh | 2% *(mẫu)* | `[điền]` | `[điền]` | `=[Giờ]*[Đơn giá]` | `[điền]` |
| `1.5.2` | Viết báo cáo kỹ thuật & Quản lý dự án | Cả nhóm | 2% *(mẫu)* | `[điền]` | `[điền]` | `=[Giờ]*[Đơn giá]` | `[điền]` |
| `1.5.3` | Chuẩn bị kịch bản, slide & Demo bảo vệ (N14) | Cả nhóm | 2% *(mẫu)* | `[điền]` | `[điền]` | `=[Giờ]*[Đơn giá]` | `[điền]` |
| **Cộng** | **Tổng nhân công trực tiếp (Bottom-Up)** | **5 người** | **100%** | **`[điền Tổng giờ WBS]`** | `[điền]` | **`[điền Tổng tiền công]`** | `[điền]` |
| **Hạ tầng** | Chi phí Cloud (Azure SQL + Container Apps + ACR trong 14 ngày) | — | — | — | — | `[điền (0 VNĐ nếu dùng Azure for Students)]` | — |
| **Dự phòng** | Dự phòng rủi ro tiến độ / kỹ thuật (gợi ý 10%) | — | — | `[điền]` | `[điền]` | `[điền]` | — |
| **TỔNG** | **Tổng ngân sách dự án (Total Budget)** | | | | | **`[điền Tổng chi phí]`** | |

### Bảng đối chiếu Bottom-Up WBS với Top-Down UCP

| Tiêu chí so sánh | Ước lượng Top-Down (UCP) | Ước lượng Bottom-Up (WBS) | Chênh lệch ($\Delta$) | Nhận xét / Lý giải khi đưa vào báo cáo |
| --- | --- | --- | --- | --- |
| **Tổng giờ công (giờ người)** | `[điền = 107.92 * PF]` | `[điền = Tổng giờ WBS]` | `[điền = WBS - UCP]` (`[điền %]`) | UCP phản ánh quy mô chức năng phần mềm theo Use Case; Bottom-Up tính sát quỹ giờ thực tế 14 ngày của 5 sinh viên (bao gồm cả viết báo cáo, họp nhóm, dựng slide demo và cấu hình Docker/Azure) |
| **Tổng chi phí nhân công (VNĐ)** | `[điền]` | `[điền]` | `[điền]` | Nếu chênh lệch nằm trong biên $\pm 10\% \text{ đến } 15\%$, hai phương pháp ước lượng hội tụ tốt; nếu lệch lớn (do dùng chuẩn PF công nghiệp 20h/UCP cho đồ án ngắn hạn), cần hiệu chỉnh PF theo năng suất thực tế của nhóm sinh viên có sẵn scaffold |

---

## 5. Mạng công việc CPM, Ước lượng PERT & Biểu đồ Gantt (N1–N14)

### 5.1. Bảng tính CPM (12 công việc, tổng thời gian kế hoạch = 14 ngày)

*Quy ước chỉ số chuẩn CPM (mốc 0): $EF = ES + D$; $LS = LF - D$; Dự trữ toàn phần $TF = LS - ES = LF - EF$. Chuyển sang ngày lịch dự án: Bắt đầu sáng ngày `N(ES + 1)`, hoàn thành cuối ngày `N(EF)`.*

| Mã CV | Tên công việc (gắn WBS) | Tiền nhiệm | Thời lượng mẫu $D$ (ngày) | $ES$ | $EF$ | $LS$ | $LF$ | Dự trữ $TF$ | Mốc ngày (N1–N14) | Đường găng? |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `CV01` | Khảo sát nhu cầu, chốt phạm vi, API contract & ERD (`1.1`) | — | 2 | 0 | 2 | 0 | 2 | **0** | N1 – N2 | **Có (Găng)** |
| `CV02` | Xây dựng khung Frontend Next.js & UI hai vai trò (`1.2.1`) | `CV01` | 2 | 2 | 4 | 5 | 7 | 3 | N3 – N4 | Không |
| `CV03` | CSDL EF Core, Migration, Seed, API Hoạt động & Thông báo (`1.2.2`) | `CV01` | 2 | 2 | 4 | 2 | 4 | **0** | N3 – N4 | **Có (Găng)** |
| `CV04` | Dockerfile đa giai đoạn, Compose SQL 2025 & GitHub Actions CI (`1.4.1`) | `CV01` | 2 | 2 | 4 | 5 | 7 | 3 | N3 – N4 (**Mốc N4**) | Không |
| `CV05` | Backend Auth/JWT, Đăng ký/Duyệt, Điểm danh QR & Chốt giờ (`1.2.3`) | `CV03` | 3 | 4 | 7 | 4 | 7 | **0** | N5 – N7 | **Có (Găng)** |
| `CV06` | API Phản hồi, Thống kê đơn vị & Xuất Excel 3 sheet (`1.2.4`) | `CV03` | 2 | 4 | 6 | 5 | 7 | 1 | N5 – N6 | Không |
| `CV07` | Thiết kế kịch bản kiểm thử hệ thống & bộ dữ liệu đối chiếu (`1.3.1`) | `CV01` | 3 | 2 | 5 | 6 | 9 | 4 | N3 – N5 | Không |
| `CV08` | Nối BFF xác thực & tích hợp toàn trình Frontend – Backend (`1.2.5`) | `CV02, CV05, CV06` | 2 | 7 | 9 | 7 | 9 | **0** | N8 – N9 | **Có (Găng)** |
| `CV09` | Triển khai Azure SQL + Azure Container Apps HTTPS/Health/Log (`1.4.2`) | `CV04, CV06` | 2 | 6 | 8 | 7 | 9 | 1 | N7 – N8 (**Chốt N9**) | Không |
| `CV10` | Kiểm thử tích hợp toàn trình, bảo mật IDOR, đối chiếu Excel & sửa lỗi (`1.3.3`) | `CV07, CV08, CV09` | 2 | 9 | 11 | 9 | 11 | **0** | N10 – N11 | **Có (Găng)** |
| `CV11` | Khảo sát người dùng thử nghiệm (UAT) & tinh chỉnh CSS responsive (`1.5.1`) | `CV08` | 1 | 9 | 10 | 10 | 11 | 1 | N10 | Không |
| `CV12` | Hoàn thiện báo cáo tổng kết, đóng gói & chạy Demo bảo vệ (`1.5.2, 1.5.3`) | `CV10, CV11` | 3 | 11 | 14 | 11 | 14 | **0** | N12 – N14 (**Mốc N14**) | **Có (Găng)** |

- **Đường găng duy nhất (Critical Path):** `CV01 → CV03 → CV05 → CV08 → CV10 → CV12`
- **Tổng thời gian thực hiện dự án ($T_{\text{CPM}}$):** $2 + 2 + 3 + 2 + 2 + 3 = \mathbf{14\text{ ngày}}$ (`N1` đến hết `N14`).

### 5.2. Bảng ước lượng PERT cho 4 công việc rủi ro kỹ thuật cao (≥ 3 việc)

*Công thức PERT: Thời gian kỳ vọng $t_e = \dfrac{O + 4M + P}{6}$; Độ lệch chuẩn $\sigma = \dfrac{P - O}{6}$; Phương sai $V = \sigma^2$. (Ba ước lượng $O, M, P$ dưới đây là **dữ liệu mẫu**).*

| Mã CV | Tên công việc | Lạc quan $O$ (ngày) | Thường gặp $M$ (ngày) | Bi quan $P$ (ngày) | Kỳ vọng $t_e$ (ngày) | Độ lệch chuẩn $\sigma$ | Phương sai $V = \sigma^2$ | Nguồn rủi ro chính |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `CV05` | Backend Auth/JWT, Đăng ký/Duyệt, QR & Chốt giờ | 2.0 | 3.0 | 5.0 | **3.17** | 0.50 | 0.25 | Xử lý đồng thời khi đăng ký sát chỉ tiêu, hết hạn phiên QR & xoay vòng refresh token |
| `CV08` | Tích hợp BFF & nối toàn trình Frontend – Backend | 1.5 | 2.0 | 3.5 | **2.17** | 0.33 | 0.11 | Lệch trường DTO, xử lý cookie `HttpOnly`/CSRF giữa Next.js Server Action và .NET API |
| `CV09` | Triển khai Azure SQL + Azure Container Apps | 1.0 | 2.0 | 4.0 | **2.17** | 0.50 | 0.25 | Giới hạn vùng/SKU trên Azure for Students, cấu hình firewall TLS & health probe |
| `CV10` | Kiểm thử toàn trình, bảo mật IDOR & sửa lỗi | 1.5 | 2.0 | 3.5 | **2.17** | 0.33 | 0.11 | Phát sinh lỗi phân quyền chéo đơn vị hoặc lệch số giờ khi kiểm thử biên |

*(Tính trên đường găng nếu áp dụng PERT cho `CV05`, `CV08`, `CV10` và giữ cố định `CV01=2`, `CV03=2`, `CV12=3`: tổng kỳ vọng đường găng $T_e = 2 + 2 + 3.17 + 2.17 + 2.17 + 3 = \mathbf{14.51\text{ ngày}}$, phương sai đường găng $\Sigma V_{\text{găng}} = 0.25 + 0.11 + 0.11 = 0.47 \Rightarrow \sigma_{\text{dự án}} = \sqrt{0.47} \approx \mathbf{0.69\text{ ngày}}$ — cho thấy cần quản lý sát `CV05` để giữ gọn trong 14 ngày).*

### 5.3. Biểu đồ Gantt dạng bảng (N1 – N14) để dán vào Word / Excel

*Ký hiệu: `██` = Ngày thực hiện trên **Đường găng**; `▒▒` = Ngày thực hiện việc **Không găng**; `··` = Thời gian dự trữ tự do/toàn phần ($TF$).*

| Mã CV | Hạng mục công việc | Phụ trách | Ngày BĐ thực | Tiến độ thực | N1 | N2 | N3 | N4 (Docker/CI) | N5 | N6 | N7 | N8 | N9 (Cloud/DB) | N10 | N11 | N12 | N13 | N14 (Demo) |
| --- | --- | --- | --- | --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `CV01` | Khảo sát, phạm vi, API & ERD | Cả nhóm | `[điền]` | `[điền]` | ██ | ██ | | | | | | | | | | | | |
| `CV02` | Khung Frontend Next.js & UI | Hiếu, Hân | `[điền]` | `[điền]` | | | ▒▒ | ▒▒ | ·· | ·· | ·· | | | | | | | |
| `CV03` | CSDL EF Core, Seed, Hoạt động & TB | Huy | `[điền]` | `[điền]` | | | ██ | ██ | | | | | | | | | | |
| `CV04` | Docker, SQL 2025 & GitHub CI | Huy | `[điền]` | `[điền]` | | | ▒▒ | ▒▒ | ·· | ·· | ·· | | | | | | | |
| `CV05` | Auth/JWT, Đăng ký, QR & Chốt giờ | Hậu | `[điền]` | `[điền]` | | | | | ██ | ██ | ██ | | | | | | | |
| `CV06` | Phản hồi, Thống kê & Xuất Excel | Huy | `[điền]` | `[điền]` | | | | | ▒▒ | ▒▒ | ·· | | | | | | | |
| `CV07` | Thiết kế kịch bản & dữ liệu Test | Thịnh | `[điền]` | `[điền]` | | | ▒▒ | ▒▒ | ▒▒ | ·· | ·· | ·· | ·· | | | | | |
| `CV08` | Nối BFF & Tích hợp FE – BE | Hiếu, Hậu, Huy | `[điền]` | `[điền]` | | | | | | | | ██ | ██ | | | | | |
| `CV09` | Triển khai Azure SQL & Container Apps | Huy | `[điền]` | `[điền]` | | | | | | | ▒▒ | ▒▒ | ·· | | | | | |
| `CV10` | Kiểm thử toàn trình, IDOR & Fix bug | Thịnh, Nhóm | `[điền]` | `[điền]` | | | | | | | | | | ██ | ██ | | | |
| `CV11` | Khảo sát UAT & chỉnh CSS responsive | Hân, Thịnh | `[điền]` | `[điền]` | | | | | | | | | | ▒▒ | ·· | | | |
| `CV12` | Viết báo cáo tổng kết & Demo bảo vệ | Cả nhóm | `[điền]` | `[điền]` | | | | | | | | | | | | ██ | ██ | ██ |

# Frontend scaffold implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Cây dự án chung và khung frontend chạy độc lập để Hiếu làm UI, Hậu tạo backend.
**Architecture:** Next App Router, hai layout SV/BTC, dữ liệu mẫu đọc-only trong development. API adapter server-side và hợp đồng bàn giao; backend chỉ là các thư mục, không sinh nghiệp vụ C#.
**Tech Stack:** Node26.14.0, Next16.5.0, React/ReactDOM19.3.1, TypeScript6.0.3, ESLint10.16.0 với plugin Next/TS/Hooks trực tiếp, CSS thuần.
**Spec:** `docs/PHAM_VI_KHUNG.md`, kế thừa các tài liệu 01–03 trong thư mục cuoi_ki.

## Global constraints
- Local-only, không publish hoặc push remote.
- Dùng đúng phiên bản đã chọn, lockfile; không thêm thư viện UI/chart/state.
- Chỉ hai vai trò; trang nghiệp vụ được guard; không coi preview cookie là xác thực thật.
- Demo chỉ development và opt-in; production/API mode không chấp nhận demo session.
- Mutation nghiệp vụ chưa có backend phải bị vô hiệu hóa, không giả vờ lưu thành công.

## Review focus
- Cookie role không hợp lệ, cookie giả trong production, truy cập nhầm vai trò phải bị chặn.
- Tìm kiếm tiếng Việt/không dấu, không kết quả và activity ID không tồn tại.
- Điều hướng mobile, bàn phím, label, loading/error/404 và không có link chết.
- API URL chỉ phía server, không token/secret localStorage/NEXT_PUBLIC.
- Thư mục backend phải bàn giao được, không tuyên bố đã build .NET11 khi máy chưa có SDK.

## Tasks
- [x] 1. Cấu trúc/config và test RED cho demo gate, role, tìm kiếm, URL backend.
- [x] 2. Implement helper/types/mock, test GREEN, dependency install.
- [x] 3. Layout/auth preview/danh sách/chi tiết và khung các module còn lại.
- [x] 4. README/handoff/API contract, lint/typecheck/unit/build, kiểm browser desktop/mobile và review độc lập.

## Verification Plan
- SecureCoder sidecar và env port không có: scanner dependency/source được skip theo Step0 của skill, không ghi là scan đã pass.
- Chạy npm audit như thông tin bổ sung nếu registry hỗ trợ; manual security review và ghi `docs/walkthrough.md`.
- Kiểm demo disabled production, CSRF server action, token không lưu browser, thao tác nghiệp vụ mẫu không ghi dữ liệu thật.

## Execution ledger
- Ruling: tạo thư mục mới trong cuoi_ki và Git branch chore/frontend-scaffold; không dùng worktree khác vì chưa có checkout gốc.
- Ruling: dùng Node portable26.14.0 trong work/runtime-node (SHA256 kiểm nguồn Node) vì PATH đang là26.13.0; không thay cài đặt máy.
- Ruling: backend là cây thư mục + hướng dẫn, Hậu tạo solution/project sau; SDK .NET11 hiện chưa cài.
- Ruling: không dùng output standalone ở bước scaffold vì README dùng npm start; Docker/entry standalone được làm cùng nhau ở bước triển khai.
- Task1 complete: test RED lỗi module chưa có; Task2 complete:5 nhóm test GREEN; install/npm graph/audit kiểm xong.
- Task3 complete: mock UI, module placeholders và fail-closed production, không triển khai nghiệp vụ thật.
- Task4 complete: lint/typecheck/unit/build, Chrome desktop/mobile, production cookie guard, review độc lập đã kiểm. Xem docs/walkthrough.md.
- Ruling superseded: thử ESLint9.39.5 phù hợp peer nhưng package đã báo hết hỗ trợ. Giữ ESLint10.16.0, dùng plugin Next16.5/TypeScript ESLint8.74/Hooks7.1.1 trực tiếp theo hướng dẫn Next để tránh config kéo plugin cũ; không force/legacy-peer-deps.

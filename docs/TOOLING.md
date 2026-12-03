# Cấu hình lint sau kiểm chứng cài sạch

Framework không đổi: Next16.5.0, React/React DOM19.3.1, Node26.14.0, TypeScript6.0.3. ESLint10.16.0 được giữ đúng phiên bản đã chọn.

`eslint-config-next16.5.0` khai báo peer trực tiếp rộng nhưng kéo eslint-plugin-import2.32, jsx-a11y6.10.2 và react7.37.5 chưa nhận ESLint10. Chỉ nhìn peer trực tiếp không đủ. Nhánh ESLint9 phù hợp các plugin này nhưng package9.39.5 đã báo hết hỗ trợ nên không dùng làm baseline.

Theo hướng dẫn chính thức của Next, khung dùng trực tiếp:

- @eslint/js10.0.1;
- @next/eslint-plugin-next16.5.0, rules recommended và core-web-vitals;
- typescript-eslint8.74.0, recommended;
- eslint-plugin-react-hooks7.1.1, recommended;
- globals17.15.0.

Toàn bộ engine/peer phù hợp ESLint10/Node26/TS6. Không cài force hoặc legacy-peer-deps. Cấu hình này không chứa các rule React/JSX-a11y legacy; việc labels, keyboard/mobile và semantic HTML được kiểm thủ công trong browser. Có thể bổ sung plugin a11y khi có bản được hỗ trợ, không ép peer hiện tại.

Nguồn hướng dẫn: https://nextjs.org/docs/app/api-reference/config/eslint (mục dùng plugin trực tiếp), metadata registry tương ứng exactversion trong package.json. Package-lock của repo là bộ dependency được dùng để kiểm chứng, không lấy bảng phiên bản dự kiến làm bằng chứng đã cài sạch.

Tài liệu03 ở thư mục cuoi_ki đã đồng bộ lựa chọn này. File Word phân công đang bị khóa bởi ứng dụng mở file nên không được ghi đè; phần code/README và tài liệu này là thông tin tooling thực tế của khung.

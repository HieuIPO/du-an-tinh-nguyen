"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="standalone-state"><span className="pill">Có lỗi xảy ra</span><h1>Chưa thể mở nội dung</h1><p>Hãy thử tải lại. Nếu lỗi tiếp diễn, quay lại trang đăng nhập.</p><button className="button button-primary" onClick={reset}>Thử lại</button></main>;
}

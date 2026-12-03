import Link from "next/link";

export default function NotFound() { return <main className="standalone-state"><p className="eyebrow">404</p><h1>Không tìm thấy trang</h1><p>Trang hoặc hoạt động bạn tìm không có trong bản hiện tại.</p><Link className="button button-primary" href="/">Về trang đầu</Link></main>; }

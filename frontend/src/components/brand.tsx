import Link from "next/link";

export function Brand() {
  return <Link className="brand" href="/" aria-label="Hoạt động sinh viên, về trang đầu">
    <span className="brand-mark"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M8 23c-2-9 3-15 16-15 0 12-5 18-14 15M9 25 21 13" /></svg></span>
    <span>Hoạt động sinh viên<small>Kết nối bằng những việc tốt</small></span>
  </Link>;
}

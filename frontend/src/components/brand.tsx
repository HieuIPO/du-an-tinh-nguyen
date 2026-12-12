import Image from "next/image";
import Link from "next/link";

export function Brand() {
  return <Link className="brand" href="/" aria-label="Tình nguyện sinh viên, về trang đầu">
    <Image src="/volunteer/logo-icon-derived.png" width={44} height={44} alt="" />
    <span>Tình nguyện<br />Sinh viên</span>
  </Link>;
}

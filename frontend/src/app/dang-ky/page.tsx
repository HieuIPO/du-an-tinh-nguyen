import { redirect } from "next/navigation";

export default function RegisterRedirectPage() {
  redirect("/dang-nhap?registerClosed=1");
}

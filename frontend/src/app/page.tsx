import { redirect } from "next/navigation";
import { getSession } from "@/lib/server/session";
import { homeForRole } from "@/lib/foundation";

export default async function Home() {
  const user = await getSession();
  redirect(user ? homeForRole(user.role) : "/dang-nhap");
}

import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/server/session";
import { homeForRole } from "@/lib/foundation";

export default async function Home() {
  await connection();
  const user = await getSession();
  redirect(user ? homeForRole(user.role) : "/dang-nhap");
}

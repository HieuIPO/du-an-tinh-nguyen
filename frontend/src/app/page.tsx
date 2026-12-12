import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { activities } from "@/data/mock";
import { getSession } from "@/lib/server/session";
import { LandingPage } from "@/components/landing-page";

export const metadata: Metadata = {
  title: "Trang chủ",
};

export default async function Home() {
  const user = await getSession();
  if (!user) redirect("/dang-nhap");
  if (user.role === "organizer") redirect("/ban-to-chuc/tong-quan");
  const featured = activities.filter((a) => a.status === "open").slice(0, 3);
  return <LandingPage activities={featured} user={user} />;
}

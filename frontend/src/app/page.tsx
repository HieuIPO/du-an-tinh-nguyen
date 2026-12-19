import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { activities } from "@/data/mock";
import { listActivities } from "@/lib/server/activities";
import { getSession, isApiMode } from "@/lib/server/session";
import { LandingPage } from "@/components/landing-page";

export const metadata: Metadata = {
  title: "Trang chủ",
};

export default async function Home() {
  await connection();
  const user = await getSession();
  if (!user) redirect("/dang-nhap");
  if (user.role === "organizer") redirect("/ban-to-chuc/tong-quan");
  const source = isApiMode()
    ? (await listActivities("student", { page: 1 })).items
    : activities;
  const featured = source.filter((a) => a.status === "open").slice(0, 3);
  return <LandingPage activities={featured} user={user} />;
}

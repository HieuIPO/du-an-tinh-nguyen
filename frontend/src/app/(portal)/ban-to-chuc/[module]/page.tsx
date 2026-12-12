import { notFound } from "next/navigation";
import { organizerModules } from "@/lib/navigation";
import { Approvals } from "@/components/approvals";
import { OrganizerSecondary } from "@/components/secondary-organizer";

type Query = Record<string, string | string[] | undefined>;
export default async function OrganizerModule({ params, searchParams }: { params: Promise<{ module: string }>; searchParams: Promise<Query> }) {
  const { module: slug } = await params;
  if (!organizerModules.some(m => m.slug === slug)) notFound();
  if (slug === "dang-ky") {
    const q = await searchParams;
    const value = (key: string) => typeof q[key] === "string" ? (q[key] as string).slice(0, 100) : "";
    return <Approvals search={value("q")} status={value("status") || "pending"} id={value("activity") || "chu-nhat-xanh"} />;
  }
  return <OrganizerSecondary slug={slug} />;
}

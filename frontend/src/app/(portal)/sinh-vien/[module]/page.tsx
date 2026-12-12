import { notFound } from "next/navigation";
import { studentModules } from "@/lib/navigation";
import { MyActivities } from "@/components/my-activities";
import { StudentSecondary } from "@/components/secondary-student";

export default async function StudentModule({ params }: { params: Promise<{ module: string }> }) {
  const { module: slug } = await params;
  if (!studentModules.some(m => m.slug === slug)) notFound();
  return slug === "dang-ky" ? <MyActivities /> : <StudentSecondary slug={slug} />;
}

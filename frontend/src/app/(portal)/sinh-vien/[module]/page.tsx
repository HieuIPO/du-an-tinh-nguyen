import { notFound } from "next/navigation";
import { studentModules } from "@/lib/navigation";
import { ModulePlaceholder } from "@/components/module-placeholder";

export default async function StudentModule({ params }: { params: Promise<{ module: string }> }) {
  const { module: slug } = await params;
  const selectedModule = studentModules.find(m => m.slug === slug);
  if (!selectedModule) notFound();
  return <ModulePlaceholder module={selectedModule} />;
}

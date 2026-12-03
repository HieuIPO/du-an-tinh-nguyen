import { notFound } from "next/navigation";
import { organizerModules } from "@/lib/navigation";
import { ModulePlaceholder } from "@/components/module-placeholder";

export default async function OrganizerModule({ params }: { params: Promise<{ module: string }> }) {
  const { module: slug } = await params;
  const selectedModule = organizerModules.find(m => m.slug === slug);
  if (!selectedModule) notFound();
  return <ModulePlaceholder module={selectedModule} />;
}

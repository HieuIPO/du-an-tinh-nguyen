import { requireRole } from "@/lib/server/session";
import { PortalShell } from "@/components/portal-shell";

export default async function OrganizerLayout({ children }: { children: React.ReactNode }) {
  return <PortalShell user={await requireRole("organizer")}>{children}</PortalShell>;
}

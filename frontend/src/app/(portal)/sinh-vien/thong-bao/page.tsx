import { NotificationInbox } from "@/components/notification-inbox";

export default async function StudentInbox({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const raw = (await searchParams).page;
  const page = raw && /^[1-9]\d{0,4}$/.test(raw) ? Number(raw) : 1;
  return <NotificationInbox role="student" page={page} />;
}
